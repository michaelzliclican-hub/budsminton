import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CompletedGame, MatchMode, MatchRecord, TeamId } from './types';

export const ENV_SUPABASE_URL = (import.meta.env?.VITE_SUPABASE_URL ?? '').trim();
export const ENV_SUPABASE_ANON_KEY = (import.meta.env?.VITE_SUPABASE_ANON_KEY ?? '').trim();

export interface SupabaseCredentials {
  url: string;
  anonKey: string;
}

export type CloudSyncStatus = 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'error';

export type CloudSyncAction =
  | { type: 'add_player'; name: string }
  | { type: 'remove_player'; name: string }
  | { type: 'save_match'; record: MatchRecord }
  | { type: 'delete_match'; id: string }
  | { type: 'clear_matches' };

export interface CloudSyncState {
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  pendingCount: number;
  error: string | null;
}

export interface SupabaseMatchRow {
  id: string;
  played_at: string;
  mode: string;
  best_of_games: number;
  target_points: number;
  team1_players: string[];
  team2_players: string[];
  team1_color: string;
  team2_color: string;
  games: CompletedGame[];
  team1_games_won: number;
  team2_games_won: number;
  winner: TeamId | null;
  duration_seconds: number;
}

export function isValidSupabaseConfig(creds: SupabaseCredentials): boolean {
  const url = creds.url.trim();
  const key = creds.anonKey.trim();
  if (!url || !key) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Extracts the Supabase Table Editor URL from a project URL like
 * https://<project-ref>.supabase.co so users can open their tables in one click.
 */
export function getSupabaseDashboardUrl(projectUrl: string): string {
  try {
    const parsed = new URL(projectUrl.trim());
    const match = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    if (match) {
      return `https://supabase.com/dashboard/project/${match[1]}/editor`;
    }
  } catch {
    // Fallback to dashboard home
  }
  return 'https://supabase.com/dashboard';
}

export function serializeMatchForSupabase(record: MatchRecord): SupabaseMatchRow {
  return {
    id: record.id,
    played_at: record.playedAt,
    mode: record.mode,
    best_of_games: record.bestOfGames,
    target_points: record.targetPoints,
    team1_players: record.team1Players,
    team2_players: record.team2Players,
    team1_color: record.team1Color,
    team2_color: record.team2Color,
    games: record.games,
    team1_games_won: record.team1GamesWon,
    team2_games_won: record.team2GamesWon,
    winner: record.winner,
    duration_seconds: record.durationSeconds,
  };
}

export function parseSupabaseMatch(raw: unknown): MatchRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const id = String(row.id ?? '').trim();
  if (!id) return null;

  const mode: MatchMode =
    String(row.mode ?? 'singles').toLowerCase() === 'doubles' ? 'doubles' : 'singles';

  const rawGames = Array.isArray(row.games) ? row.games : [];
  const games: CompletedGame[] = rawGames
    .filter((g) => g && typeof g === 'object')
    .map((g, idx) => {
      const gObj = g as Record<string, unknown>;
      const team1 = Number(gObj.team1) || 0;
      const team2 = Number(gObj.team2) || 0;
      const winner: TeamId =
        gObj.winner === 'team2'
          ? 'team2'
          : gObj.winner === 'team1'
            ? 'team1'
            : team1 >= team2
              ? 'team1'
              : 'team2';
      return {
        gameNumber: Number(gObj.gameNumber) || idx + 1,
        team1,
        team2,
        winner,
      };
    });

  const team1Players = Array.isArray(row.team1_players)
    ? row.team1_players.map((p) => String(p).trim()).filter(Boolean)
    : [];
  const team2Players = Array.isArray(row.team2_players)
    ? row.team2_players.map((p) => String(p).trim()).filter(Boolean)
    : [];

  const winnerRaw = String(row.winner ?? '').trim().toLowerCase();
  const winner: TeamId | null =
    winnerRaw === 'team1' ? 'team1' : winnerRaw === 'team2' ? 'team2' : null;

  return {
    id,
    playedAt: String(row.played_at ?? new Date().toISOString()),
    mode,
    bestOfGames: Math.max(1, Number(row.best_of_games) || 1),
    targetPoints: Math.max(1, Number(row.target_points) || 25),
    team1Players: team1Players.length > 0 ? team1Players : ['Team 1'],
    team2Players: team2Players.length > 0 ? team2Players : ['Team 2'],
    team1Color: String(row.team1_color || '#2563EB').trim() || '#2563EB',
    team2Color: String(row.team2_color || '#DC2626').trim() || '#DC2626',
    games,
    team1GamesWon: Number(row.team1_games_won) || 0,
    team2GamesWon: Number(row.team2_games_won) || 0,
    winner,
    durationSeconds: Math.max(0, Number(row.duration_seconds) || 0),
  };
}

export function mergePlayers(
  local: string[],
  remote: string[],
  pendingQueue: CloudSyncAction[]
): string[] {
  const pendingRemoves = new Set<string>();
  const pendingAdds: string[] = [];

  for (const action of pendingQueue) {
    if (action.type === 'remove_player') {
      pendingRemoves.add(action.name.trim().toLowerCase());
    } else if (action.type === 'add_player') {
      const clean = action.name.trim();
      if (clean) {
        pendingRemoves.delete(clean.toLowerCase());
        pendingAdds.push(clean);
      }
    }
  }

  const base = remote.length > 0 ? remote : local;
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const name of [...base, ...pendingAdds]) {
    const clean = name.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (pendingRemoves.has(key) || seen.has(key)) continue;
    seen.add(key);
    merged.push(clean);
  }

  return merged;
}

