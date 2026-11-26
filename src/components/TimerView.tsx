import { Pause, Play, RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatClock, type TimerController } from '../hooks/useTimer';

interface TimerViewProps {
  timer: TimerController;
}

const COUNTDOWN_PRESETS = [
  { label: '60s Interval', seconds: 60 },
  { label: '2m Game Break', seconds: 120 },
  { label: '3m Warmup', seconds: 180 },
  { label: '5m Practice', seconds: 300 },
];

export function TimerView({ timer }: TimerViewProps) {
  const [customMin, setCustomMin] = useState('2');
  const [customSec, setCustomSec] = useState('0');

  const handleApplyCustom = (e: FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, parseInt(customMin || '0', 10) || 0);
    const secs = Math.max(0, parseInt(customSec || '0', 10) || 0);
    const total = mins * 60 + secs;
    if (total >= 5) {
      timer.setCountdownPreset(total, false);
    }
  };

  const isCountdownFinished =
    timer.mode === 'countdown' && timer.countdownRemainingSeconds === 0;

  return (
    <main className="subview-container">
      <div className="subview-inner">
        <section className="card" style={{ textAlign: 'center' }}>
          <div className="timer-mode-switch" role="tablist" aria-label="Timer mode">
            <button
              id="btn-timer-countup"
              type="button"
              className={`nav-tab ${timer.mode === 'countup' ? 'active' : ''}`}
              onClick={() => timer.setMode('countup')}
            >
              Match Stopwatch (Count Up)
            </button>
            <button
              id="btn-timer-countdown"
              type="button"
              className={`nav-tab ${timer.mode === 'countdown' ? 'active' : ''}`}
              onClick={() => timer.setMode('countdown')}
            >
              Interval Countdown
            </button>
          </div>

          <div
            className={`timer-display ${isCountdownFinished ? 'finished' : ''}`}
            aria-live="polite"
          >
            {formatClock(timer.displaySeconds)}
          </div>

          <div className="timer-controls">
            <button
              id="btn-timer-toggle"
              type="button"
              className="action-btn primary"
              onClick={timer.toggleRunning}
              style={{ minWidth: 132, height: 46 }}
            >
              {timer.running ? <Pause size={18} /> : <Play size={18} />}
              <span>{timer.running ? 'Pause' : 'Start'}</span>
            </button>

            <button
              id="btn-timer-reset"
              type="button"
              className="action-btn"
              onClick={timer.reset}
              style={{ height: 46 }}
            >
              <RotateCcw size={17} />
              <span>Reset</span>
            </button>
          </div>

          {timer.mode === 'countdown' && (
            <>
              <div className="timer-presets">
                {COUNTDOWN_PRESETS.map((p) => (
                  <button
                    key={p.seconds}
                    type="button"
                    className="action-btn"
                    onClick={() => timer.setCountdownPreset(p.seconds, true)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <form className="custom-timer-form" onSubmit={handleApplyCustom}>
                <label className="setting-label" htmlFor="input-custom-min">
                  <span>Custom duration:</span>
                </label>
                <input
                  id="input-custom-min"
                  type="number"
                  min={0}
                  max={60}
                  className="number-input"
                  value={customMin}
                  onChange={(e) => setCustomMin(e.target.value)}
                  aria-label="Minutes"
                />
                <span>m</span>
                <input
                  id="input-custom-sec"
                  type="number"
                  min={0}
                  max={59}
                  className="number-input"
                  value={customSec}
                  onChange={(e) => setCustomSec(e.target.value)}
                  aria-label="Seconds"
                />
                <span>s</span>
                <button type="submit" className="action-btn">
                  Set
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
