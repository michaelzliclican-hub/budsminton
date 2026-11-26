import { useEffect } from 'react';

interface ShortcutHandlers {
  enabled: boolean;
  onScoreLeft: () => void;
  onScoreRight: () => void;
  onDeductLeft: () => void;
  onDeductRight: () => void;
  onUndo: () => void;
  onCourtChange: () => void;
  onToggleServe: () => void;
  onRepeatSpeech: () => void;
  onToggleFullscreen: () => void;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers): void {
  useEffect(() => {
    if (!handlers.enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();

      if (event.key === 'ArrowLeft' || key === 'a') {
        event.preventDefault();
        if (event.shiftKey) handlers.onDeductLeft();
        else handlers.onScoreLeft();
      } else if (event.key === 'ArrowRight' || key === 'l') {
        event.preventDefault();
        if (event.shiftKey) handlers.onDeductRight();
        else handlers.onScoreRight();
      } else if (key === 'z' || event.key === 'Backspace') {
        event.preventDefault();
        handlers.onUndo();
      } else if (key === 'c') {
        event.preventDefault();
        handlers.onCourtChange();
      } else if (key === 's') {
        event.preventDefault();
        handlers.onToggleServe();
      } else if (event.key === ' ') {
        event.preventDefault();
        handlers.onRepeatSpeech();
      } else if (key === 'f') {
        event.preventDefault();
        handlers.onToggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
