import { describe, expect, it } from 'vitest';
import {
  getSupabaseDashboardUrl,
  isValidSupabaseConfig,
  mergeHistory,
  mergePlayers,
  parseSupabaseMatch,
  serializeMatchForSupabase,
} from './supabaseSync';
import type { MatchRecord } from './types';

function makeRecord(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    id: 'match-1',
    playedAt: '2026-11-26T16:30:00.000Z',
    mode: 'doubles',
    bestOfGames: 1,
    targetPoints: 25,
    team1Players: ['Alex', 'Jordan'],
    team2Players: ['Sam', 'Taylor'],
    team1Color: '#2563EB',
    team2Color: '#DC2626',
    games: [{ gameNumber: 1, team1: 25, team2: 19, winner: 'team1' }],
    team1GamesWon: 1,
    team2GamesWon: 0,
    winner: 'team1',
    durationSeconds: 720,
    ...overrides,
  };
}

describe('Supabase Sync helpers', () => {
  it('validates Supabase URL and anon key cleanly', () => {
    expect(
      isValidSupabaseConfig({
        url: 'https://abcdefghijklmno.supabase.co',
        anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test',
      })
    ).toBe(true);
    expect(
      isValidSupabaseConfig({
        url: 'http://insecure.supabase.co',
        anonKey: 'abc',
      })
    ).toBe(false);
    expect(
      isValidSupabaseConfig({
        url: 'https://abcdefghijklmno.supabase.co',
        anonKey: '',
      })
    ).toBe(false);
  });

  it('derives the Supabase Table Editor browser URL from the project URL', () => {
    expect(getSupabaseDashboardUrl('https://xyz123abc.supabase.co')).toBe(
      'https://supabase.com/dashboard/project/xyz123abc/editor'
    );
    expect(getSupabaseDashboardUrl('')).toBe('https://supabase.com/dashboard');
  });

  it('round-trips a MatchRecord through serializeMatchForSupabase and parseSupabaseMatch', () => {
    const original = makeRecord();
    const row = serializeMatchForSupabase(original);

    expect(row.id).toBe('match-1');
    expect(row.team1_players).toEqual(['Alex', 'Jordan']);
    expect(row.team2_players).toEqual(['Sam', 'Taylor']);
    expect(row.target_points).toBe(25);
    expect(row.winner).toBe('team1');

    const parsed = parseSupabaseMatch(row);
    expect(parsed).toEqual(original);
  });

  it('merges remote players with pending local additions and removals', () => {
    const merged = mergePlayers(
      ['Alex', 'LocalOnly'],
      ['Alex', 'Jordan', 'Sam'],
      [
        { type: 'remove_player', name: 'sam' },
        { type: 'add_player', name: 'Taylor' },
        { type: 'add_player', name: 'alex' },
      ]
    );

    expect(merged).toEqual(['Alex', 'Jordan', 'Taylor']);
  });

  it('uses remote players as source of truth even when database table is empty', () => {
    expect(mergePlayers(['Alex', 'Jordan'], [], [])).toEqual([]);
    expect(
      mergePlayers(['Alex', 'Jordan'], [], [{ type: 'add_player', name: 'Michael' }])
    ).toEqual(['Michael']);
  });

  it('merges remote history with pending saves/deletes and sorts newest-first', () => {
    const older = makeRecord({ id: 'm1', playedAt: '2026-11-25T10:00:00.000Z' });
    const newer = makeRecord({ id: 'm2', playedAt: '2026-11-26T12:00:00.000Z' });
    const pendingNew = makeRecord({ id: 'm3', playedAt: '2026-11-26T14:00:00.000Z' });

    const merged = mergeHistory(
      [pendingNew],
      [older, newer],
      [
        { type: 'delete_match', id: 'm1' },
        { type: 'save_match', record: pendingNew },
      ]
    );

    expect(merged.map((m) => m.id)).toEqual(['m3', 'm2']);
  });
});
