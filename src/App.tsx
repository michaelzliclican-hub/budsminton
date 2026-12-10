import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { HistoryView } from './components/HistoryView';
import { PlayerPickerModal } from './components/PlayerPickerModal';
import { ResetModal } from './components/ResetModal';
import { ScoreboardView } from './components/ScoreboardView';
import { SettingsModal } from './components/SettingsModal';
import { TimerView } from './components/TimerView';
import { TopBar } from './components/TopBar';
import {
  addPoint,
  deductPoint,
  dismissIntervalPrompt,
  resetCurrentGame,
  resetFullMatch,
  startNextGame,
  swapCourtSides,
  swapTeamPartners,
  toggleServeTeam,
  undoLastAction,
  updateMatchConfig,
  updateTeamPlayers,
} from './engine/scoring';
import { playTone, speakScore } from './engine/speech';
import type { ActiveTab, ScoreFont, TeamId } from './engine/types';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTimer } from './hooks/useTimer';
import { useWakeLock } from './hooks/useWakeLock';
import { useScoreboardStore } from './store/useScoreboardStore';

const SCORE_FONT_MAP: Record<ScoreFont, string> = {
  barlow: 'var(--font-score-barlow)',
  inter: 'var(--font-score-inter)',
  space: 'var(--font-score-space)',
  mono: 'var(--font-score-mono)',
};

