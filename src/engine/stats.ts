import type { MatchMode, MatchRecord } from './types';

export type ReportModeFilter = 'all' | MatchMode;
export type PlayerSortKey =
  | 'wins'
  | 'losses'
  | 'winRate'
  | 'pointDiff'
  | 'matchesPlayed'
  | 'lastPlayedAt'
  | 'name';
export type SortDirection = 'asc' | 'desc';

export interface MatchDateOption {
  dateKey: string;
  label: string;
  count: number;
}

export interface PlayerStats {
  /** Official win-based rank (1 = most wins, tie-broken by win rate & point diff) */
  rank: number;
  name: string;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  gamesWon: number;
  gamesLost: number;
  pointsScored: number;
  pointsConceded: number;
  pointDiff: number;
  /** ISO timestamp of the player's most recent match within the active filter */
  lastPlayedAt: string | null;
}

interface MutablePlayerAccumulator {
  name: string;
  matchesPlayed: number;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
  pointsScored: number;
  pointsConceded: number;
  lastPlayedAt: string | null;
}

/**
 * Returns a local calendar date key (YYYY-MM-DD) for an ISO timestamp.
 */
export function getLocalDateKey(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDate(isoOrDateKey: string | null): string {
  if (!isoOrDateKey) return '—';
  const isDateKeyOnly = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDateKey);
  const date = isDateKeyOnly
    ? new Date(`${isoOrDateKey}T12:00:00`)
    : new Date(isoOrDateKey);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getAvailableMatchDates(
  history: MatchRecord[],
  modeFilter: ReportModeFilter = 'all'
): MatchDateOption[] {
  const filtered =
    modeFilter === 'all'
      ? history
      : history.filter((record) => record.mode === modeFilter);

  const counts = new Map<string, number>();
  for (const record of filtered) {
    const key = getLocalDateKey(record.playedAt);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateKey, count]) => ({
      dateKey,
      label: formatShortDate(dateKey),
      count,
    }));
}

export function filterHistoryByDate(
  history: MatchRecord[],
  dateFilter: string = 'all'
): MatchRecord[] {
  if (!dateFilter || dateFilter === 'all') return history;
  return history.filter((record) => getLocalDateKey(record.playedAt) === dateFilter);
}

function getOrCreate(
  map: Map<string, MutablePlayerAccumulator>,
  rawName: string
): MutablePlayerAccumulator {
  const clean = rawName.trim() || 'Unknown Player';
  const key = clean.toLowerCase();
  let acc = map.get(key);
  if (!acc) {
    acc = {
      name: clean,
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      gamesWon: 0,
      gamesLost: 0,
      pointsScored: 0,
      pointsConceded: 0,
      lastPlayedAt: null,
    };
    map.set(key, acc);
  }
  return acc;
}

function updateLastPlayed(acc: MutablePlayerAccumulator, playedAt: string): void {
  const nextTime = new Date(playedAt).getTime();
  if (Number.isNaN(nextTime)) return;
  const currentTime = acc.lastPlayedAt ? new Date(acc.lastPlayedAt).getTime() : -Infinity;
  if (nextTime > currentTime) {
    acc.lastPlayedAt = playedAt;
  }
}

/**
 * Aggregates per-player scores, games, and win/loss records from match history,
 * filtered by Singles, Doubles, or All matches (and optional local dateKey),
 * and computes official win rankings.
 */
