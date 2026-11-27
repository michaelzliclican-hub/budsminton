import type {
  AppearanceSettings,
  CourtSide,
  MatchConfig,
  MatchSnapshot,
  MatchState,
  PointStatus,
  SpeechSettings,
  TeamId,
  TeamState,
} from './types';

export const MAX_UNDO_HISTORY = 200;

export const DEFAULT_TEAM_COLORS: Record<TeamId, string> = {
  team1: '#2563EB', // Athletic Blue
  team2: '#DC2626', // Athletic Red
};

export const TEAM_COLOR_SWATCHES = [
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Amber', hex: '#D97706' },
  { name: 'Cyan', hex: '#0891B2' },
  { name: 'Orange', hex: '#EA580C' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Rose', hex: '#E11D48' },
  { name: 'Slate', hex: '#475569' },
  { name: 'Gold', hex: '#CA8A04' },
];

export const GAME_POINT_COLOR_SWATCHES = [
  { name: 'Amber Gold', hex: '#FACC15' },
  { name: 'Electric Lime', hex: '#A3E635' },
  { name: 'Coral Flash', hex: '#FB7185' },
  { name: 'Pure White', hex: '#FFFFFF' },
];

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  mode: 'singles',
  targetPoints: 25,
  winByTwo: true,
  maxPointsCap: 0,
  bestOfGames: 1,
  doublesCourtTracking: true,
  autoCourtChangePrompt: true,
};

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: 'dark',
  teamColors: { ...DEFAULT_TEAM_COLORS },
  gamePointHighlight: true,
  gamePointColor: '#FACC15',
  scoreFont: 'barlow',
  scoreWeight: 800,
  showTimerTab: true,
  showHistoryTab: true,
  soundEffects: true,
  keepScreenAwake: true,
};

export const DEFAULT_SPEECH: SpeechSettings = {
  enabled: false,
  order: 'server-receiver',
  lang: 'en-US',
  voiceURI: '',
  rate: 1.0,
  badmintonTerms: true,
};

export function otherTeam(teamId: TeamId): TeamId {
  return teamId === 'team1' ? 'team2' : 'team1';
}

export function gamesNeededToWin(bestOfGames: number): number {
  const normalized = Math.max(1, Math.round(bestOfGames));
  return Math.floor(normalized / 2) + 1;
}

export function cloneTeams(teams: Record<TeamId, TeamState>): Record<TeamId, TeamState> {
  return {
    team1: {
      ...teams.team1,
      players: [teams.team1.players[0], teams.team1.players[1]],
    },
    team2: {
      ...teams.team2,
      players: [teams.team2.players[0], teams.team2.players[1]],
    },
  };
}

export function createSnapshot(state: MatchSnapshot): MatchSnapshot {
  return {
    teams: cloneTeams(state.teams),
    leftTeamId: state.leftTeamId,
    rightTeamId: state.rightTeamId,
    serverTeam: state.serverTeam,
    completedGames: state.completedGames.map((g) => ({ ...g })),
    pendingNextGame: state.pendingNextGame,
    gameWinner: state.gameWinner,
    isMatchOver: state.isMatchOver,
    matchWinner: state.matchWinner,
    intervalPromptShown: state.intervalPromptShown,
    lastScorer: state.lastScorer,
  };
}

export function createInitialMatchState(
  config: MatchConfig = DEFAULT_MATCH_CONFIG,
  existingPlayers?: { team1: [string, string]; team2: [string, string] }
): MatchState {
  return {
    config: { ...config },
    teams: {
      team1: {
        id: 'team1',
        players: existingPlayers ? [...existingPlayers.team1] : ['Player 1', 'Player 2'],
        points: 0,
        gamesWon: 0,
        rightCourtPlayerIndex: 0,
      },
      team2: {
        id: 'team2',
        players: existingPlayers ? [...existingPlayers.team2] : ['Player 3', 'Player 4'],
        points: 0,
        gamesWon: 0,
        rightCourtPlayerIndex: 0,
      },
    },
    leftTeamId: 'team1',
    rightTeamId: 'team2',
    serverTeam: 'team1',
    completedGames: [],
    pendingNextGame: false,
    gameWinner: null,
    isMatchOver: false,
    matchWinner: null,
    intervalPromptShown: false,
    lastScorer: null,
    startedAt: null,
    undoStack: [],
  };
}

export function getTeamAtSide(state: MatchState, side: CourtSide): TeamState {
  const teamId = side === 'left' ? state.leftTeamId : state.rightTeamId;
  return state.teams[teamId];
}

export function getTeamDisplayName(team: TeamState, mode: MatchConfig['mode']): string {
  if (mode === 'singles') return team.players[0].trim() || (team.id === 'team1' ? 'Team 1' : 'Team 2');
  const p1 = team.players[0].trim() || 'Player A';
  const p2 = team.players[1].trim() || 'Player B';
  return `${p1} / ${p2}`;
}

/**
 * Returns which player (index 0 or 1) is the active server for the serving team,
 * and which service box ('right' for even score, 'left' for odd score) they serve from.
 */
