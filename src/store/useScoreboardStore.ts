import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_MATCH_CONFIG,
  DEFAULT_SPEECH,
  DEFAULT_TEAM_COLORS,
  createInitialMatchState,
} from '../engine/scoring';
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

  useEffect(() => saveJson(STORAGE_KEYS.match, match), [match]);
  useEffect(() => saveJson(STORAGE_KEYS.appearance, appearance), [appearance]);
  useEffect(() => saveJson(STORAGE_KEYS.speech, speech), [speech]);
  useEffect(() => saveJson(STORAGE_KEYS.roster, roster), [roster]);
  useEffect(() => saveJson(STORAGE_KEYS.history, history), [history]);

  const addRosterPlayer = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setRoster((prev) =>
      prev.some((p) => p.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    );
  }, []);

  const removeRosterPlayer = useCallback((name: string) => {
    setRoster((prev) => prev.filter((p) => p !== name));
  }, []);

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
    },
    [appearance.teamColors.team1, appearance.teamColors.team2]
  );

  const deleteHistoryRecord = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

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
