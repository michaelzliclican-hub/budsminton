import { Plus, RotateCcw, Volume2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  DEFAULT_TEAM_COLORS,
  GAME_POINT_COLOR_SWATCHES,
  TEAM_COLOR_SWATCHES,
} from '../engine/scoring';
import { SPEECH_LANGUAGES } from '../engine/speech';
import type {
  AppearanceSettings,
  MatchConfig,
  ScoreFont,
  SpeechOrder,
  SpeechSettings,
  TeamId,
  ThemeMode,
} from '../engine/types';

interface SettingsModalProps {
  config: MatchConfig;
  appearance: AppearanceSettings;
  speech: SpeechSettings;
  roster: string[];
  onUpdateConfig: (partial: Partial<MatchConfig>) => void;
  onUpdateAppearance: (next: AppearanceSettings) => void;
  onUpdateSpeech: (next: SpeechSettings) => void;
  onAddRosterPlayer: (name: string) => void;
  onRemoveRosterPlayer: (name: string) => void;
  onTestSpeech: () => void;
  onClose: () => void;
}

type SettingsTab = 'rules' | 'appearance' | 'voice' | 'roster';

export function SettingsModal({
  config,
  appearance,
  speech,
  roster,
  onUpdateConfig,
  onUpdateAppearance,
  onUpdateSpeech,
  onAddRosterPlayer,
  onRemoveRosterPlayer,
  onTestSpeech,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [newPlayer, setNewPlayer] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const setTeamColor = (teamId: TeamId, hex: string) => {
    onUpdateAppearance({
      ...appearance,
      teamColors: {
        ...appearance.teamColors,
        [teamId]: hex,
      },
    });
  };

  const handleAddPlayer = (e: FormEvent) => {
    e.preventDefault();
    if (!newPlayer.trim()) return;
    onAddRosterPlayer(newPlayer);
    setNewPlayer('');
  };

  const filteredVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(speech.lang.slice(0, 2).toLowerCase())
  );

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Scoreboard Settings</h2>
          <button
            id="btn-close-settings"
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        <div className="settings-tabs" role="tablist">
          <button
            type="button"
            className={`settings-tab ${tab === 'appearance' ? 'active' : ''}`}
            onClick={() => setTab('appearance')}
          >
            Colors &amp; Theme
          </button>
          <button
            type="button"
            className={`settings-tab ${tab === 'rules' ? 'active' : ''}`}
            onClick={() => setTab('rules')}
          >
            Match Rules
          </button>
          <button
            type="button"
            className={`settings-tab ${tab === 'voice' ? 'active' : ''}`}
            onClick={() => setTab('voice')}
          >
            Voice &amp; Audio
          </button>
          <button
            type="button"
            className={`settings-tab ${tab === 'roster' ? 'active' : ''}`}
            onClick={() => setTab('roster')}
          >
            Roster &amp; Screens
          </button>
        </div>

        <div className="modal-body">
          {tab === 'appearance' && (
            <div className="setting-group">
              {/* Team 1 Color */}
              <div className="color-picker-block">
                <div className="color-picker-header">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="team-color-dot"
                      style={{ backgroundColor: appearance.teamColors.team1, width: 14, height: 14 }}
                    />
                    Team 1 Color (Default: Blue)
                  </span>
                  <button
                    type="button"
                    className="action-btn"
                    style={{ height: 28, padding: '0 10px', fontSize: '0.75rem' }}
                    onClick={() => setTeamColor('team1', DEFAULT_TEAM_COLORS.team1)}
                  >
                    <RotateCcw size={12} />
                    Reset
                  </button>
                </div>
                <div className="color-swatches">
                  {TEAM_COLOR_SWATCHES.map((s) => (
                    <button
                      key={`t1-${s.hex}`}
                      type="button"
                      className={`color-swatch ${
                        appearance.teamColors.team1.toLowerCase() === s.hex.toLowerCase()
                          ? 'active'
                          : ''
                      }`}
                      style={{ backgroundColor: s.hex }}
                      onClick={() => setTeamColor('team1', s.hex)}
                      title={s.name}
                      aria-label={`Set Team 1 color to ${s.name}`}
                    />
                  ))}
                  <input
                    id="input-team1-color"
                    type="color"
                    className="native-color-input"
                    value={appearance.teamColors.team1}
                    onChange={(e) => setTeamColor('team1', e.target.value)}
                    title="Custom Team 1 color"
                  />
                </div>
              </div>

              {/* Team 2 Color */}
              <div className="color-picker-block">
                <div className="color-picker-header">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="team-color-dot"
                      style={{ backgroundColor: appearance.teamColors.team2, width: 14, height: 14 }}
                    />
                    Team 2 Color (Default: Red)
                  </span>
                  <button
                    type="button"
                    className="action-btn"
                    style={{ height: 28, padding: '0 10px', fontSize: '0.75rem' }}
                    onClick={() => setTeamColor('team2', DEFAULT_TEAM_COLORS.team2)}
                  >
                    <RotateCcw size={12} />
                    Reset
                  </button>
                </div>
                <div className="color-swatches">
                  {TEAM_COLOR_SWATCHES.map((s) => (
                    <button
                      key={`t2-${s.hex}`}
                      type="button"
                      className={`color-swatch ${
                        appearance.teamColors.team2.toLowerCase() === s.hex.toLowerCase()
                          ? 'active'
                          : ''
                      }`}
                      style={{ backgroundColor: s.hex }}
                      onClick={() => setTeamColor('team2', s.hex)}
                      title={s.name}
                      aria-label={`Set Team 2 color to ${s.name}`}
                    />
                  ))}
                  <input
                    id="input-team2-color"
                    type="color"
                    className="native-color-input"
                    value={appearance.teamColors.team2}
                    onChange={(e) => setTeamColor('team2', e.target.value)}
                    title="Custom Team 2 color"
                  />
                </div>
              </div>

              {/* Background Theme */}
              <div className="setting-row">
                <div className="setting-label">
                  <strong>Surface Theme</strong>
                  <span>High-contrast dark, daylight light, or BWF court green</span>
                </div>
                <div className="segmented">
                  {(['dark', 'light', 'court'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={appearance.theme === mode ? 'active' : ''}
                      onClick={() => onUpdateAppearance({ ...appearance, theme: mode })}
                    >
                      {mode === 'dark' ? 'Dark' : mode === 'light' ? 'Light' : 'Court'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Game Point Highlight */}
              <div className="setting-row">
                <div className="setting-label">
                  <strong>Game / Match Point Highlight</strong>
                  <span>Change score number color on game or match point</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${appearance.gamePointHighlight ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateAppearance({
                      ...appearance,
                      gamePointHighlight: !appearance.gamePointHighlight,
                    })
                  }
                  aria-label="Toggle Game Point highlight"
                />
              </div>

              {appearance.gamePointHighlight && (
                <div className="setting-row">
                  <div className="setting-label">
                    <strong>Highlight Color</strong>
                  </div>
                  <div className="color-swatches">
                    {GAME_POINT_COLOR_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        className={`color-swatch ${
                          appearance.gamePointColor.toLowerCase() === s.hex.toLowerCase()
                            ? 'active'
                            : ''
                        }`}
                        style={{ backgroundColor: s.hex }}
                        onClick={() =>
                          onUpdateAppearance({ ...appearance, gamePointColor: s.hex })
                        }
                        title={s.name}
                      />
                    ))}
                    <input
                      type="color"
                      className="native-color-input"
                      value={appearance.gamePointColor}
                      onChange={(e) =>
                        onUpdateAppearance({ ...appearance, gamePointColor: e.target.value })
                      }
                    />
                  </div>
                </div>
              )}

              {/* Score Font & Weight */}
              <div className="setting-row">
                <div className="setting-label">
                  <strong>Score Font</strong>
                  <span>Choose digit typeface for court readability</span>
                </div>
                <select
                  className="select-input"
                  value={appearance.scoreFont}
                  onChange={(e) =>
                    onUpdateAppearance({
                      ...appearance,
                      scoreFont: e.target.value as ScoreFont,
                    })
                  }
                >
                  <option value="barlow">Barlow Condensed (Athletic)</option>
                  <option value="inter">Inter (Clean Sans)</option>
                  <option value="space">Space Grotesk (Geometric)</option>
                  <option value="mono">JetBrains Mono (LED Digital)</option>
                </select>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Number Thickness</strong>
                  <span>Adjust score digit weight</span>
                </div>
                <div className="segmented">
                  {([600, 700, 800] as const).map((weight) => (
                    <button
                      key={weight}
                      type="button"
                      className={appearance.scoreWeight === weight ? 'active' : ''}
                      onClick={() => onUpdateAppearance({ ...appearance, scoreWeight: weight })}
                    >
                      {weight === 600 ? 'Medium' : weight === 700 ? 'Bold' : 'Heavy'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'rules' && (
            <div className="setting-group">
              <div className="setting-row">
                <div className="setting-label">
                  <strong>Target Points per Game</strong>
                  <span>BWF standard is 21 (customizable 1–50)</span>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {[11, 15, 21, 30].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`action-btn ${config.targetPoints === preset ? 'primary' : ''}`}
                      style={{ height: 34, padding: '0 10px' }}
                      onClick={() =>
                        onUpdateConfig({
                          targetPoints: preset,
                          maxPointsCap: preset === 21 ? 30 : 0,
                        })
                      }
                    >
                      {preset}
                    </button>
                  ))}
                  <input
                    id="input-target-points"
                    type="number"
                    min={1}
                    max={50}
                    className="number-input"
                    value={config.targetPoints}
                    onChange={(e) =>
                      onUpdateConfig({ targetPoints: parseInt(e.target.value || '21', 10) || 21 })
                    }
                  />
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Best of Games</strong>
                  <span>Number of sets per match</span>
                </div>
                <div className="segmented">
                  {([1, 3, 5] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      className={config.bestOfGames === b ? 'active' : ''}
                      onClick={() => onUpdateConfig({ bestOfGames: b })}
                    >
                      Best of {b}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Win by 2 Points (Deuce)</strong>
                  <span>Require a 2-point lead when tied near target score</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${config.winByTwo ? 'on' : ''}`}
                  onClick={() => onUpdateConfig({ winByTwo: !config.winByTwo })}
                />
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Maximum Cap Score</strong>
                  <span>BWF cap is 30 (set 0 for no cap)</span>
                </div>
                <input
                  id="input-max-cap"
                  type="number"
                  min={0}
                  max={60}
                  className="number-input"
                  value={config.maxPointsCap}
                  onChange={(e) =>
                    onUpdateConfig({ maxPointsCap: parseInt(e.target.value || '0', 10) || 0 })
                  }
                />
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Doubles Server &amp; Court Tracking</strong>
                  <span>Show Right/Left (R/L) service box &amp; highlight active server</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${config.doublesCourtTracking ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateConfig({ doublesCourtTracking: !config.doublesCourtTracking })
                  }
                />
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Deciding-Game Interval Prompt</strong>
                  <span>Prompt to swap court sides at halfway point (e.g. 11 in Game 3)</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${config.autoCourtChangePrompt ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateConfig({ autoCourtChangePrompt: !config.autoCourtChangePrompt })
                  }
                />
              </div>
            </div>
          )}

          {tab === 'voice' && (
            <div className="setting-group">
              <div className="setting-row">
                <div className="setting-label">
                  <strong>Voice Score Readout</strong>
                  <span>Read scores aloud automatically when points are added</span>
                </div>
                <button
                  id="toggle-voice-enabled"
                  type="button"
                  className={`toggle-switch ${speech.enabled ? 'on' : ''}`}
                  onClick={() => onUpdateSpeech({ ...speech, enabled: !speech.enabled })}
                />
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Speech Order</strong>
                  <span>Which team&rsquo;s score is called first</span>
                </div>
                <select
                  className="select-input"
                  value={speech.order}
                  onChange={(e) =>
                    onUpdateSpeech({ ...speech, order: e.target.value as SpeechOrder })
                  }
                >
                  <option value="server-receiver">Server → Receiver (BWF)</option>
                  <option value="left-right">Left → Right</option>
                  <option value="scorer-first">Point-getter first</option>
                </select>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Speech Language</strong>
                </div>
                <select
                  className="select-input"
                  value={speech.lang}
                  onChange={(e) =>
                    onUpdateSpeech({ ...speech, lang: e.target.value, voiceURI: '' })
                  }
                >
                  {SPEECH_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              {filteredVoices.length > 0 && (
                <div className="setting-row">
                  <div className="setting-label">
                    <strong>Voice</strong>
                  </div>
                  <select
                    className="select-input"
                    value={speech.voiceURI}
                    onChange={(e) => onUpdateSpeech({ ...speech, voiceURI: e.target.value })}
                    style={{ maxWidth: 240 }}
                  >
                    <option value="">System Default</option>
                    {filteredVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Badminton Callouts (English)</strong>
                  <span>Say &ldquo;love&rdquo; for 0, &ldquo;all&rdquo; on ties, and game/match point</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${speech.badmintonTerms ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateSpeech({ ...speech, badmintonTerms: !speech.badmintonTerms })
                  }
                />
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Tap Sound Effects</strong>
                  <span>Subtle audio feedback on point, deduct, and timer alerts</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${appearance.soundEffects ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateAppearance({
                      ...appearance,
                      soundEffects: !appearance.soundEffects,
                    })
                  }
                />
              </div>

              <div>
                <button type="button" className="action-btn" onClick={onTestSpeech}>
                  <Volume2 size={16} />
                  <span>Test Score Announcement</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'roster' && (
            <div className="setting-group">
              <div>
                <strong style={{ display: 'block', marginBottom: 6, fontSize: '0.88rem' }}>
                  Saved Player Roster
                </strong>
                <span
                  style={{
                    display: 'block',
                    marginBottom: 10,
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Pre-register players to quickly assign them when tapping names on the scoreboard.
                </span>

                <form
                  onSubmit={handleAddPlayer}
                  style={{ display: 'flex', gap: 8, marginBottom: 12 }}
                >
                  <input
                    id="input-add-roster"
                    type="text"
                    className="text-input"
                    placeholder="Add player name..."
                    value={newPlayer}
                    onChange={(e) => setNewPlayer(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="action-btn primary">
                    <Plus size={16} />
                    <span>Add</span>
                  </button>
                </form>

                <div className="roster-chips">
                  {roster.map((player) => (
                    <span key={player} className="roster-chip">
                      <span>{player}</span>
                      <button
                        type="button"
                        className="roster-chip-remove"
                        onClick={() => onRemoveRosterPlayer(player)}
                        aria-label={`Remove ${player}`}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--border-subtle)' }} />

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Show Timer Screen</strong>
                  <span>Hide if you prefer a minimalist scoreboard-only interface</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${appearance.showTimerTab ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateAppearance({
                      ...appearance,
                      showTimerTab: !appearance.showTimerTab,
                    })
                  }
                />
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Show Match History Screen</strong>
                  <span>Toggle Match History tab visibility</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${appearance.showHistoryTab ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateAppearance({
                      ...appearance,
                      showHistoryTab: !appearance.showHistoryTab,
                    })
                  }
                />
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Keep Screen Awake</strong>
                  <span>Use Screen Wake Lock API during active matches (HTTPS)</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${appearance.keepScreenAwake ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateAppearance({
                      ...appearance,
                      keepScreenAwake: !appearance.keepScreenAwake,
                    })
                  }
                />
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="action-btn primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