export function getActiveServerInfo(state: MatchState): {
  teamId: TeamId;
  serviceCourt: 'right' | 'left';
  playerIndex: 0 | 1;
  playerName: string;
} {
  const team = state.teams[state.serverTeam];
  const isEven = team.points % 2 === 0;
  const serviceCourt: 'right' | 'left' = isEven ? 'right' : 'left';
  const playerIndex: 0 | 1 =
    state.config.mode === 'singles'
      ? 0
      : isEven
        ? team.rightCourtPlayerIndex
        : (team.rightCourtPlayerIndex === 0 ? 1 : 0);

  return {
    teamId: team.id,
    serviceCourt,
    playerIndex,
    playerName: team.players[playerIndex],
  };
}

export function hasWonGame(
  points: number,
  opponentPoints: number,
  config: MatchConfig
): boolean {
  const target = Math.max(1, Math.min(99, config.targetPoints));
  const effectiveCap =
    config.maxPointsCap > 0 && config.maxPointsCap >= target
      ? config.maxPointsCap
      : 0;

  if (effectiveCap > 0 && points >= effectiveCap && points > opponentPoints) {
    return true;
  }

  if (config.winByTwo) {
    return points >= target && points - opponentPoints >= 2;
  }

  return points >= target && points > opponentPoints;
}

export function getPointStatus(state: MatchState, teamId: TeamId): PointStatus {
  if (state.isMatchOver || state.pendingNextGame) {
    return { isGamePoint: false, isMatchPoint: false };
  }

  const team = state.teams[teamId];
  const opp = state.teams[otherTeam(teamId)];
  const wouldWinGame = hasWonGame(team.points + 1, opp.points, state.config);

  if (!wouldWinGame) {
    return { isGamePoint: false, isMatchPoint: false };
  }

  const needed = gamesNeededToWin(state.config.bestOfGames);
  const wouldWinMatch = team.gamesWon + 1 >= needed;

  return {
    isGamePoint: !wouldWinMatch,
    isMatchPoint: wouldWinMatch,
  };
}

export function isDecidingGame(state: MatchState): boolean {
  const needed = gamesNeededToWin(state.config.bestOfGames);
  return (
    state.config.bestOfGames > 1 &&
    state.teams.team1.gamesWon === needed - 1 &&
    state.teams.team2.gamesWon === needed - 1
  );
}

/**
 * Checks whether the BWF mid-game interval court-change prompt should appear
 * (in the deciding game, the first time a side reaches the halfway point — e.g. 11 in a 21-pt game).
 */
export function shouldShowDecidingIntervalPrompt(state: MatchState): boolean {
  if (
    !state.config.autoCourtChangePrompt ||
    state.isMatchOver ||
    state.pendingNextGame ||
    state.intervalPromptShown ||
    !isDecidingGame(state)
  ) {
    return false;
  }
  const intervalPoint = Math.ceil(state.config.targetPoints / 2);
  const t1 = state.teams.team1.points;
  const t2 = state.teams.team2.points;
  return (t1 === intervalPoint && t2 < intervalPoint) || (t2 === intervalPoint && t1 < intervalPoint);
}

function pushUndo(state: MatchState): MatchSnapshot[] {
  const next = [...state.undoStack, createSnapshot(state)];
  if (next.length > MAX_UNDO_HISTORY) {
    return next.slice(next.length - MAX_UNDO_HISTORY);
  }
  return next;
}

export function addPoint(state: MatchState, scoringTeam: TeamId): MatchState {
  if (state.isMatchOver || state.pendingNextGame) {
    return state;
  }

  const undoStack = pushUndo(state);
  const teams = cloneTeams(state.teams);
  const scorer = teams[scoringTeam];
  const opponent = teams[otherTeam(scoringTeam)];

  const wasServing = state.serverTeam === scoringTeam;
  scorer.points += 1;

  // BWF Doubles rotation: if the serving team wins the rally, its two players switch service courts.
  if (state.config.mode === 'doubles' && wasServing) {
    scorer.rightCourtPlayerIndex = scorer.rightCourtPlayerIndex === 0 ? 1 : 0;
  }

  const nextServer: TeamId = scoringTeam;
  let completedGames = state.completedGames;
  let pendingNextGame = false;
  let gameWinner: TeamId | null = null;
  let isMatchOver = false;
  let matchWinner: TeamId | null = null;

  if (hasWonGame(scorer.points, opponent.points, state.config)) {
    scorer.gamesWon += 1;
    completedGames = [
      ...state.completedGames,
      {
        gameNumber: state.completedGames.length + 1,
        team1: teams.team1.points,
        team2: teams.team2.points,
        winner: scoringTeam,
      },
    ];

    const needed = gamesNeededToWin(state.config.bestOfGames);
    if (scorer.gamesWon >= needed) {
      isMatchOver = true;
      matchWinner = scoringTeam;
    } else {
      pendingNextGame = true;
      gameWinner = scoringTeam;
    }
  }

  return {
    ...state,
    teams,
    serverTeam: nextServer,
    completedGames,
    pendingNextGame,
    gameWinner,
    isMatchOver,
    matchWinner,
    lastScorer: scoringTeam,
    startedAt: state.startedAt ?? Date.now(),
    undoStack,
  };
}