export function computePlayerReport(
  history: MatchRecord[],
  modeFilter: ReportModeFilter = 'all',
  dateFilter: string = 'all'
): PlayerStats[] {
  const modeFiltered =
    modeFilter === 'all'
      ? history
      : history.filter((record) => record.mode === modeFilter);

  const filtered = filterHistoryByDate(modeFiltered, dateFilter);

  const map = new Map<string, MutablePlayerAccumulator>();

  for (const record of filtered) {
    const team1Points = record.games.reduce((sum, g) => sum + g.team1, 0);
    const team2Points = record.games.reduce((sum, g) => sum + g.team2, 0);

    // Determine effective match winner (explicit matchWinner, or fallback to sets won)
    const effectiveWinner =
      record.winner ??
      (record.team1GamesWon > record.team2GamesWon
        ? 'team1'
        : record.team2GamesWon > record.team1GamesWon
          ? 'team2'
          : null);

    // Deduplicate player names within the same team in case of identical names
    const t1Players = Array.from(
      new Set(record.team1Players.map((p) => p.trim()).filter(Boolean))
    );
    const t2Players = Array.from(
      new Set(record.team2Players.map((p) => p.trim()).filter(Boolean))
    );

    for (const name of t1Players) {
      const acc = getOrCreate(map, name);
      acc.matchesPlayed += 1;
      if (effectiveWinner === 'team1') acc.wins += 1;
      else if (effectiveWinner === 'team2') acc.losses += 1;
      acc.gamesWon += record.team1GamesWon;
      acc.gamesLost += record.team2GamesWon;
      acc.pointsScored += team1Points;
      acc.pointsConceded += team2Points;
      updateLastPlayed(acc, record.playedAt);
    }

    for (const name of t2Players) {
      const acc = getOrCreate(map, name);
      acc.matchesPlayed += 1;
      if (effectiveWinner === 'team2') acc.wins += 1;
      else if (effectiveWinner === 'team1') acc.losses += 1;
      acc.gamesWon += record.team2GamesWon;
      acc.gamesLost += record.team1GamesWon;
      acc.pointsScored += team2Points;
      acc.pointsConceded += team1Points;
      updateLastPlayed(acc, record.playedAt);
    }
  }

  const list: PlayerStats[] = Array.from(map.values()).map((acc) => {
    const decided = acc.wins + acc.losses;
    return {
      rank: 0,
      name: acc.name,
      matchesPlayed: acc.matchesPlayed,
      wins: acc.wins,
      losses: acc.losses,
      winRate: decided > 0 ? Math.round((acc.wins / decided) * 1000) / 10 : 0,
      gamesWon: acc.gamesWon,
      gamesLost: acc.gamesLost,
      pointsScored: acc.pointsScored,
      pointsConceded: acc.pointsConceded,
      pointDiff: acc.pointsScored - acc.pointsConceded,
      lastPlayedAt: acc.lastPlayedAt,
    };
  });

  // Compute official ranking: Wins desc -> Win Rate desc -> Point Diff desc -> Points Scored desc -> Name asc
  list.sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
    if (b.pointsScored !== a.pointsScored) return b.pointsScored - a.pointsScored;
    return a.name.localeCompare(b.name);
  });

  list.forEach((item, index) => {
    item.rank = index + 1;
  });

  return list;
}

export function sortPlayerReport(
  stats: PlayerStats[],
  sortBy: PlayerSortKey,
  direction: SortDirection
): PlayerStats[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...stats].sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name) * factor;
    }
    if (sortBy === 'lastPlayedAt') {
      const aTime = a.lastPlayedAt ? new Date(a.lastPlayedAt).getTime() : 0;
      const bTime = b.lastPlayedAt ? new Date(b.lastPlayedAt).getTime() : 0;
      const diff = aTime - bTime;
      if (diff !== 0) return diff * factor;
      return a.rank - b.rank;
    }
    const diff = a[sortBy] - b[sortBy];
    if (diff !== 0) return diff * factor;
    // Stable secondary tie-break by official rank
    return a.rank - b.rank;
  });
}

export function exportPlayerReportAsCsv(
  stats: PlayerStats[],
  modeFilter: ReportModeFilter
): void {
  const headers = [
    'Rank',
    'Player',
    'Last Played',
    'Matches',
    'Wins',
    'Losses',
    'Win %',
    'Games Won',
    'Games Lost',
    'Points Scored',
    'Points Conceded',
    'Point Diff',
  ];

  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = stats.map((s) =>
    [
      String(s.rank),
      escape(s.name),
      escape(formatShortDate(s.lastPlayedAt)),
      String(s.matchesPlayed),
      String(s.wins),
      String(s.losses),
      `${s.winRate}%`,
      String(s.gamesWon),
      String(s.gamesLost),
      String(s.pointsScored),
      String(s.pointsConceded),
      String(s.pointDiff),
    ].join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `badminton-player-report-${modeFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
