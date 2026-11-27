import { Database, Plus, RefreshCw, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { TEAM_COLOR_SWATCHES } from '../engine/scoring';
import type { CloudSyncState } from '../engine/supabaseSync';
import type { MatchMode, TeamId } from '../engine/types';

interface PlayerPickerModalProps {
  teamId: TeamId;
  mode: MatchMode;
  initialPlayers: [string, string];
  teamColor: string;
  roster: string[];
  cloudConfigured: boolean;
  syncState: CloudSyncState;
  onSyncCloud: () => void;
  onSave: (players: [string, string], newColor: string) => void;
  onAddToRoster: (name: string) => void;
  onClose: () => void;
}

function isPlaceholderName(name: string): boolean {
  return /^Player\s+\d+$/i.test(name.trim());
}

export function PlayerPickerModal({
  teamId,
  mode,
  initialPlayers,
  teamColor,
  roster,
  cloudConfigured,
  syncState,
  onSyncCloud,
  onSave,
  onAddToRoster,
  onClose,
}: PlayerPickerModalProps) {
  const [p1, setP1] = useState(initialPlayers[0]);
  const [p2, setP2] = useState(initialPlayers[1]);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [color, setColor] = useState(teamColor);
  const didSyncOnOpenRef = useRef(false);

  // Pull latest players from Supabase when opening the modal
  useEffect(() => {
    if (cloudConfigured && !didSyncOnOpenRef.current) {
      didSyncOnOpenRef.current = true;
      onSyncCloud();
    }
  }, [cloudConfigured, onSyncCloud]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean1 = p1.trim() || (teamId === 'team1' ? 'Player 1' : 'Player 3');
    const clean2 = p2.trim() || (teamId === 'team1' ? 'Player 2' : 'Player 4');
    if (clean1 && !isPlaceholderName(clean1)) onAddToRoster(clean1);
    if (mode === 'doubles' && clean2 && !isPlaceholderName(clean2)) onAddToRoster(clean2);
    onSave([clean1, clean2], color);
    onClose();
  };

  const assignToSlot = (slot: 0 | 1, name: string) => {
    if (mode === 'singles' || slot === 0) {
      setP1(name);
      if (mode === 'doubles') setActiveSlot(1);
    } else {
      setP2(name);
    }
  };

  const pickRosterPlayer = (name: string) => {
    assignToSlot(activeSlot, name);
  };

  const handleAddNewPlayer = () => {
    const clean = newPlayerName.trim();
    if (!clean) return;
    onAddToRoster(clean);
    assignToSlot(activeSlot, clean);
    setNewPlayerName('');
  };

  const handleNewPlayerKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddNewPlayer();
    }
  };

  const findRosterMatch = (value: string) => {
    const lower = value.trim().toLowerCase();
    return roster.find((name) => name.toLowerCase() === lower) ?? '';
  };

  const p1RosterValue = findRosterMatch(p1);
  const p2RosterValue = findRosterMatch(p2);
  const p1CustomValue = !p1RosterValue && p1.trim() && !isPlaceholderName(p1) ? p1.trim() : '';
  const p2CustomValue = !p2RosterValue && p2.trim() && !isPlaceholderName(p2) ? p2.trim() : '';

  const isSelectedOnTeam = (name: string) => {
    const lower = name.toLowerCase();
    return (
      p1.trim().toLowerCase() === lower ||
      (mode === 'doubles' && p2.trim().toLowerCase() === lower)
    );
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
          {/* Player Dropdowns from Database */}
          <div className="setting-group">
            <label className="setting-label" htmlFor="select-player-1">
              <strong>
                {mode === 'doubles' ? 'Player 1 (Right / Even Start)' : 'Player Name'}
              </strong>
            </label>
            <select
              id="select-player-1"
              className={`select-input player-slot-select ${
                mode === 'doubles' && activeSlot === 0 ? 'active-slot' : ''
              }`}
              value={p1RosterValue || p1CustomValue}
              onFocus={() => setActiveSlot(0)}
              onClick={() => setActiveSlot(0)}
              onChange={(e) => {
                setP1(e.target.value || (teamId === 'team1' ? 'Player 1' : 'Player 3'));
                if (mode === 'doubles' && e.target.value) setActiveSlot(1);
              }}
            >
              <option value="">
                {roster.length > 0 ? 'Select player from database…' : 'No players in database yet'}
              </option>
              {p1CustomValue && <option value={p1CustomValue}>{p1CustomValue}</option>}
              {roster.map((name) => (
                <option key={`p1-${name}`} value={name}>
                  {name}
                </option>
              ))}
            </select>

            {mode === 'doubles' && (
              <>
                <label className="setting-label" htmlFor="select-player-2">
                  <strong>Player 2 (Left / Odd Start)</strong>
                </label>
                <select
                  id="select-player-2"
                  className={`select-input player-slot-select ${
                    activeSlot === 1 ? 'active-slot' : ''
                  }`}
                  value={p2RosterValue || p2CustomValue}
                  onFocus={() => setActiveSlot(1)}
                  onClick={() => setActiveSlot(1)}
                  onChange={(e) =>
                    setP2(e.target.value || (teamId === 'team1' ? 'Player 2' : 'Player 4'))
                  }
                >
                  <option value="">
                    {roster.length > 0
                      ? 'Select player from database…'
                      : 'No players in database yet'}
                  </option>
                  {p2CustomValue && <option value={p2CustomValue}>{p2CustomValue}</option>}
                  {roster.map((name) => (
                    <option key={`p2-${name}`} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {/* Quick Pick Roster from Database */}
          <div>
            <div className="roster-header-row">
              <span className="roster-section-title">
                Quick pick from roster
                {mode === 'doubles' ? ` (filling Player ${activeSlot + 1})` : ''}
              </span>
              {cloudConfigured && (
                <button
                  id="btn-refresh-roster-db"
                  type="button"
                  className="roster-sync-btn"
                  onClick={onSyncCloud}
                  disabled={syncState.status === 'syncing'}
                  title="Refresh players from Supabase database"
                >
                  <Database size={12} />
                  <RefreshCw
                    size={12}
                    className={syncState.status === 'syncing' ? 'spin' : ''}
                  />
                  <span>{syncState.status === 'syncing' ? 'Syncing…' : 'DB'}</span>
                </button>
              )}
            </div>

            {roster.length > 0 ? (
              <div className="roster-chips">
                {roster.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={`roster-chip-btn ${isSelectedOnTeam(name) ? 'active' : ''}`}
                    onClick={() => pickRosterPlayer(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="roster-empty-hint">
                No players saved yet. Add your first player below to save them to the database.
              </p>
            )}
          </div>

          {/* Add New Player directly to Database */}
          <div className="setting-group" style={{ gap: 8 }}>
            <label className="setting-label" htmlFor="input-add-player-modal">
              <strong>Add New Player</strong>
              <span>
                {cloudConfigured
                  ? 'Saves to Supabase players table and assigns to active slot'
                  : 'Adds to roster and assigns to active slot'}
              </span>
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="input-add-player-modal"
                type="text"
                className="text-input"
                placeholder="Enter new player name…"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                onKeyDown={handleNewPlayerKeyDown}
                style={{ flex: 1 }}
              />
              <button
                id="btn-add-player-modal"
                type="button"
                className="action-btn primary"
                disabled={!newPlayerName.trim()}
                onClick={handleAddNewPlayer}
              >
                <Plus size={15} />
                <span>Add</span>
              </button>
            </div>
          </div>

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
