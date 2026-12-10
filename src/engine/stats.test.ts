import { describe, expect, it } from 'vitest';
import {
  computePlayerReport,
  filterHistoryByDate,
  getAvailableMatchDates,
  getLocalDateKey,
  sortPlayerReport,
} from './stats';
import type { MatchRecord } from './types';

const SAMPLE_HISTORY: MatchRecord[] = [
  {
    id: 'm1',
    playedAt: '2026-11-26T10:00:00.000Z',
    mode: 'singles',
    bestOfGames: 3,
    targetPoints: 21,
    team1Players: ['Alex'],
    team2Players: ['Jordan'],
    team1Color: '#2563EB',
    team2Color: '#DC2626',
    games: [
      { gameNumber: 1, team1: 21, team2: 15, winner: 'team1' },
      { gameNumber: 2, team1: 21, team2: 18, winner: 'team1' },
    ],
    team1GamesWon: 2,
    team2GamesWon: 0,
    winner: 'team1',
    durationSeconds: 900,
  },
  {
    id: 'm2',
    playedAt: '2026-11-26T11:00:00.000Z',
    mode: 'singles',
    bestOfGames: 3,
    targetPoints: 21,
    team1Players: ['Sam'],
    team2Players: ['Alex'],
    team1Color: '#2563EB',
    team2Color: '#DC2626',
    games: [
      { gameNumber: 1, team1: 19, team2: 21, winner: 'team2' },
      { gameNumber: 2, team1: 21, team2: 16, winner: 'team1' },
      { gameNumber: 3, team1: 14, team2: 21, winner: 'team2' },
    ],
    team1GamesWon: 1,
    team2GamesWon: 2,
    winner: 'team2',
    durationSeconds: 1200,
  },
  {
    id: 'm3',
    playedAt: '2026-12-10T12:00:00.000Z',
    mode: 'doubles',
    bestOfGames: 3,
    targetPoints: 21,
    team1Players: ['Jordan', 'Sam'],
    team2Players: ['Alex', 'Taylor'],
    team1Color: '#2563EB',
    team2Color: '#DC2626',
    games: [
      { gameNumber: 1, team1: 21, team2: 17, winner: 'team1' },
      { gameNumber: 2, team1: 21, team2: 19, winner: 'team1' },
    ],
    team1GamesWon: 2,
    team2GamesWon: 0,
    winner: 'team1',
    durationSeconds: 850,
  },
];

describe('Player Score Report & Win Rankings', () => {
  it('computes Singles-only rankings accurately', () => {
    const report = computePlayerReport(SAMPLE_HISTORY, 'singles');
    expect(report).toHaveLength(3);

    // Alex: 2 wins, 0 losses, 100 pts scored (42 + 58), 87 conceded (33 + 54), diff +13
    expect(report[0]).toMatchObject({
      rank: 1,
      name: 'Alex',
      wins: 2,
      losses: 0,
      winRate: 100,
      pointsScored: 100,
      pointsConceded: 87,
      pointDiff: 13,
      lastPlayedAt: '2026-11-26T11:00:00.000Z',
    });

    // Sam & Jordan both have 0 wins, 1 loss; Sam has better point diff (-4 vs -9)
    expect(report[1].name).toBe('Sam');
    expect(report[1].rank).toBe(2);
    expect(report[2].name).toBe('Jordan');
    expect(report[2].rank).toBe(3);
  });

  it('computes Doubles-only rankings accurately', () => {
    const report = computePlayerReport(SAMPLE_HISTORY, 'doubles');
    expect(report).toHaveLength(4);
    expect(report.slice(0, 2).map((p) => p.name)).toEqual(['Jordan', 'Sam']);
    expect(report[0].wins).toBe(1);
    expect(report[0].losses).toBe(0);
    expect(report[2].losses).toBe(1);
  });

  it('sorts players by wins, losses, and lastPlayedAt while keeping official win rank', () => {
    const report = computePlayerReport(SAMPLE_HISTORY, 'all');
    // All matches: Alex 2W-1L (rank 1), Jordan 1W-1L, Sam 1W-1L, Taylor 0W-1L
    expect(report[0].name).toBe('Alex');
    expect(report[0].rank).toBe(1);

    // Sort by losses descending -> players with 1 loss first, preserving Alex's rank 1
    const byLossesDesc = sortPlayerReport(report, 'losses', 'desc');
    expect(byLossesDesc[0].losses).toBe(1);

    // Sort by wins ascending -> Taylor (0 wins) first
    const byWinsAsc = sortPlayerReport(report, 'wins', 'asc');
    expect(byWinsAsc[0].name).toBe('Taylor');
    expect(byWinsAsc[0].wins).toBe(0);
    expect(byWinsAsc[byWinsAsc.length - 1].name).toBe('Alex');

    // All 4 players played in m3 (Dec 10), so test sorting across distinct dates in singles
    const singlesReport = computePlayerReport(SAMPLE_HISTORY, 'singles');
    const byDateAsc = sortPlayerReport(singlesReport, 'lastPlayedAt', 'asc');
    expect(byDateAsc[0].name).toBe('Jordan'); // last played 10:00Z
    const byDateDesc = sortPlayerReport(singlesReport, 'lastPlayedAt', 'desc');
    expect(byDateDesc[0].name).toBe('Alex'); // last played 11:00Z (rank 1 tie-break over Sam)
  });

  it('extracts available session dates newest-first and filters player rankings by date', () => {
    const dates = getAvailableMatchDates(SAMPLE_HISTORY, 'all');
    expect(dates).toHaveLength(2);
    expect(dates[0].dateKey).toBe(getLocalDateKey('2026-12-10T12:00:00.000Z'));
    expect(dates[0].count).toBe(1);
    expect(dates[1].dateKey).toBe(getLocalDateKey('2026-11-26T10:00:00.000Z'));
    expect(dates[1].count).toBe(2);

    const latestDateKey = dates[0].dateKey;
    expect(filterHistoryByDate(SAMPLE_HISTORY, latestDateKey)).toHaveLength(1);

    // Most recent session top players are Jordan & Sam (winners of m3), not Alex
    const latestReport = computePlayerReport(SAMPLE_HISTORY, 'all', latestDateKey);
    expect(latestReport.slice(0, 2).map((p) => p.name)).toEqual(['Jordan', 'Sam']);
    expect(latestReport[0].wins).toBe(1);
    expect(latestReport[2].name).toBe('Alex');
    expect(latestReport[2].wins).toBe(0);
  });
});