export function deductPoint(state: MatchState, targetTeam: TeamId): MatchState {
  if (state.isMatchOver || state.pendingNextGame) {
    return state;
  }
  if (state.teams[targetTeam].points <= 0) {
    return state;
  }

  const undoStack = pushUndo(state);
  const teams = cloneTeams(state.teams);
  teams[targetTeam].points -= 1;

  return {
    ...state,
    teams,
    undoStack,
  };
}

export function startNextGame(state: MatchState, swapCourts: boolean = true): MatchState {
  if (!state.pendingNextGame || state.isMatchOver) {
    return state;
  }

  const undoStack = pushUndo(state);
  const teams = cloneTeams(state.teams);
  teams.team1.points = 0;
  teams.team2.points = 0;
  teams.team1.rightCourtPlayerIndex = 0;
  teams.team2.rightCourtPlayerIndex = 0;

  return {
    ...state,
    teams,
    leftTeamId: swapCourts ? state.rightTeamId : state.leftTeamId,
    rightTeamId: swapCourts ? state.leftTeamId : state.rightTeamId,
    serverTeam: state.gameWinner ?? state.serverTeam,
    pendingNextGame: false,
    gameWinner: null,
    intervalPromptShown: false,
    lastScorer: null,
    undoStack,
  };
}

export function swapCourtSides(state: MatchState, dismissIntervalPrompt = false): MatchState {
  const undoStack = pushUndo(state);
  return {
    ...state,
    leftTeamId: state.rightTeamId,
    rightTeamId: state.leftTeamId,
    intervalPromptShown: dismissIntervalPrompt ? true : state.intervalPromptShown,
    undoStack,
  };
}

export function dismissIntervalPrompt(state: MatchState): MatchState {
  return {
    ...state,
    intervalPromptShown: true,
  };
}

export function toggleServeTeam(state: MatchState): MatchState {
  const undoStack = pushUndo(state);
  return {
    ...state,
    serverTeam: otherTeam(state.serverTeam),
    undoStack,
  };
}

export function swapTeamPartners(state: MatchState, teamId: TeamId): MatchState {
  const undoStack = pushUndo(state);
  const teams = cloneTeams(state.teams);
  teams[teamId].rightCourtPlayerIndex =
    teams[teamId].rightCourtPlayerIndex === 0 ? 1 : 0;

  return {
    ...state,
    teams,
    undoStack,
  };
}

export function undoLastAction(state: MatchState): MatchState {
  if (state.undoStack.length === 0) {
    return state;
  }

  const previous = state.undoStack[state.undoStack.length - 1];
  const undoStack = state.undoStack.slice(0, -1);

  return {
    ...state,
    ...createSnapshot(previous),
    undoStack,
  };
}

export function resetCurrentGame(state: MatchState): MatchState {
  const undoStack = pushUndo(state);
  const teams = cloneTeams(state.teams);
  teams.team1.points = 0;
  teams.team2.points = 0;
  teams.team1.rightCourtPlayerIndex = 0;
  teams.team2.rightCourtPlayerIndex = 0;

  return {
    ...state,
    teams,
    pendingNextGame: false,
    gameWinner: null,
    isMatchOver: false,
    matchWinner: null,
    intervalPromptShown: false,
    lastScorer: null,
    undoStack,
  };
}

export function resetFullMatch(state: MatchState): MatchState {
  return createInitialMatchState(state.config, {
    team1: [...state.teams.team1.players],
    team2: [...state.teams.team2.players],
  });
}

export function updateTeamPlayers(
  state: MatchState,
  teamId: TeamId,
  players: [string, string]
): MatchState {
  const teams = cloneTeams(state.teams);
  teams[teamId].players = [
    players[0].trim() || (teamId === 'team1' ? 'Player 1' : 'Player 3'),
    players[1].trim() || (teamId === 'team1' ? 'Player 2' : 'Player 4'),
  ];
  return {
    ...state,
    teams,
  };
}

export function updateMatchConfig(
  state: MatchState,
  partial: Partial<MatchConfig>
): MatchState {
  const nextConfig: MatchConfig = {
    ...state.config,
    ...partial,
  };
  nextConfig.targetPoints = Math.max(1, Math.min(99, Math.round(nextConfig.targetPoints)));
  nextConfig.bestOfGames = Math.max(1, Math.min(99, Math.round(nextConfig.bestOfGames)));
  nextConfig.maxPointsCap = Math.max(0, Math.min(150, Math.round(nextConfig.maxPointsCap)));
  if (nextConfig.maxPointsCap > 0 && nextConfig.maxPointsCap < nextConfig.targetPoints) {
    nextConfig.maxPointsCap = 0;
  }
  return {
    ...state,
    config: nextConfig,
  };
}
