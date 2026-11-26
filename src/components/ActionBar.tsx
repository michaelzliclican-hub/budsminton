import { ArrowLeftRight, RotateCcw, Undo2, Volume2, VolumeX } from 'lucide-react';
import { ShuttleIcon } from './ShuttleIcon';

interface ActionBarProps {
  canUndo: boolean;
  speechEnabled: boolean;
  onCourtChange: () => void;
  onToggleServe: () => void;
  onUndo: () => void;
  onRepeatSpeech: () => void;
  onOpenReset: () => void;
}

export function ActionBar({
  canUndo,
  speechEnabled,
  onCourtChange,
  onToggleServe,
  onUndo,
  onRepeatSpeech,
  onOpenReset,
}: ActionBarProps) {
  return (
    <div className="action-bar" role="toolbar" aria-label="Scoreboard controls">
      <button
        id="btn-court-change"
        type="button"
        className="action-btn"
        onClick={onCourtChange}
        title="Court Change — Swap left and right sides (C)"
      >
        <ArrowLeftRight size={17} />
        <span className="btn-label">Court Change</span>
      </button>

      <button
        id="btn-toggle-serve"
        type="button"
        className="action-btn"
        onClick={onToggleServe}
        title="Switch Serve Indicator (S)"
      >
        <ShuttleIcon size={17} />
        <span className="btn-label">Switch Serve</span>
      </button>

      <button
        id="btn-undo"
        type="button"
        className="action-btn"
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo last action (Z)"
      >
        <Undo2 size={17} />
        <span className="btn-label">Undo</span>
      </button>

      <button
        id="btn-repeat-speech"
        type="button"
        className="action-btn"
        onClick={onRepeatSpeech}
        title={speechEnabled ? 'Speak current score (Space)' : 'Speak current score once (Space)'}
      >
        {speechEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
        <span className="btn-label">Speak</span>
      </button>

      <button
        id="btn-reset"
        type="button"
        className="action-btn danger"
        onClick={onOpenReset}
        title="Reset Game or Match"
      >
        <RotateCcw size={17} />
        <span className="btn-label">Reset</span>
      </button>
    </div>
  );
}
