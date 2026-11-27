import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_MATCH_CONFIG,
  DEFAULT_SPEECH,
  DEFAULT_TEAM_COLORS,
  createInitialMatchState,
} from '../engine/scoring';
import {
  ENV_SUPABASE_ANON_KEY,
  ENV_SUPABASE_URL,
  applySupabaseAction,
  fetchSupabaseData,
  isValidSupabaseConfig,
  mergeHistory,
  mergePlayers,
  pushAllToSupabase,
  type CloudSyncAction,
  type CloudSyncState,
  type SupabaseCredentials,
} from '../engine/supabaseSync';
import type {
  AppearanceSettings,
  MatchRecord,
  MatchState,
  SpeechSettings,
} from '../engine/types';

const STORAGE_KEYS = {
  match: 'bsb_match_v1',
  appearance: 'bsb_appearance_v1',
  speech: 'bsb_speech_v1',
  roster: 'bsb_roster_v1',
  history: 'bsb_history_v1',
  defaultsMigratedV2: 'bsb_defaults_v2_migrated',
  supabaseCreds: 'bsb_supabase_creds_v1',
  syncQueue: 'bsb_supabase_queue_v1',
};

const DEFAULT_ROSTER = ['Alex', 'Jordan', 'Sam', 'Taylor', 'Chris', 'Morgan'];

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function useScoreboardStore() {
  const [match, setMatch] = useState<MatchState>(() => {
    const saved = loadJson<MatchState | null>(STORAGE_KEYS.match, null);
    if (saved && saved.teams?.team1 && saved.teams?.team2 && saved.config) {
      let config = { ...DEFAULT_MATCH_CONFIG, ...saved.config };
      const alreadyMigrated = loadJson<boolean>(STORAGE_KEYS.defaultsMigratedV2, false);
      if (!alreadyMigrated) {
        const isUntouchedOldDefault =
          saved.teams.team1.points === 0 &&
          saved.teams.team2.points === 0 &&
          saved.completedGames.length === 0 &&
          saved.config.targetPoints === 21 &&
          saved.config.bestOfGames === 3 &&
          saved.config.maxPointsCap === 30;
        if (isUntouchedOldDefault) {
          config = {
            ...config,
            targetPoints: DEFAULT_MATCH_CONFIG.targetPoints,
            bestOfGames: DEFAULT_MATCH_CONFIG.bestOfGames,
            maxPointsCap: DEFAULT_MATCH_CONFIG.maxPointsCap,
          };
        }
        saveJson(STORAGE_KEYS.defaultsMigratedV2, true);
      }
      return {
        ...createInitialMatchState(DEFAULT_MATCH_CONFIG),
        ...saved,
        config,
      };
    }
    saveJson(STORAGE_KEYS.defaultsMigratedV2, true);
    return createInitialMatchState(DEFAULT_MATCH_CONFIG);
  });

  const [appearance, setAppearance] = useState<AppearanceSettings>(() => {
    const saved = loadJson<Partial<AppearanceSettings>>(STORAGE_KEYS.appearance, {});
    return {
      ...DEFAULT_APPEARANCE,
      ...saved,
      teamColors: {
        ...DEFAULT_TEAM_COLORS,
        ...saved.teamColors,
      },
    };
  });

  const [speech, setSpeech] = useState<SpeechSettings>(() => ({
    ...DEFAULT_SPEECH,
    ...loadJson<Partial<SpeechSettings>>(STORAGE_KEYS.speech, {}),
  }));

  const [roster, setRoster] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.roster, DEFAULT_ROSTER)
  );

  const [history, setHistory] = useState<MatchRecord[]>(() =>
    loadJson<MatchRecord[]>(STORAGE_KEYS.history, [])
  );

  const [customSupabase, setCustomSupabaseState] = useState<SupabaseCredentials>(() =>
    loadJson<SupabaseCredentials>(STORAGE_KEYS.supabaseCreds, { url: '', anonKey: '' })
  );

  const effectiveSupabase = useMemo<SupabaseCredentials>(
    () => ({
      url: (customSupabase.url.trim() || ENV_SUPABASE_URL).trim(),
      anonKey: (customSupabase.anonKey.trim() || ENV_SUPABASE_ANON_KEY).trim(),
    }),
    [customSupabase.url, customSupabase.anonKey]
  );

  const hasEnvSupabase = Boolean(ENV_SUPABASE_URL && ENV_SUPABASE_ANON_KEY);
  const cloudConfigured = isValidSupabaseConfig(effectiveSupabase);

  const [syncQueue, setSyncQueue] = useState<CloudSyncAction[]>(() =>
    loadJson<CloudSyncAction[]>(STORAGE_KEYS.syncQueue, [])
  );

  const [syncState, setSyncState] = useState<CloudSyncState>(() => ({
    status: cloudConfigured ? 'idle' : 'unconfigured',
    lastSyncedAt: null,
    pendingCount: loadJson<CloudSyncAction[]>(STORAGE_KEYS.syncQueue, []).length,
    error: null,
  }));

  const credsRef = useRef(effectiveSupabase);
  const queueRef = useRef(syncQueue);
  const rosterRef = useRef(roster);
  const historyRef = useRef(history);
  const syncingRef = useRef(false);

  useEffect(() => {
    credsRef.current = effectiveSupabase;
  }, [effectiveSupabase]);
  useEffect(() => {
    queueRef.current = syncQueue;
    saveJson(STORAGE_KEYS.syncQueue, syncQueue);
    setSyncState((prev) => ({ ...prev, pendingCount: syncQueue.length }));
  }, [syncQueue]);
  useEffect(() => {
    rosterRef.current = roster;
  }, [roster]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => saveJson(STORAGE_KEYS.match, match), [match]);
  useEffect(() => saveJson(STORAGE_KEYS.appearance, appearance), [appearance]);
  useEffect(() => saveJson(STORAGE_KEYS.speech, speech), [speech]);
  useEffect(() => saveJson(STORAGE_KEYS.roster, roster), [roster]);
  useEffect(() => saveJson(STORAGE_KEYS.history, history), [history]);
  useEffect(() => saveJson(STORAGE_KEYS.supabaseCreds, customSupabase), [customSupabase]);

  const applyRemoteSnapshot = useCallback(
    (
      remote: { players: string[]; matches: MatchRecord[]; syncedAt: string },
      remainingQueue: CloudSyncAction[]
    ) => {
      setRoster((prev) => mergePlayers(prev, remote.players, remainingQueue));
      setHistory((prev) => mergeHistory(prev, remote.matches, remainingQueue));
      setSyncState({
        status: 'synced',
        lastSyncedAt: remote.syncedAt,
        pendingCount: remainingQueue.length,
        error: null,
      });
    },
    []
  );

  const syncWithCloud = useCallback(
    async (explicitCreds?: SupabaseCredentials) => {
      const targetCreds = explicitCreds ?? credsRef.current;
      if (!isValidSupabaseConfig(targetCreds)) {
        setSyncState({
          status: 'unconfigured',
          lastSyncedAt: null,
          pendingCount: queueRef.current.length,
          error: null,
        });
        return;
      }
      if (syncingRef.current) return;
      syncingRef.current = true;
      setSyncState((prev) => ({ ...prev, status: 'syncing', error: null }));

      try {
        let remaining = [...queueRef.current];
        while (remaining.length > 0) {
          await applySupabaseAction(targetCreds, remaining[0]);
          remaining = remaining.slice(1);
          queueRef.current = remaining;
          setSyncQueue(remaining);
        }

        const remote = await fetchSupabaseData(targetCreds);
        applyRemoteSnapshot(remote, remaining);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to reach Supabase.';
        setSyncState((prev) => ({
          ...prev,
          status: 'error',
          pendingCount: queueRef.current.length,
          error: message,
        }));
      } finally {
        syncingRef.current = false;
      }
    },
    [applyRemoteSnapshot]
  );

  const pushAllToCloud = useCallback(async () => {
    const targetCreds = credsRef.current;
    if (!isValidSupabaseConfig(targetCreds)) {
      setSyncState((prev) => ({
        ...prev,
        status: 'unconfigured',
        error: 'Add a valid Supabase Project URL and Publishable/Anon Key first.',
      }));
      return;
    }
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncState((prev) => ({ ...prev, status: 'syncing', error: null }));

    try {
      const remote = await pushAllToSupabase(
        targetCreds,
        rosterRef.current,
        historyRef.current
      );
      queueRef.current = [];
      setSyncQueue([]);
      applyRemoteSnapshot(remote, []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to push data to Supabase.';
      setSyncState((prev) => ({
        ...prev,
        status: 'error',
        pendingCount: queueRef.current.length,
        error: message,
      }));
    } finally {
      syncingRef.current = false;
    }
  }, [applyRemoteSnapshot]);

  const enqueueSyncAction = useCallback(
    (action: CloudSyncAction) => {
      if (!isValidSupabaseConfig(credsRef.current)) return;
      const nextQueue = [...queueRef.current, action];
      queueRef.current = nextQueue;
      setSyncQueue(nextQueue);
      void syncWithCloud();
    },
    [syncWithCloud]
  );

  const saveSupabaseConfig = useCallback(
    (next: SupabaseCredentials) => {
      const cleaned: SupabaseCredentials = {
        url: next.url.trim(),
        anonKey: next.anonKey.trim(),
      };
      setCustomSupabaseState(cleaned);
      const nextEffective: SupabaseCredentials = {
        url: (cleaned.url || ENV_SUPABASE_URL).trim(),
        anonKey: (cleaned.anonKey || ENV_SUPABASE_ANON_KEY).trim(),
      };
      credsRef.current = nextEffective;
      if (isValidSupabaseConfig(nextEffective)) {
        void syncWithCloud(nextEffective);
      } else {
        setSyncState({
          status: 'unconfigured',
          lastSyncedAt: null,
          pendingCount: queueRef.current.length,
          error:
            cleaned.url || cleaned.anonKey
              ? 'Enter both an https:// Project URL and a Publishable/Anon Key.'
              : null,
        });
      }
    },
    [syncWithCloud]
  );

  // Pull latest database records on startup & auto-retry queued writes when back online
  useEffect(() => {
    if (isValidSupabaseConfig(effectiveSupabase)) {
      void syncWithCloud(effectiveSupabase);
    }
  }, [effectiveSupabase, syncWithCloud]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      if (isValidSupabaseConfig(credsRef.current)) {
        void syncWithCloud();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncWithCloud]);

  const addRosterPlayer = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const exists = rosterRef.current.some((p) => p.toLowerCase() === clean.toLowerCase());
      if (exists) return;
      setRoster((prev) =>
        prev.some((p) => p.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
      );
      enqueueSyncAction({ type: 'add_player', name: clean });
    },
    [enqueueSyncAction]
  );

  const removeRosterPlayer = useCallback(
    (name: string) => {
      setRoster((prev) => prev.filter((p) => p !== name));
      enqueueSyncAction({ type: 'remove_player', name });
    },
    [enqueueSyncAction]
  );

  const saveMatchRecord = useCallback(
    (state: MatchState, durationSeconds: number) => {
      const games = [...state.completedGames];
      if (
        !state.isMatchOver &&
        !state.pendingNextGame &&
        (state.teams.team1.points > 0 || state.teams.team2.points > 0)
      ) {
        games.push({
          gameNumber: games.length + 1,
          team1: state.teams.team1.points,
          team2: state.teams.team2.points,
          winner:
            state.teams.team1.points >= state.teams.team2.points ? 'team1' : 'team2',
        });
      }
      if (games.length === 0) return;

      const record: MatchRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        playedAt: new Date().toISOString(),
        mode: state.config.mode,
        bestOfGames: state.config.bestOfGames,
        targetPoints: state.config.targetPoints,
        team1Players:
          state.config.mode === 'singles'
            ? [state.teams.team1.players[0]]
            : [...state.teams.team1.players],
        team2Players:
          state.config.mode === 'singles'
            ? [state.teams.team2.players[0]]
            : [...state.teams.team2.players],
        team1Color: appearance.teamColors.team1,
        team2Color: appearance.teamColors.team2,
        games,
        team1GamesWon: state.teams.team1.gamesWon,
        team2GamesWon: state.teams.team2.gamesWon,
        winner: state.matchWinner,
        durationSeconds,
      };

      setHistory((prev) => [record, ...prev].slice(0, 200));
      enqueueSyncAction({ type: 'save_match', record });
    },
    [appearance.teamColors.team1, appearance.teamColors.team2, enqueueSyncAction]
  );

  const deleteHistoryRecord = useCallback(
    (id: string) => {
      setHistory((prev) => prev.filter((item) => item.id !== id));
      enqueueSyncAction({ type: 'delete_match', id });
    },
    [enqueueSyncAction]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    enqueueSyncAction({ type: 'clear_matches' });
  }, [enqueueSyncAction]);

  return {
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
    supabaseCreds: effectiveSupabase,
    customSupabase,
    hasEnvSupabase,
    cloudConfigured,
    syncState,
    saveSupabaseConfig,
    syncWithCloud,
    pushAllToCloud,
  };
}

export function exportHistoryAsJson(history: MatchRecord[]): void {
  const blob = new Blob([JSON.stringify(history, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, `badminton-history-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportHistoryAsCsv(history: MatchRecord[]): void {
  const headers = [
    'Date',
    'Mode',
    'Team 1',
    'Team 2',
    'Sets',
    'Game Scores',
    'Winner',
    'Duration (sec)',
  ];
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = history.map((r) => {
    const t1 = r.team1Players.join(' / ');
    const t2 = r.team2Players.join(' / ');
    const gamesStr = r.games.map((g) => `${g.team1}-${g.team2}`).join('; ');
    const winnerName = r.winner === 'team1' ? t1 : r.winner === 'team2' ? t2 : 'In Progress';
    return [
      escape(new Date(r.playedAt).toLocaleString()),
      escape(r.mode),
      escape(t1),
      escape(t2),
      escape(`${r.team1GamesWon}-${r.team2GamesWon}`),
      escape(gamesStr),
      escape(winnerName),
      String(r.durationSeconds),
    ].join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `badminton-history-${new Date().toISOString().slice(0, 10)}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
