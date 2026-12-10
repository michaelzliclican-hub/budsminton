import {
  ArrowDown,
  ArrowUp,
  Award,
  Calendar,
  Download,
  List,
  RefreshCw,
  Save,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CloudSyncState } from '../engine/supabaseSync';
import {
  computePlayerReport,
  exportPlayerReportAsCsv,
  filterHistoryByDate,
  formatShortDate,
  getAvailableMatchDates,
  sortPlayerReport,
  type PlayerSortKey,
  type ReportModeFilter,
  type SortDirection,
} from '../engine/stats';
import type { MatchRecord } from '../engine/types';
import { formatClock } from '../hooks/useTimer';
import { exportHistoryAsCsv, exportHistoryAsJson } from '../store/useScoreboardStore';

interface HistoryViewProps {
  history: MatchRecord[];
  canSaveCurrent: boolean;
  cloudConfigured: boolean;
  syncState: CloudSyncState;
  onSyncCloud: () => void;
  onSaveCurrent: () => void;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
}

type HistorySubTab = 'report' | 'log';

export function HistoryView({
  history,
  canSaveCurrent,
  cloudConfigured,
  syncState,
  onSyncCloud,
  onSaveCurrent,
  onDeleteRecord,
  onClearHistory,
}: HistoryViewProps) {
  const [subTab, setSubTab] = useState<HistorySubTab>('report');
  const [modeFilter, setModeFilter] = useState<ReportModeFilter>('all');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<PlayerSortKey>('wins');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const availableDates = useMemo(
    () => getAvailableMatchDates(history, modeFilter),
    [history, modeFilter]
  );

  const effectiveDateFilter = useMemo(() => {
    if (dateFilter === 'all') return 'all';
    return availableDates.some((d) => d.dateKey === dateFilter) ? dateFilter : 'all';
  }, [dateFilter, availableDates]);

  const latestDateOption = availableDates[0] ?? null;

  // Overall top players across all dates (for the selected Singles/Doubles/All category)
  const overallRankedPlayers = useMemo(
    () => computePlayerReport(history, modeFilter, 'all'),
    [history, modeFilter]
  );

  // Filtered table stats (respects both Category and Date filter)
  const rankedPlayers = useMemo(
    () => computePlayerReport(history, modeFilter, effectiveDateFilter),
    [history, modeFilter, effectiveDateFilter]
  );

  // Most recent session (or selected date) top players shown beside Overall Top Players
  const recentTargetDateKey =
    effectiveDateFilter !== 'all' ? effectiveDateFilter : latestDateOption?.dateKey ?? null;

  const recentRankedPlayers = useMemo(() => {
    if (!recentTargetDateKey) return [];
    return computePlayerReport(history, modeFilter, recentTargetDateKey);
  }, [history, modeFilter, recentTargetDateKey]);

  const sortedPlayers = useMemo(
    () => sortPlayerReport(rankedPlayers, sortBy, sortDir),
    [rankedPlayers, sortBy, sortDir]
  );

  const filteredLog = useMemo(() => {
    const byMode =
      modeFilter === 'all'
        ? history
        : history.filter((record) => record.mode === modeFilter);
    return filterHistoryByDate(byMode, effectiveDateFilter);
  }, [history, modeFilter, effectiveDateFilter]);

  const handleSortClick = (key: PlayerSortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: PlayerSortKey) => {
    if (sortBy !== key) return null;
    return sortDir === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />;
  };

  return (
    <main className="subview-container">
      <div className="subview-inner wide">
        {/* Top Header & Sub-Tab Switcher */}
        <div className="history-header">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
              Player Rankings &amp; Match History
            </h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Singles &amp; Doubles win rankings, session filtering, and match log.
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="segmented" role="tablist" aria-label="History view mode">
              <button
                id="btn-subtab-report"
                type="button"
                className={subTab === 'report' ? 'active' : ''}
                onClick={() => setSubTab('report')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Award size={14} />
                <span>Player Report</span>
              </button>
              <button
                id="btn-subtab-log"
                type="button"
                className={subTab === 'log' ? 'active' : ''}
                onClick={() => setSubTab('log')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <List size={14} />
                <span>Match Log ({filteredLog.length})</span>
              </button>
            </div>

            {cloudConfigured && (
              <button
                id="btn-history-sync-cloud"
                type="button"
                className="action-btn"
                onClick={onSyncCloud}
                disabled={syncState.status === 'syncing'}
                title="Refresh players and match scores from Supabase"
              >
                <RefreshCw
                  size={15}
                  className={syncState.status === 'syncing' ? 'spin' : ''}
                />
                <span>{syncState.status === 'syncing' ? 'Syncing…' : 'Sync DB'}</span>
              </button>
            )}

            {canSaveCurrent && (
              <button
                id="btn-save-current-match"
                type="button"
                className="action-btn primary"
                onClick={onSaveCurrent}
              >
                <Save size={15} />
                <span>Save Current</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter & Export Toolbar */}
        <div className="report-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="toolbar-label">Category:</span>
              <div className="segmented" role="group" aria-label="Filter by Singles or Doubles">
                {(['all', 'singles', 'doubles'] as ReportModeFilter[]).map((m) => (
                  <button
                    key={m}
                    id={`btn-filter-${m}`}
                    type="button"
                    className={modeFilter === m ? 'active' : ''}
                    onClick={() => setModeFilter(m)}
                  >
                    {m === 'all' ? 'All' : m === 'singles' ? 'Singles' : 'Doubles'}
                  </button>
                ))}
              </div>
            </div>

            {availableDates.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  className="toolbar-label"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Calendar size={13} />
                  Date:
                </span>
                <select
                  id="select-date-filter"
                  className="select-input date-filter-select"
                  value={effectiveDateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  aria-label="Filter by play date"
                >
                  <option value="all">All Dates</option>
                  {availableDates.map((d, idx) => (
                    <option key={d.dateKey} value={d.dateKey}>
                      {idx === 0 ? `Latest · ${d.label}` : d.label} ({d.count}{' '}
                      {d.count === 1 ? 'match' : 'matches'})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {subTab === 'report' && rankedPlayers.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="toolbar-label">Sort:</span>
              <div className="segmented" role="group" aria-label="Sort players">
                <button
                  id="btn-sort-wins"
                  type="button"
                  className={sortBy === 'wins' ? 'active' : ''}
                  onClick={() => handleSortClick('wins')}
                >
                  Wins {sortBy === 'wins' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </button>
                <button
                  id="btn-sort-losses"
                  type="button"
                  className={sortBy === 'losses' ? 'active' : ''}
                  onClick={() => handleSortClick('losses')}
                >
                  Losses {sortBy === 'losses' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </button>
                <button
                  id="btn-sort-winrate"
                  type="button"
                  className={sortBy === 'winRate' ? 'active' : ''}
                  onClick={() => handleSortClick('winRate')}
                >
                  Win % {sortBy === 'winRate' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </button>
                <button
                  id="btn-sort-diff"
                  type="button"
                  className={sortBy === 'pointDiff' ? 'active' : ''}
                  onClick={() => handleSortClick('pointDiff')}
                >
                  +/- {sortBy === 'pointDiff' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                </button>
              </div>

              <button
                id="btn-export-report-csv"
                type="button"
                className="action-btn"
                style={{ height: 34, padding: '0 11px', fontSize: '0.8rem' }}
                onClick={() => exportPlayerReportAsCsv(sortedPlayers, modeFilter)}
              >
                <Download size={14} />
                <span>Report CSV</span>
              </button>
            </div>
          )}

          {subTab === 'log' && history.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                id="btn-export-csv"
                type="button"
                className="action-btn"
                style={{ height: 34, padding: '0 11px', fontSize: '0.8rem' }}
                onClick={() => exportHistoryAsCsv(filteredLog)}
              >
                <Download size={14} />
                <span>CSV</span>
              </button>
              <button
                id="btn-export-json"
                type="button"
                className="action-btn"
                style={{ height: 34, padding: '0 11px', fontSize: '0.8rem' }}
                onClick={() => exportHistoryAsJson(filteredLog)}
              >
                <Download size={14} />
                <span>JSON</span>
              </button>
              <button
                id="btn-clear-history"
                type="button"
                className="action-btn danger"
                style={{ height: 34, padding: '0 11px', fontSize: '0.8rem' }}
                onClick={onClearHistory}
              >
                <Trash2 size={14} />
                <span>Clear All</span>
              </button>
            </div>
          )}
        </div>

        {/* ==================== PLAYER RANKINGS & REPORT ==================== */}
        {subTab === 'report' && (
          <>
            {overallRankedPlayers.length === 0 ? (
              <div className="card empty-state">
                <Award size={36} style={{ opacity: 0.45, marginBottom: 10 }} />
                <p style={{ margin: '0 0 6px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  No {modeFilter === 'all' ? '' : `${modeFilter} `}player stats yet
                </p>
                <p style={{ margin: 0, fontSize: '0.85rem' }}>
                  Complete a match or tap &ldquo;Save Current&rdquo; to generate player win rankings and score reports.
                </p>
              </div>
            ) : (
              <>
                {/* Side-by-Side: Overall Top Players vs Most Recent Session Top Players */}
                <div className="top-players-split" aria-label="Overall and most recent top players">
                  <section className="top-players-panel" aria-label="Overall top players">
                    <div className="top-players-panel-header">
                      <span className="top-players-title">
                        <Trophy size={15} />
                        <span>Overall Top Players</span>
                      </span>
                      <span className="top-players-badge">All Dates</span>
                    </div>
                    <div className="top-players-list">
                      {overallRankedPlayers.slice(0, 3).map((player) => (
                        <div key={`overall-${player.name}`} className="top-player-row">
                          <span className={`rank-badge rank-${player.rank}`}>
                            #{player.rank}
                          </span>
                          <span className="top-player-name">{player.name}</span>
                          <span className="top-player-record">
                            <strong>
                              {player.wins}W–{player.losses}L
                            </strong>
                            <span className="top-player-meta">
                              {player.winRate}% ·{' '}
                              {player.pointDiff >= 0 ? `+${player.pointDiff}` : player.pointDiff}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section
                    className="top-players-panel"
                    aria-label="Most recent session top players"
                  >
                    <div className="top-players-panel-header">
                      <span className="top-players-title">
                        <Calendar size={15} />
                        <span>
                          {effectiveDateFilter !== 'all'
                            ? 'Selected Date Top Players'
                            : 'Most Recent Session'}
                        </span>
                      </span>
                      {recentTargetDateKey && (
                        <span className="top-players-badge accent">
                          {formatShortDate(recentTargetDateKey)}
                        </span>
                      )}
                    </div>
                    <div className="top-players-list">
                      {recentRankedPlayers.slice(0, 3).map((player) => (
                        <div key={`recent-${player.name}`} className="top-player-row">
                          <span className={`rank-badge rank-${player.rank}`}>
                            #{player.rank}
                          </span>
                          <span className="top-player-name">{player.name}</span>
                          <span className="top-player-record">
                            <strong>
                              {player.wins}W–{player.losses}L
                            </strong>
                            <span className="top-player-meta">
                              {player.winRate}% ·{' '}
                              {player.pointDiff >= 0 ? `+${player.pointDiff}` : player.pointDiff}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* Full Sortable Player Report Table */}
                <div className="card table-card">
                  <div className="table-scroll">
                    <table className="report-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>
                            <button
                              type="button"
                              className="th-sort-btn"
                              onClick={() => handleSortClick('name')}
                            >
                              Player {renderSortIcon('name')}
                            </button>
                          </th>
                          <th>
                            <button
                              type="button"
                              className="th-sort-btn"
                              onClick={() => handleSortClick('lastPlayedAt')}
                            >
                              Date {renderSortIcon('lastPlayedAt')}
                            </button>
                          </th>
                          <th className="num">
                            <button
                              type="button"
                              className="th-sort-btn num"
                              onClick={() => handleSortClick('matchesPlayed')}
                            >
                              MP {renderSortIcon('matchesPlayed')}
                            </button>
                          </th>
                          <th className="num">
                            <button
                              type="button"
                              className="th-sort-btn num"
                              onClick={() => handleSortClick('wins')}
                            >
                              Wins {renderSortIcon('wins')}
                            </button>
                          </th>
                          <th className="num">
                            <button
                              type="button"
                              className="th-sort-btn num"
                              onClick={() => handleSortClick('losses')}
                            >
                              Losses {renderSortIcon('losses')}
                            </button>
                          </th>
                          <th className="num">
                            <button
                              type="button"
                              className="th-sort-btn num"
                              onClick={() => handleSortClick('winRate')}
                            >
                              Win % {renderSortIcon('winRate')}
                            </button>
                          </th>
                          <th className="num">Games</th>
                          <th className="num">
                            <button
                              type="button"
                              className="th-sort-btn num"
                              onClick={() => handleSortClick('pointDiff')}
                            >
                              Points (+/-) {renderSortIcon('pointDiff')}
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedPlayers.map((p) => (
                          <tr key={p.name}>
                            <td>
                              <span
                                className={`rank-badge ${p.rank <= 3 ? `rank-${p.rank}` : ''}`}
                              >
                                #{p.rank}
                              </span>
                            </td>
                            <td className="player-cell">{p.name}</td>
                            <td className="date-cell">{formatShortDate(p.lastPlayedAt)}</td>
                            <td className="num">{p.matchesPlayed}</td>
                            <td className="num win-cell">{p.wins}</td>
                            <td className="num loss-cell">{p.losses}</td>
                            <td className="num">{p.winRate}%</td>
                            <td className="num">
                              {p.gamesWon}–{p.gamesLost}
                            </td>
                            <td className="num">
                              <span>
                                {p.pointsScored}–{p.pointsConceded}
                              </span>{' '}
                              <span
                                className={`diff-pill ${
                                  p.pointDiff > 0
                                    ? 'pos'
                                    : p.pointDiff < 0
                                      ? 'neg'
                                      : ''
                                }`}
                              >
                                {p.pointDiff > 0 ? `+${p.pointDiff}` : p.pointDiff}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* ==================== MATCH LOG ==================== */}
        {subTab === 'log' && (
          <>
            {filteredLog.length === 0 ? (
              <div className="card empty-state">
                <Trophy size={34} style={{ opacity: 0.45, marginBottom: 10 }} />
                <p style={{ margin: '0 0 6px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  No {modeFilter === 'all' ? '' : `${modeFilter} `}match records yet
                </p>
                <p style={{ margin: 0, fontSize: '0.85rem' }}>
                  Finish a match on the Scoreboard or tap &ldquo;Save Current&rdquo; to log a result.
                </p>
              </div>
            ) : (
              <div className="history-list">
                {filteredLog.map((rec) => {
                  const t1Label = rec.team1Players.join(' / ');
                  const t2Label = rec.team2Players.join(' / ');
                  return (
                    <article key={rec.id} className="history-item">
                      <div style={{ minWidth: 0 }}>
                        <div className="history-meta">
                          <span>{new Date(rec.playedAt).toLocaleString()}</span>
                          <span>·</span>
                          <span style={{ textTransform: 'capitalize' }}>{rec.mode}</span>
                          <span>·</span>
                          <span>
                            Best of {rec.bestOfGames} ({rec.targetPoints} pts)
                          </span>
                          {rec.durationSeconds > 0 && (
                            <>
                              <span>·</span>
                              <span>{formatClock(rec.durationSeconds)}</span>
                            </>
                          )}
                        </div>

                        <div className="history-matchup">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span
                              className="team-color-dot"
                              style={{ backgroundColor: rec.team1Color }}
                            />
                            <span
                              style={{
                                textDecoration: rec.winner === 'team1' ? 'underline' : 'none',
                              }}
                            >
                              {t1Label}
                            </span>
                          </span>

                          <span style={{ color: 'var(--text-secondary)', fontWeight: 800 }}>
                            {rec.team1GamesWon} – {rec.team2GamesWon}
                          </span>

                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span
                              className="team-color-dot"
                              style={{ backgroundColor: rec.team2Color }}
                            />
                            <span
                              style={{
                                textDecoration: rec.winner === 'team2' ? 'underline' : 'none',
                              }}
                            >
                              {t2Label}
                            </span>
                          </span>
                        </div>

                        <div className="history-scores">
                          {rec.games.map((g) => (
                            <span key={g.gameNumber} className="completed-game-chip">
                              G{g.gameNumber}: {g.team1}–{g.team2}
                            </span>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onDeleteRecord(rec.id)}
                        title="Delete record"
                        aria-label="Delete match record"
                      >
                        <Trash2 size={16} />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