export function mergeHistory(
  local: MatchRecord[],
  remote: MatchRecord[],
  pendingQueue: CloudSyncAction[]
): MatchRecord[] {
  const hasClear = pendingQueue.some((a) => a.type === 'clear_matches');
  const pendingDeletes = new Set<string>();
  const pendingSaves = new Map<string, MatchRecord>();

  for (const action of pendingQueue) {
    if (action.type === 'clear_matches') {
      pendingDeletes.clear();
      pendingSaves.clear();
    } else if (action.type === 'delete_match') {
      pendingDeletes.add(action.id);
      pendingSaves.delete(action.id);
    } else if (action.type === 'save_match') {
      pendingDeletes.delete(action.record.id);
      pendingSaves.set(action.record.id, action.record);
    }
  }

  const byId = new Map<string, MatchRecord>();

  if (!hasClear) {
    for (const rec of remote) {
      if (!pendingDeletes.has(rec.id)) {
        byId.set(rec.id, rec);
      }
    }
    if (remote.length === 0) {
      for (const rec of local) {
        if (!pendingDeletes.has(rec.id)) {
          byId.set(rec.id, rec);
        }
      }
    }
  }

  for (const [id, rec] of pendingSaves) {
    byId.set(id, rec);
  }

  return Array.from(byId.values())
    .sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime())
    .slice(0, 200);
}

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

function getSupabaseClient(creds: SupabaseCredentials): SupabaseClient {
  const url = creds.url.trim();
  const key = creds.anonKey.trim();
  const cacheKey = `${url}::${key}`;
  if (cachedClient && cachedClientKey === cacheKey) {
    return cachedClient;
  }
  cachedClientKey = cacheKey;
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedClient;
}

export async function fetchSupabaseData(creds: SupabaseCredentials): Promise<{
  players: string[];
  matches: MatchRecord[];
  syncedAt: string;
}> {
  const client = getSupabaseClient(creds);
  const [playersRes, matchesRes] = await Promise.all([
    client.from('players').select('name').order('created_at', { ascending: true }),
    client.from('matches').select('*').order('played_at', { ascending: false }).limit(200),
  ]);

  if (playersRes.error) {
    throw new Error(`Players fetch failed: ${playersRes.error.message}`);
  }
  if (matchesRes.error) {
    throw new Error(`Matches fetch failed: ${matchesRes.error.message}`);
  }

  const players = (playersRes.data ?? [])
    .map((row) => String((row as { name?: unknown }).name ?? '').trim())
    .filter(Boolean);

  const matches = (matchesRes.data ?? [])
    .map((row) => parseSupabaseMatch(row))
    .filter((rec): rec is MatchRecord => rec !== null);

  return {
    players,
    matches,
    syncedAt: new Date().toISOString(),
  };
}

export async function applySupabaseAction(
  creds: SupabaseCredentials,
  action: CloudSyncAction
): Promise<void> {
  const client = getSupabaseClient(creds);

  switch (action.type) {
    case 'add_player': {
      const clean = action.name.trim();
      if (!clean) return;
      const { error } = await client
        .from('players')
        .upsert({ name: clean }, { onConflict: 'name_lower', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      return;
    }
    case 'remove_player': {
      const lower = action.name.trim().toLowerCase();
      if (!lower) return;
      const { error } = await client.from('players').delete().eq('name_lower', lower);
      if (error) throw new Error(error.message);
      return;
    }
    case 'save_match': {
      const { error } = await client
        .from('matches')
        .upsert(serializeMatchForSupabase(action.record), { onConflict: 'id' });
      if (error) throw new Error(error.message);
      return;
    }
    case 'delete_match': {
      const { error } = await client.from('matches').delete().eq('id', action.id);
      if (error) throw new Error(error.message);
      return;
    }
    case 'clear_matches': {
      const { error } = await client.from('matches').delete().neq('id', '');
      if (error) throw new Error(error.message);
      return;
    }
  }
}

export async function pushAllToSupabase(
  creds: SupabaseCredentials,
  players: string[],
  history: MatchRecord[]
): Promise<{
  players: string[];
  matches: MatchRecord[];
  syncedAt: string;
}> {
  const client = getSupabaseClient(creds);

  const uniquePlayers = Array.from(
    new Map(
      players
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => [name.toLowerCase(), { name }])
    ).values()
  );

  if (uniquePlayers.length > 0) {
    const { error } = await client
      .from('players')
      .upsert(uniquePlayers, { onConflict: 'name_lower', ignoreDuplicates: true });
    if (error) throw new Error(`Players upload failed: ${error.message}`);
  }

  if (history.length > 0) {
    const rows = history.map(serializeMatchForSupabase);
    const { error } = await client.from('matches').upsert(rows, { onConflict: 'id' });
    if (error) throw new Error(`Matches upload failed: ${error.message}`);
  }

  return fetchSupabaseData(creds);
}