export function App() {
  const {
    match,
    setMatch,
    appearance,
    setAppearance,
    speech,
    setSpeech,
    roster,
    addRosterPlayer,
    removeRosterPlayer,
    history,
    saveMatchRecord,
    deleteHistoryRecord,
    clearHistory,
    supabaseCreds,
    customSupabase,
    hasEnvSupabase,
    cloudConfigured,
    syncState,
    saveSupabaseConfig,
    syncWithCloud,
    pushAllToCloud,
  } = useScoreboardStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('scoreboard');
  const [showSettings, setShowSettings] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<TeamId | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const timer = useTimer(appearance.soundEffects);
  useWakeLock(appearance.keepScreenAwake);

  // Derive effective tab cleanly when Timer or History tabs are hidden in settings
  const effectiveTab: ActiveTab =
    (activeTab === 'timer' && !appearance.showTimerTab) ||
    (activeTab === 'history' && !appearance.showHistoryTab)
      ? 'scoreboard'
      : activeTab;

  // Sync fullscreen state
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleAddPoint = useCallback(
    (teamId: TeamId) => {
      if (match.isMatchOver || match.pendingNextGame) return;

      const next = addPoint(match, teamId);
      setMatch(next);

      // Auto-start count-up stopwatch on the first point of a match
      if (
        timer.mode === 'countup' &&
        !timer.running &&
        timer.elapsedSeconds === 0 &&
        match.teams.team1.points === 0 &&
        match.teams.team2.points === 0 &&
        match.completedGames.length === 0
      ) {
        timer.start();
      }

      if (appearance.soundEffects) {
        playTone(next.isMatchOver || next.pendingNextGame ? 'game' : 'point');
      }

      if (speech.enabled) {
        speakScore(next, speech);
      }

      if (!match.isMatchOver && next.isMatchOver) {
        if (timer.mode === 'countup' && timer.running) {
          timer.pause();
        }
        const elapsed =
          timer.elapsedSeconds > 0
            ? timer.elapsedSeconds
            : next.startedAt
              ? Math.max(1, Math.round((Date.now() - next.startedAt) / 1000))
              : 0;
        saveMatchRecord(next, elapsed);
      }
    },
    [match, setMatch, timer, appearance.soundEffects, speech, saveMatchRecord]
  );

  const handleDeductPoint = useCallback(
    (teamId: TeamId) => {
      if (match.teams[teamId].points <= 0 || match.isMatchOver || match.pendingNextGame) return;
      setMatch((prev) => deductPoint(prev, teamId));
      if (appearance.soundEffects) playTone('deduct');
    },
    [match, setMatch, appearance.soundEffects]
  );

  const handleUndo = useCallback(() => {
    setMatch((prev) => undoLastAction(prev));
  }, [setMatch]);

  const handleCourtChange = useCallback(
    (dismissInterval = false) => {
      setMatch((prev) => swapCourtSides(prev, dismissInterval));
    },
    [setMatch]
  );

  const handleToggleServe = useCallback(() => {
    setMatch((prev) => toggleServeTeam(prev));
  }, [setMatch]);

  const handleRepeatSpeech = useCallback(() => {
    speakScore(match, speech);
  }, [match, speech]);

  const handleToggleMode = useCallback(() => {
    setMatch((prev) =>
      updateMatchConfig(prev, {
        mode: prev.config.mode === 'singles' ? 'doubles' : 'singles',
      })
    );
  }, [setMatch]);

  const handleResetMatch = useCallback(
    (saveFirst: boolean) => {
      if (saveFirst) {
        const elapsed =
          timer.elapsedSeconds > 0
            ? timer.elapsedSeconds
            : match.startedAt
              ? Math.max(1, Math.round((Date.now() - match.startedAt) / 1000))
              : 0;
        saveMatchRecord(match, elapsed);
      }
      setMatch((prev) => resetFullMatch(prev));
      if (timer.mode === 'countup') {
        timer.reset();
      }
    },
    [match, setMatch, timer, saveMatchRecord]
  );

  const anyModalOpen = showSettings || showResetModal || editingTeamId !== null;

  useKeyboardShortcuts({
    enabled: effectiveTab === 'scoreboard' && !anyModalOpen,
    onScoreLeft: () => handleAddPoint(match.leftTeamId),
    onScoreRight: () => handleAddPoint(match.rightTeamId),
    onDeductLeft: () => handleDeductPoint(match.leftTeamId),
    onDeductRight: () => handleDeductPoint(match.rightTeamId),
    onUndo: handleUndo,
    onCourtChange: () => handleCourtChange(false),
    onToggleServe: handleToggleServe,
    onRepeatSpeech: handleRepeatSpeech,
    onToggleFullscreen: handleToggleFullscreen,
  });

  const shellStyle = {
    '--score-font': SCORE_FONT_MAP[appearance.scoreFont],
    '--score-weight': appearance.scoreWeight,
  } as CSSProperties;

  const hasCurrentScores =
    match.teams.team1.points > 0 || match.teams.team2.points > 0;

  return (
    <div
      className="app-shell"
      data-theme={appearance.theme}
      data-score-font={appearance.scoreFont}
      style={shellStyle}
    >
      <TopBar
        activeTab={effectiveTab}
        onTabChange={setActiveTab}
        mode={match.config.mode}
        onToggleMode={handleToggleMode}
        appearance={appearance}
        timerSeconds={timer.displaySeconds}
        timerRunning={timer.running}
        historyCount={history.length}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenSettings={() => setShowSettings(true)}
      />

      <div className="main-content">
        {effectiveTab === 'scoreboard' && (
          <ScoreboardView
            match={match}
            appearance={appearance}
            speech={speech}
            onAddPoint={handleAddPoint}
            onDeductPoint={handleDeductPoint}
            onStartNextGame={(swap) => setMatch((prev) => startNextGame(prev, swap))}
            onCourtChange={handleCourtChange}
            onDismissInterval={() => setMatch((prev) => dismissIntervalPrompt(prev))}
            onToggleServe={handleToggleServe}
            onSwapPartners={(teamId) => setMatch((prev) => swapTeamPartners(prev, teamId))}
            onUndo={handleUndo}
            onRepeatSpeech={handleRepeatSpeech}
            onEditPlayers={(teamId) => setEditingTeamId(teamId)}
            onOpenReset={() => setShowResetModal(true)}
            onNewMatchAfterWin={() => handleResetMatch(false)}
          />
        )}

        {effectiveTab === 'timer' && <TimerView timer={timer} />}

        {effectiveTab === 'history' && (
          <HistoryView
            history={history}
            canSaveCurrent={hasCurrentScores || match.completedGames.length > 0}
            cloudConfigured={cloudConfigured}
            syncState={syncState}
            onSyncCloud={() => void syncWithCloud()}
            onSaveCurrent={() => {
              const elapsed =
                timer.elapsedSeconds > 0
                  ? timer.elapsedSeconds
                  : match.startedAt
                    ? Math.max(1, Math.round((Date.now() - match.startedAt) / 1000))
                    : 0;
              saveMatchRecord(match, elapsed);
            }}
            onDeleteRecord={deleteHistoryRecord}
            onClearHistory={clearHistory}
          />
        )}
      </div>

      {showSettings && (
        <SettingsModal
          config={match.config}
          appearance={appearance}
          speech={speech}
          roster={roster}
          supabaseCreds={supabaseCreds}
          customSupabase={customSupabase}
          hasEnvSupabase={hasEnvSupabase}
          cloudConfigured={cloudConfigured}
          syncState={syncState}
          onUpdateConfig={(partial) => setMatch((prev) => updateMatchConfig(prev, partial))}
          onUpdateAppearance={setAppearance}
          onUpdateSpeech={setSpeech}
          onAddRosterPlayer={addRosterPlayer}
          onRemoveRosterPlayer={removeRosterPlayer}
          onTestSpeech={() => speakScore(match, { ...speech, enabled: true })}
          onSaveSupabaseConfig={saveSupabaseConfig}
          onSyncCloud={() => void syncWithCloud()}
          onPushAllToCloud={() => void pushAllToCloud()}
          onClose={() => setShowSettings(false)}
        />
      )}

      {editingTeamId && (
        <PlayerPickerModal
          teamId={editingTeamId}
          mode={match.config.mode}
          initialPlayers={match.teams[editingTeamId].players}
          teamColor={appearance.teamColors[editingTeamId]}
          roster={roster}
          cloudConfigured={cloudConfigured}
          syncState={syncState}
          onSyncCloud={() => void syncWithCloud()}
          onSave={(players, newColor) => {
            setMatch((prev) => updateTeamPlayers(prev, editingTeamId, players));
            setAppearance((prev) => ({
              ...prev,
              teamColors: {
                ...prev.teamColors,
                [editingTeamId]: newColor,
              },
            }));
          }}
          onAddToRoster={addRosterPlayer}
          onClose={() => setEditingTeamId(null)}
        />
      )}

      {showResetModal && (
        <ResetModal
          hasScores={hasCurrentScores}
          hasCompletedGames={match.completedGames.length > 0}
          onResetGame={() => setMatch((prev) => resetCurrentGame(prev))}
          onResetMatch={handleResetMatch}
          onClose={() => setShowResetModal(false)}
        />
      )}
    </div>
  );
}

export default App;
