import {
  Clock,
  History,
  Maximize2,
  Minimize2,
  Settings,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import type { ActiveTab, AppearanceSettings, MatchMode } from '../engine/types';
import { formatClock } from '../hooks/useTimer';
import { ShuttleIcon } from './ShuttleIcon';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  mode: MatchMode;
  onToggleMode: () => void;
  appearance: AppearanceSettings;
  timerSeconds: number;
  timerRunning: boolean;
  historyCount: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  activeTab,
  onTabChange,
  mode,
  onToggleMode,
  appearance,
  timerSeconds,
  timerRunning,
  historyCount,
  isFullscreen,
  onToggleFullscreen,
  onOpenSettings,
}: TopBarProps) {
  const showTabs = appearance.showTimerTab || appearance.showHistoryTab;

  return (
    <header className="top-bar">
      <div className="top-bar-brand">
        <span className="brand-mark">
          <ShuttleIcon size={20} />
        </span>
        <div>
          <h1 className="brand-title">Budsminton</h1>
          <span className="brand-subtitle">Badminton Scoreboard</span>
        </div>
      </div>

      {showTabs && (
        <nav className="nav-tabs" aria-label="Main views">
          <button
            id="tab-scoreboard"
            type="button"
            className={`nav-tab ${activeTab === 'scoreboard' ? 'active' : ''}`}
            onClick={() => onTabChange('scoreboard')}
          >
            <Trophy size={15} />
            <span>Score</span>
          </button>

          {appearance.showTimerTab && (
            <button
              id="tab-timer"
              type="button"
              className={`nav-tab ${activeTab === 'timer' ? 'active' : ''}`}
              onClick={() => onTabChange('timer')}
            >
              <Clock size={15} />
              <span>Timer</span>
              {(timerRunning || timerSeconds > 0) && (
                <span className="tab-badge">{formatClock(timerSeconds)}</span>
              )}
            </button>
          )}

          {appearance.showHistoryTab && (
            <button
              id="tab-history"
              type="button"
              className={`nav-tab ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => onTabChange('history')}
            >
              <History size={15} />
              <span>History</span>
              {historyCount > 0 && <span className="tab-badge">{historyCount}</span>}
            </button>
          )}
        </nav>
      )}

      <div className="top-bar-actions">
        <button
          id="btn-toggle-mode"
          type="button"
          className="mode-pill"
          onClick={onToggleMode}
          title="Switch between Singles and Doubles"
        >
          {mode === 'singles' ? <User size={15} /> : <Users size={15} />}
          <span>{mode === 'singles' ? 'Singles' : 'Doubles'}</span>
        </button>

        <button
          id="btn-fullscreen"
          type="button"
          className={`icon-btn ${isFullscreen ? 'active' : ''}`}
          onClick={onToggleFullscreen}
          title="Toggle Fullscreen (F)"
          aria-label="Toggle Fullscreen"
        >
          {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </button>

        <button
          id="btn-open-settings"
          type="button"
          className="icon-btn"
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Open Settings"
        >
          <Settings size={17} />
        </button>
      </div>
    </header>
  );
}
