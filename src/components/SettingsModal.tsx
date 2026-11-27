import {
  ChevronDown,
  ChevronUp,
  Database,
  ExternalLink,
  Plus,
  RefreshCw,
  RotateCcw,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  DEFAULT_TEAM_COLORS,
  GAME_POINT_COLOR_SWATCHES,
  TEAM_COLOR_SWATCHES,
  gamesNeededToWin,
} from '../engine/scoring';
import {
  getSupabaseDashboardUrl,
  type CloudSyncState,
  type SupabaseCredentials,
} from '../engine/supabaseSync';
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

interface NumberStepperProps {
  id: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  ariaLabel: string;
  onChange: (next: number) => void;
  getNextUp?: (current: number) => number;
  getNextDown?: (current: number) => number;
}

function NumberStepper({
  id,
  value,
  min,
  max,
  step = 1,
  ariaLabel,
  onChange,
  getNextUp,
  getNextDown,
}: NumberStepperProps) {
  const [draft, setDraft] = useState(String(value));
  const [isFocused, setIsFocused] = useState(false);

  const displayValue = isFocused ? draft : String(value);

  const commitValue = (raw: string) => {
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    onChange(clamped);
    setDraft(String(clamped));
  };

  const handleStepUp = () => {
    const rawNext = getNextUp ? getNextUp(value) : value + step;
    const next = Math.max(min, Math.min(max, rawNext));
    onChange(next);
    setDraft(String(next));
  };

  const handleStepDown = () => {
    const rawNext = getNextDown ? getNextDown(value) : value - step;
    const next = Math.max(min, Math.min(max, rawNext));
    onChange(next);
    setDraft(String(next));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleStepUp();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleStepDown();
    }
  };

  return (
    <div className="number-stepper">
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        className="number-stepper-input"
        aria-label={ariaLabel}
        value={displayValue}
        onFocus={() => {
          setIsFocused(true);
          setDraft(String(value));
        }}
        onChange={(e) => {
          const nextRaw = e.target.value;
          setDraft(nextRaw);
          const parsed = parseInt(nextRaw, 10);
          if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
            onChange(parsed);
          }
        }}
        onBlur={() => {
          setIsFocused(false);
          commitValue(draft);
        }}
        onKeyDown={handleKeyDown}
      />
      <div className="number-stepper-arrows">
        <button
          id={`${id}-up`}
          type="button"
          className="number-stepper-btn"
          onClick={handleStepUp}
          disabled={value >= max}
          aria-label={`Increase ${ariaLabel}`}
          title={`Increase ${ariaLabel}`}
        >
          <ChevronUp size={14} />
        </button>
        <button
          id={`${id}-down`}
          type="button"
          className="number-stepper-btn"
          onClick={handleStepDown}
          disabled={value <= min}
          aria-label={`Decrease ${ariaLabel}`}
          title={`Decrease ${ariaLabel}`}
        >
          <ChevronDown size={14} />
        </button>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  config: MatchConfig;
  appearance: AppearanceSettings;
  speech: SpeechSettings;
  roster: string[];
  supabaseCreds: SupabaseCredentials;
  customSupabase: SupabaseCredentials;
  hasEnvSupabase: boolean;
  cloudConfigured: boolean;
  syncState: CloudSyncState;
  onUpdateConfig: (partial: Partial<MatchConfig>) => void;
  onUpdateAppearance: (next: AppearanceSettings) => void;
  onUpdateSpeech: (next: SpeechSettings) => void;
  onAddRosterPlayer: (name: string) => void;
  onRemoveRosterPlayer: (name: string) => void;
  onTestSpeech: () => void;
  onSaveSupabaseConfig: (next: SupabaseCredentials) => void;
  onSyncCloud: () => void;
  onPushAllToCloud: () => void;
  onClose: () => void;
}

type SettingsTab = 'rules' | 'appearance' | 'voice' | 'roster' | 'sync';

