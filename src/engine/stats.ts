import type { MatchMode, MatchRecord } from './types';

export type ReportModeFilter = 'all' | MatchMode;
export type PlayerSortKey =
  | 'wins'
  | 'losses'
  | 'winRate'
  | 'pointDiff'
  | 'matchesPlayed'
  | 'name';
export type SortDirection = 'asc' | 'desc';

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
    };
    map.set(key, acc);
  }
  return acc;
}

/**
 * Aggregates per-player scores, games, and win/loss records from match history,
 * filtered by Singles, Doubles, or All matches, and computes official win rankings.
 */
export function computePlayerReport(
  history: MatchRecord[],
  modeFilter: ReportModeFilter = 'all'
): PlayerStats[] {
  const filtered =
    modeFilter === 'all'
      ? history
      : history.filter((record) => record.mode === modeFilter);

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
