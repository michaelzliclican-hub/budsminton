import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { TEAM_COLOR_SWATCHES } from '../engine/scoring';
import type { MatchMode, TeamId } from '../engine/types';

interface PlayerPickerModalProps {
  teamId: TeamId;
  mode: MatchMode;
  initialPlayers: [string, string];
  teamColor: string;
  roster: string[];
  onSave: (players: [string, string], newColor: string) => void;
  onAddToRoster: (name: string) => void;
  onClose: () => void;
}

export function PlayerPickerModal({
  teamId,
  mode,
  initialPlayers,
  teamColor,
  roster,
  onSave,
  onAddToRoster,
  onClose,
}: PlayerPickerModalProps) {
  const [p1, setP1] = useState(initialPlayers[0]);
  const [p2, setP2] = useState(initialPlayers[1]);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [color, setColor] = useState(teamColor);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean1 = p1.trim() || (teamId === 'team1' ? 'Player 1' : 'Player 3');
    const clean2 = p2.trim() || (teamId === 'team1' ? 'Player 2' : 'Player 4');
    if (clean1 && !clean1.startsWith('Player ')) onAddToRoster(clean1);
    if (mode === 'doubles' && clean2 && !clean2.startsWith('Player ')) onAddToRoster(clean2);
    onSave([clean1, clean2], color);
    onClose();
  };

  const pickRosterPlayer = (name: string) => {
    if (mode === 'singles' || activeSlot === 0) {
      setP1(name);
      if (mode === 'doubles') setActiveSlot(1);
    } else {
      setP2(name);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <form
        className="modal-panel narrow"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <h2>Edit {teamId === 'team1' ? 'Team 1' : 'Team 2'}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close player editor"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="setting-group">
            <label className="setting-label" htmlFor="input-player-1">
              <strong>{mode === 'doubles' ? 'Player 1 (Right / Even Start)' : 'Player Name'}</strong>
            </label>
            <input
              id="input-player-1"
              type="text"
              className="text-input"
              value={p1}
              onFocus={() => setActiveSlot(0)}
              onChange={(e) => setP1(e.target.value)}
              autoFocus
            />

            {mode === 'doubles' && (
              <>
                <label className="setting-label" htmlFor="input-player-2">
                  <strong>Player 2 (Left / Odd Start)</strong>
                </label>
                <input
                  id="input-player-2"
                  type="text"
                  className="text-input"
                  value={p2}
                  onFocus={() => setActiveSlot(1)}
                  onChange={(e) => setP2(e.target.value)}
                />
              </>
            )}
          </div>

          {roster.length > 0 && (
            <div>
              <span
                style={{
                  display: 'block',
                  marginBottom: 8,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                }}
              >
                Quick pick from roster
                {mode === 'doubles' ? ` (filling Player ${activeSlot + 1})` : ''}:
              </span>
              <div className="roster-chips">
                {roster.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="roster-chip-btn"
                    onClick={() => pickRosterPlayer(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="color-picker-block">
            <div className="color-picker-header">
              <span>Team Color</span>
            </div>
            <div className="color-swatches">
              {TEAM_COLOR_SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  className={`color-swatch ${
                    color.toLowerCase() === s.hex.toLowerCase() ? 'active' : ''
                  }`}
                  style={{ backgroundColor: s.hex }}
                  onClick={() => setColor(s.hex)}
                  title={s.name}
                />
              ))}
              <input
                type="color"
                className="native-color-input"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="action-btn" onClick={onClose}>
            Cancel
          </button>
          <button id="btn-save-players" type="submit" className="action-btn primary">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
