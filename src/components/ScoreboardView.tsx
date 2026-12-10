import { ArrowLeftRight, CheckCircle2, Play, RotateCcw, Trophy } from 'lucide-react';
import {
  getActiveServerInfo,
  getPointStatus,
  getTeamDisplayName,
  shouldShowDecidingIntervalPrompt,
} from '../engine/scoring';
import type { AppearanceSettings, MatchState, SpeechSettings, TeamId } from '../engine/types';
import { ActionBar } from './ActionBar';
import { ScorePanel } from './ScorePanel';

interface ScoreboardViewProps {
  match: MatchState;
  appearance: AppearanceSettings;
  speech: SpeechSettings;
  onAddPoint: (teamId: TeamId) => void;
  onDeductPoint: (teamId: TeamId) => void;
  onStartNextGame: (swapCourts: boolean) => void;
  onCourtChange: (dismissInterval?: boolean) => void;
  onDismissInterval: () => void;
  onToggleServe: () => void;
  onSwapPartners: (teamId: TeamId) => void;
  onUndo: () => void;
  onRepeatSpeech: () => void;
  onEditPlayers: (teamId: TeamId) => void;
  onOpenReset: () => void;
  onNewMatchAfterWin: () => void;
}

export function ScoreboardView({
  match,
  appearance,
  speech,
  onAddPoint,
  onDeductPoint,
  onStartNextGame,
  onCourtChange,
  onDismissInterval,
  onToggleServe,
  onSwapPartners,
  onUndo,
  onRepeatSpeech,
  onEditPlayers,
  onOpenReset,
  onNewMatchAfterWin,
}: ScoreboardViewProps) {
  const leftTeam = match.teams[match.leftTeamId];
  const rightTeam = match.teams[match.rightTeamId];
  const activeServer = getActiveServerInfo(match);
  const showIntervalPrompt = shouldShowDecidingIntervalPrompt(match);

  const leftColor = appearance.teamColors[leftTeam.id];
  const rightColor = appearance.teamColors[rightTeam.id];

  const winnerName = match.matchWinner
    ? getTeamDisplayName(match.teams[match.matchWinner], match.config.mode)
    : match.gameWinner
      ? getTeamDisplayName(match.teams[match.gameWinner], match.config.mode)
      : '';

  return (
    <main className="scoreboard-view">
      {/* Unified Match Games Strip & Controls */}
      <div className="match-strip">
        <div className="match-strip-left">
          <div className="sets-scoreboard">
            <span className="sets-label">Games</span>
            <div className="sets-counter" aria-label="Games won">
              <span className="set-dot-badge" style={{ backgroundColor: leftColor }}>
                {leftTeam.gamesWon}
              </span>
              <span aria-hidden="true">–</span>
              <span className="set-dot-badge" style={{ backgroundColor: rightColor }}>
                {rightTeam.gamesWon}
              </span>
            </div>
          </div>

          {match.completedGames.length > 0 && (
            <div className="completed-games-list" aria-label="Completed game scores">
              {match.completedGames.map((g) => {
                const leftScore = match.leftTeamId === 'team1' ? g.team1 : g.team2;
                const rightScore = match.rightTeamId === 'team1' ? g.team1 : g.team2;
                return (
                  <span key={g.gameNumber} className="completed-game-chip">
                    G{g.gameNumber}: {leftScore}–{rightScore}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <ActionBar
          canUndo={match.undoStack.length > 0}
          speechEnabled={speech.enabled}
          onCourtChange={() => onCourtChange(false)}
          onToggleServe={onToggleServe}
          onUndo={onUndo}
          onRepeatSpeech={onRepeatSpeech}
          onOpenReset={onOpenReset}
        />

        <span className="match-rules-summary">
          Best of {match.config.bestOfGames} · {match.config.targetPoints} pts
          {match.config.maxPointsCap > 0 ? ` (cap ${match.config.maxPointsCap})` : ''}
        </span>
      </div>

      {/* Deciding Game Halfway Court-Change Banner */}
      {showIntervalPrompt && (
        <div className="status-banner" role="status">
          <div className="status-banner-text">
            <ArrowLeftRight size={18} />
            <span>
              Deciding game interval ({Math.ceil(match.config.targetPoints / 2)} pts) — Change ends?
            </span>
          </div>
          <div className="status-banner-actions">
            <button
              id="btn-interval-swap"
              type="button"
              className="action-btn primary"
              onClick={() => onCourtChange(true)}
            >
              Swap Court
            </button>
            <button
              id="btn-interval-dismiss"
              type="button"
              className="action-btn"
              onClick={onDismissInterval}
            >
              Keep Sides
            </button>
          </div>
        </div>
      )}

      {/* Pending Next Game Banner */}
      {match.pendingNextGame && !match.isMatchOver && (
        <div className="status-banner" role="status">
          <div className="status-banner-text">
            <CheckCircle2 size={19} />
            <span>
              Game {match.completedGames.length} won by <strong>{winnerName}</strong>
            </span>
          </div>
          <div className="status-banner-actions">
            <button
              id="btn-next-game-swap"
              type="button"
              className="action-btn primary"
              onClick={() => onStartNextGame(true)}
            >
              <Play size={15} />
              <span>Start Game {match.completedGames.length + 1} &amp; Swap Sides</span>
            </button>
            <button
              id="btn-next-game-keep"
              type="button"
              className="action-btn"
              onClick={() => onStartNextGame(false)}
            >
              Keep Sides
            </button>
          </div>
        </div>
      )}

      {/* Match Over Banner */}
      {match.isMatchOver && (
        <div className="status-banner" role="status">
          <div className="status-banner-text">
            <Trophy size={19} />
            <span>
              Match Complete — <strong>{winnerName}</strong> wins ({leftTeam.gamesWon}–
              {rightTeam.gamesWon})! Saved to History.
            </span>
          </div>
          <div className="status-banner-actions">
            <button
              id="btn-new-match"
              type="button"
              className="action-btn primary"
              onClick={onNewMatchAfterWin}
            >
              <RotateCcw size={15} />
              <span>New Match</span>
            </button>
          </div>
        </div>
      )}

      {/* Split Scoreboard Panels */}
      <div className="court-grid">
        <ScorePanel
          side="left"
          team={leftTeam}
          teamColor={leftColor}
          mode={match.config.mode}
          isServing={match.serverTeam === leftTeam.id}
          activeServerPlayerIndex={
            activeServer.teamId === leftTeam.id ? activeServer.playerIndex : null
          }
          serviceCourt={activeServer.teamId === leftTeam.id ? activeServer.serviceCourt : null}
          doublesCourtTracking={match.config.doublesCourtTracking}
          pointStatus={getPointStatus(match, leftTeam.id)}
          gamePointHighlight={appearance.gamePointHighlight}
          gamePointColor={appearance.gamePointColor}
          disabled={match.isMatchOver || match.pendingNextGame}
          onAddPoint={() => onAddPoint(leftTeam.id)}
          onDeductPoint={() => onDeductPoint(leftTeam.id)}
          onEditPlayers={() => onEditPlayers(leftTeam.id)}
          onSwapPartners={() => onSwapPartners(leftTeam.id)}
        />

        <ScorePanel
          side="right"
          team={rightTeam}
          teamColor={rightColor}
          mode={match.config.mode}
          isServing={match.serverTeam === rightTeam.id}
          activeServerPlayerIndex={
            activeServer.teamId === rightTeam.id ? activeServer.playerIndex : null
          }
          serviceCourt={activeServer.teamId === rightTeam.id ? activeServer.serviceCourt : null}
          doublesCourtTracking={match.config.doublesCourtTracking}
          pointStatus={getPointStatus(match, rightTeam.id)}
          gamePointHighlight={appearance.gamePointHighlight}
          gamePointColor={appearance.gamePointColor}
          disabled={match.isMatchOver || match.pendingNextGame}
          onAddPoint={() => onAddPoint(rightTeam.id)}
          onDeductPoint={() => onDeductPoint(rightTeam.id)}
          onEditPlayers={() => onEditPlayers(rightTeam.id)}
          onSwapPartners={() => onSwapPartners(rightTeam.id)}
        />
      </div>
    </main>
  );
}
