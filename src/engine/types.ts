export type TeamId = 'team1' | 'team2';
export type CourtSide = 'left' | 'right';
export type MatchMode = 'singles' | 'doubles';
export type ThemeMode = 'dark' | 'light' | 'court';
export type ScoreFont = 'barlow' | 'inter' | 'space' | 'mono';
export type SpeechOrder = 'server-receiver' | 'left-right' | 'scorer-first';
export type ActiveTab = 'scoreboard' | 'timer' | 'history';

export interface MatchConfig {
  mode: MatchMode;
  targetPoints: number;          // 1..50 (BWF default: 21)
  winByTwo: boolean;             // BWF default: true
  maxPointsCap: number;          // BWF default: 30 (0 = no cap)
  bestOfGames: 1 | 3 | 5;        // BWF default: 3
  doublesCourtTracking: boolean; // Show active server & Right/Left court boxes
  autoCourtChangePrompt: boolean; // Prompt at 11 pts in deciding game
}

export interface TeamState {
  id: TeamId;
  players: [string, string];
  points: number;
  gamesWon: number;
  /** Index (0 or 1) of the player currently positioned in the Right (even) service box */
  rightCourtPlayerIndex: 0 | 1;
}

export interface CompletedGame {
  gameNumber: number;
  team1: number;
  team2: number;
  winner: TeamId;
}

export interface MatchSnapshot {
  teams: Record<TeamId, TeamState>;
  leftTeamId: TeamId;
  rightTeamId: TeamId;
  serverTeam: TeamId;
  completedGames: CompletedGame[];
  pendingNextGame: boolean;
  gameWinner: TeamId | null;
  isMatchOver: boolean;
  matchWinner: TeamId | null;
  intervalPromptShown: boolean;
  lastScorer: TeamId | null;
}

export interface MatchState extends MatchSnapshot {
  config: MatchConfig;
  startedAt: number | null;
  undoStack: MatchSnapshot[];
}

export interface AppearanceSettings {
  theme: ThemeMode;
  teamColors: Record<TeamId, string>;
  gamePointHighlight: boolean;
  gamePointColor: string;
  scoreFont: ScoreFont;
  scoreWeight: 600 | 700 | 800;
  showTimerTab: boolean;
  showHistoryTab: boolean;
  soundEffects: boolean;
  keepScreenAwake: boolean;
}

export interface SpeechSettings {
  enabled: boolean;
  order: SpeechOrder;
  lang: string;
  voiceURI: string;
  rate: number;
  badmintonTerms: boolean;
}

export interface MatchRecord {
  id: string;
  playedAt: string;
  mode: MatchMode;
  bestOfGames: 1 | 3 | 5;
  targetPoints: number;
  team1Players: string[];
  team2Players: string[];
  team1Color: string;
  team2Color: string;
  games: CompletedGame[];
  team1GamesWon: number;
  team2GamesWon: number;
  winner: TeamId | null;
  durationSeconds: number;
}

export interface PointStatus {
  isGamePoint: boolean;
  isMatchPoint: boolean;
}
