import { RotateCcw, Save, X } from 'lucide-react';

interface ResetModalProps {
  hasScores: boolean;
  hasCompletedGames: boolean;
  onResetGame: () => void;
  onResetMatch: (saveFirst: boolean) => void;
  onClose: () => void;
}

export function ResetModal({
  hasScores,
  hasCompletedGames,
  onResetGame,
  onResetMatch,
  onClose,
}: ResetModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Reset Scoreboard</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close reset dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Choose whether to clear only the current game score or start a fresh match from 0–0.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              id="btn-confirm-reset-game"
              type="button"
              className="action-btn"
              onClick={() => {
                onResetGame();
                onClose();
              }}
              style={{ justifyContent: 'flex-start', height: 46 }}
            >
              <RotateCcw size={16} />
              <span>Reset Current Game Only (keep sets won)</span>
            </button>

            {(hasScores || hasCompletedGames) && (
              <button
                id="btn-confirm-save-and-reset"
                type="button"
                className="action-btn primary"
                onClick={() => {
                  onResetMatch(true);
                  onClose();
                }}
                style={{ justifyContent: 'flex-start', height: 46 }}
              >
                <Save size={16} />
                <span>Save Result to History &amp; Reset Match</span>
              </button>
            )}

            <button
              id="btn-confirm-reset-match"
              type="button"
              className="action-btn danger"
              onClick={() => {
                onResetMatch(false);
                onClose();
              }}
              style={{ justifyContent: 'flex-start', height: 46 }}
            >
              <RotateCcw size={16} />
              <span>Reset Full Match (discard current scores)</span>
            </button>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="action-btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
