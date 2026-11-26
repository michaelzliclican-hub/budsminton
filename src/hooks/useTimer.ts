import { useCallback, useEffect, useState } from 'react';
import { playTone } from '../engine/speech';

export type TimerMode = 'countup' | 'countdown';

export interface TimerController {
  mode: TimerMode;
  running: boolean;
  elapsedSeconds: number;
  countdownInitialSeconds: number;
  countdownRemainingSeconds: number;
  displaySeconds: number;
  setMode: (mode: TimerMode) => void;
  toggleRunning: () => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  setCountdownPreset: (seconds: number, autoStart?: boolean) => void;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function useTimer(soundEnabled: boolean): TimerController {
  const [mode, setModeState] = useState<TimerMode>('countup');
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [countdownInitialSeconds, setCountdownInitialSeconds] = useState(120);
  const [countdownRemainingSeconds, setCountdownRemainingSeconds] = useState(120);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (mode === 'countup') {
        setElapsedSeconds((prev) => prev + 1);
      } else {
        setCountdownRemainingSeconds((prev) => {
          if (prev <= 1) {
            setRunning(false);
            if (soundEnabled) playTone('timer');
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, soundEnabled]);

  const setMode = useCallback((nextMode: TimerMode) => {
    setRunning(false);
    setModeState(nextMode);
  }, []);

  const toggleRunning = useCallback(() => {
    setRunning((prev) => {
      if (!prev && mode === 'countdown' && countdownRemainingSeconds === 0) {
        setCountdownRemainingSeconds(countdownInitialSeconds);
      }
      return !prev;
    });
  }, [mode, countdownRemainingSeconds, countdownInitialSeconds]);

  const start = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);

  const reset = useCallback(() => {
    setRunning(false);
    if (mode === 'countup') {
      setElapsedSeconds(0);
    } else {
      setCountdownRemainingSeconds(countdownInitialSeconds);
    }
  }, [mode, countdownInitialSeconds]);

  const setCountdownPreset = useCallback((seconds: number, autoStart = false) => {
    const safe = Math.max(5, Math.min(3600, Math.round(seconds)));
    setModeState('countdown');
    setCountdownInitialSeconds(safe);
    setCountdownRemainingSeconds(safe);
    setRunning(autoStart);
  }, []);

  return {
    mode,
    running,
    elapsedSeconds,
    countdownInitialSeconds,
    countdownRemainingSeconds,
    displaySeconds: mode === 'countup' ? elapsedSeconds : countdownRemainingSeconds,
    setMode,
    toggleRunning,
    start,
    pause,
    reset,
    setCountdownPreset,
  };
}
