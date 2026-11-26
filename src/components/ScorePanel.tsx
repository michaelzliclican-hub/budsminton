import { ArrowUpDown, Minus } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { CourtSide, MatchMode, PointStatus, TeamState } from '../engine/types';
import { ShuttleIcon } from './ShuttleIcon';

interface ScorePanelProps {
  side: CourtSide;
  team: TeamState;
  teamColor: string;
  mode: MatchMode;
  isServing: boolean;
  activeServerPlayerIndex: 0 | 1 | null;
  serviceCourt: 'right' | 'left' | null;
  doublesCourtTracking: boolean;
  pointStatus: PointStatus;
  gamePointHighlight: boolean;
  gamePointColor: string;
  disabled: boolean;
  onAddPoint: () => void;
  onDeductPoint: () => void;
  onEditPlayers: () => void;
  onSwapPartners: () => void;
}

export function ScorePanel({
  side,
  team,
  teamColor,
  mode,
  isServing,
  activeServerPlayerIndex,
  serviceCourt,
  doublesCourtTracking,
  pointStatus,
  gamePointHighlight,
  gamePointColor,
  disabled,
  onAddPoint,
  onDeductPoint,
  onEditPlayers,
  onSwapPartners,
}: ScorePanelProps) {
  const isCriticalPoint = pointStatus.isMatchPoint || pointStatus.isGamePoint;
  const highlightDigits = gamePointHighlight && isCriticalPoint;

  const panelStyle = {
    '--team-color': teamColor,
    '--gp-color': gamePointColor,
  } as CSSProperties;

  const renderPlayerRow = (playerIndex: 0 | 1) => {
    const isPlayerServing =
      isServing &&
      doublesCourtTracking &&
      mode === 'doubles' &&
      activeServerPlayerIndex === playerIndex;

    const courtSideLabel =
      mode === 'doubles' && doublesCourtTracking
        ? team.rightCourtPlayerIndex === playerIndex
          ? 'R'
          : 'L'
        : null;

    return (
      <div className="player-row" key={playerIndex}>
        {courtSideLabel && (
          <span
            className="court-box-tag"
            title={courtSideLabel === 'R' ? 'Right (Even) Service Box' : 'Left (Odd) Service Box'}
          >
            {courtSideLabel}
          </span>
        )}
        <span className={`player-name ${playerIndex === 1 ? 'secondary' : ''}`}>
          {team.players[playerIndex]}
        </span>
        {isPlayerServing && (
          <span className="active-server-dot" title="Active Server">
            <ShuttleIcon size={13} />
          </span>
        )}
      </div>
    );
  };

  return (
    <section
      id={`score-panel-${side}`}
      className="score-panel"
      style={panelStyle}
      aria-label={`${team.players[0]} score panel`}
    >
      <div className="score-panel-header">
        <button
          id={`btn-edit-players-${side}`}
          type="button"
          className="player-names-btn"
          onClick={onEditPlayers}
          title="Tap to edit player names"
        >
          {renderPlayerRow(0)}
          {mode === 'doubles' && renderPlayerRow(1)}
        </button>

        <div className="header-right-badges">
          {isServing && (
            <span className="serve-badge" aria-label="Serving">
              <ShuttleIcon size={15} />
              <span>
                Serve
                {doublesCourtTracking && serviceCourt
                  ? ` · ${serviceCourt === 'right' ? 'R' : 'L'}`
                  : ''}
              </span>
            </span>
          )}
          {isCriticalPoint && (
            <span className="point-callout-badge">
              {pointStatus.isMatchPoint ? 'Match Point' : 'Game Point'}
            </span>
          )}
        </div>
      </div>

      <button
        id={`btn-score-${side}`}
        type="button"
        className="score-tap-area"
        onClick={onAddPoint}
        disabled={disabled}
        aria-label={`Add point to ${team.players[0]} (current score ${team.points})`}
      >
        <span
          key={team.points}
          className={`score-digit ${highlightDigits ? 'is-game-point' : ''}`}
        >
          {team.points}
        </span>
        {!disabled && <span className="tap-hint">Tap to score</span>}
      </button>

      <div className="score-panel-footer">
        <button
          id={`btn-deduct-${side}`}
          type="button"
          className="deduct-btn"
          onClick={onDeductPoint}
          disabled={disabled || team.points === 0}
          aria-label={`Deduct point from ${team.players[0]}`}
          title="Deduct 1 point"
        >
          <Minus size={18} />
        </button>

        {mode === 'doubles' && doublesCourtTracking && (
          <button
            id={`btn-swap-partners-${side}`}
            type="button"
            className="partner-swap-btn"
            onClick={onSwapPartners}
            title="Swap Right/Left court positions for this pair"
          >
            <ArrowUpDown size={14} />
            <span>Swap R/L</span>
          </button>
        )}
      </div>
    </section>
  );
}