export function SettingsModal({
  config,
  appearance,
  speech,
  roster,
  supabaseCreds,
  customSupabase,
  hasEnvSupabase,
  cloudConfigured,
  syncState,
  onUpdateConfig,
  onUpdateAppearance,
  onUpdateSpeech,
  onAddRosterPlayer,
  onRemoveRosterPlayer,
  onTestSpeech,
  onSaveSupabaseConfig,
  onSyncCloud,
  onPushAllToCloud,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [newPlayer, setNewPlayer] = useState('');
  const [supabaseUrlDraft, setSupabaseUrlDraft] = useState(customSupabase.url);
  const [supabaseKeyDraft, setSupabaseKeyDraft] = useState(customSupabase.anonKey);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    setSupabaseUrlDraft(customSupabase.url);
    setSupabaseKeyDraft(customSupabase.anonKey);
  }, [customSupabase.url, customSupabase.anonKey]);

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

  const handleSaveSupabase = (e: FormEvent) => {
    e.preventDefault();
    onSaveSupabaseConfig({
      url: supabaseUrlDraft,
      anonKey: supabaseKeyDraft,
    });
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
          <button
            id="tab-settings-sync"
            type="button"
            className={`settings-tab ${tab === 'sync' ? 'active' : ''}`}
            onClick={() => setTab('sync')}
          >
            Database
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
                  <strong>Max Score (Target Points)</strong>
                  <span>Points needed to win a game (default 25, customizable 1–99)</span>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  {[11, 15, 21, 25, 30].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`action-btn ${config.targetPoints === preset ? 'primary' : ''}`}
                      style={{ height: 34, padding: '0 10px' }}
                      onClick={() => onUpdateConfig({ targetPoints: preset })}
                    >
                      {preset}
                    </button>
                  ))}
                  <NumberStepper
                    id="input-target-points"
                    value={config.targetPoints}
                    min={1}
                    max={99}
                    ariaLabel="Max score"
                    onChange={(next) => onUpdateConfig({ targetPoints: next })}
                  />
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">
                  <strong>Best of Games</strong>
                  <span>
                    Default 1 (first to {gamesNeededToWin(config.bestOfGames)}{' '}
                    {gamesNeededToWin(config.bestOfGames) === 1 ? 'game' : 'games'} wins the match)
                  </span>
                </div>
                <NumberStepper
                  id="input-best-of"
                  value={config.bestOfGames}
                  min={1}
                  max={99}
                  ariaLabel="Best of games"
                  onChange={(next) => onUpdateConfig({ bestOfGames: next })}
                />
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
                  <span>Sudden-death ceiling during deuce (0 = no cap; BWF uses 30)</span>
                </div>
                <NumberStepper
                  id="input-max-cap"
                  value={config.maxPointsCap}
                  min={0}
                  max={150}
                  ariaLabel="Maximum cap score"
                  onChange={(next) => onUpdateConfig({ maxPointsCap: next })}
                  getNextUp={(current) =>
                    current === 0 ? config.targetPoints + 1 : current + 1
                  }
                  getNextDown={(current) =>
                    current <= config.targetPoints ? 0 : current - 1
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

          {tab === 'sync' && (
            <div className="setting-group">
              <div className="sync-card">
                <div className="sync-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Database size={17} />
                    <strong style={{ fontSize: '0.92rem' }}>Supabase Shared Database</strong>
                  </div>
                  <span className={`sync-status-pill ${syncState.status}`}>
                    {syncState.status === 'syncing' && <RefreshCw size={12} className="spin" />}
                    {syncState.status === 'synced'
                      ? 'Synced'
                      : syncState.status === 'syncing'
                        ? 'Syncing…'
                        : syncState.status === 'error'
                          ? 'Sync Error'
                          : cloudConfigured
                            ? 'Ready'
                            : 'Not Connected'}
                  </span>
                </div>

                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Saves all players (<code>players</code> table) and match scores (
                  <code>matches</code> table) to Supabase Postgres with offline-safe local caching.
                </span>

                {syncState.lastSyncedAt && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Last synced: {new Date(syncState.lastSyncedAt).toLocaleString()}
                  </span>
                )}

                {syncState.pendingCount > 0 && (
                  <span style={{ fontSize: '0.76rem', color: '#f59e0b', fontWeight: 600 }}>
                    {syncState.pendingCount} offline{' '}
                    {syncState.pendingCount === 1 ? 'change' : 'changes'} queued to sync
                  </span>
                )}

                {syncState.error && (
                  <span style={{ fontSize: '0.76rem', color: '#ef4444', fontWeight: 600 }}>
                    {syncState.error}
                  </span>
                )}

                <form
                  onSubmit={handleSaveSupabase}
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <label
                    htmlFor="input-supabase-url"
                    style={{ fontSize: '0.78rem', fontWeight: 600 }}
                  >
                    Supabase Project URL
                  </label>
                  <input
                    id="input-supabase-url"
                    type="url"
                    className="text-input"
                    placeholder="https://your-project-ref.supabase.co"
                    value={supabaseUrlDraft}
                    onChange={(e) => setSupabaseUrlDraft(e.target.value)}
                  />

                  <label
                    htmlFor="input-supabase-key"
                    style={{ fontSize: '0.78rem', fontWeight: 600, marginTop: 2 }}
                  >
                    Publishable / Anon Key
                  </label>
                  <input
                    id="input-supabase-key"
                    type="password"
                    className="text-input"
                    placeholder="sb_publishable_... or eyJhbGci..."
                    value={supabaseKeyDraft}
                    onChange={(e) => setSupabaseKeyDraft(e.target.value)}
                  />

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button type="submit" className="action-btn primary">
                      Save Credentials
                    </button>
                    {(customSupabase.url || customSupabase.anonKey) && (
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => {
                          setSupabaseUrlDraft('');
                          setSupabaseKeyDraft('');
                          onSaveSupabaseConfig({ url: '', anonKey: '' });
                        }}
                      >
                        Clear Override
                      </button>
                    )}
                  </div>

                  {hasEnvSupabase && !customSupabase.url && !customSupabase.anonKey && (
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Using shared default credentials from Vercel environment (
                      <code>{supabaseCreds.url}</code>).
                    </span>
                  )}
                </form>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
                  <button
                    id="btn-settings-sync-now"
                    type="button"
                    className="action-btn primary"
                    disabled={!cloudConfigured || syncState.status === 'syncing'}
                    onClick={onSyncCloud}
                  >
                    <RefreshCw
                      size={15}
                      className={syncState.status === 'syncing' ? 'spin' : ''}
                    />
                    <span>Sync Now</span>
                  </button>

                  <button
                    id="btn-settings-push-all"
                    type="button"
                    className="action-btn"
                    disabled={!cloudConfigured || syncState.status === 'syncing'}
                    onClick={onPushAllToCloud}
                    title="Upload all local players and match history to Supabase"
                  >
                    <Upload size={15} />
                    <span>Push Local Data</span>
                  </button>

                  <a
                    href={getSupabaseDashboardUrl(supabaseCreds.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="action-btn"
                    style={{ textDecoration: 'none' }}
                  >
                    <ExternalLink size={15} />
                    <span>Open Table Editor</span>
                  </a>
                </div>
              </div>

              <div className="sync-card">
                <strong style={{ fontSize: '0.84rem' }}>One-Time Supabase Setup (~2 min)</strong>
                <ol className="sync-help-list">
                  <li>
                    Create a free project at <strong>supabase.com/dashboard</strong>.
                  </li>
                  <li>
                    Go to <strong>SQL Editor → New query</strong>, paste{' '}
                    <code>supabase/schema.sql</code>, and click <strong>Run</strong> to create the{' '}
                    <code>players</code> and <code>matches</code> tables.
                  </li>
                  <li>
                    Open <strong>Project Settings → API</strong> (or <strong>API Keys</strong>) and
                    copy the <strong>Project URL</strong> and <strong>Publishable / Anon Key</strong>.
                  </li>
                  <li>
                    Paste them above to test immediately, or add <code>VITE_SUPABASE_URL</code> and{' '}
                    <code>VITE_SUPABASE_ANON_KEY</code> in Vercel so every device shares one
                    database automatically.
                  </li>
                </ol>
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
