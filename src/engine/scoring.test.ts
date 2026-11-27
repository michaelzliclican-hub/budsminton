import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MATCH_CONFIG,
  DEFAULT_SPEECH,
  addPoint,
  createInitialMatchState,
  deductPoint,
  getActiveServerInfo,
  getPointStatus,
  shouldShowDecidingIntervalPrompt,
  startNextGame,
  swapCourtSides,
  swapTeamPartners,
  toggleServeTeam,
  undoLastAction,
  updateMatchConfig,
} from './scoring';
import { formatScoreAnnouncement } from './speech';

function scoreMany(
  initial: ReturnType<typeof createInitialMatchState>,
  team: 'team1' | 'team2',
  count: number
) {
  let state = initial;
  for (let i = 0; i < count; i++) {
    state = addPoint(state, team);
  }
  return state;
}

const BWF_CONFIG = {
  ...DEFAULT_MATCH_CONFIG,
  targetPoints: 21,
  maxPointsCap: 30,
  bestOfGames: 3,
};

describe('BWF Badminton Scoring Engine', () => {
  it('defaults to 25 target points, Best of 1, and no cap', () => {
    let state = createInitialMatchState();
    expect(state.config.targetPoints).toBe(25);
    expect(state.config.bestOfGames).toBe(1);
    expect(state.config.maxPointsCap).toBe(0);

    state = scoreMany(state, 'team1', 24);
    expect(getPointStatus(state, 'team1')).toEqual({ isGamePoint: false, isMatchPoint: true });

    state = addPoint(state, 'team1');
    expect(state.isMatchOver).toBe(true);
    expect(state.matchWinner).toBe('team1');
    expect(state.completedGames[0]).toMatchObject({ gameNumber: 1, team1: 25, team2: 0, winner: 'team1' });
  });

  it('wins a standard 21-point game cleanly and enters pendingNextGame in Best of 3', () => {
    let state = createInitialMatchState(BWF_CONFIG);
    state = scoreMany(state, 'team1', 20);
    expect(getPointStatus(state, 'team1')).toEqual({ isGamePoint: true, isMatchPoint: false });
    expect(state.pendingNextGame).toBe(false);

    state = addPoint(state, 'team1');
    expect(state.pendingNextGame).toBe(true);
    expect(state.gameWinner).toBe('team1');
    expect(state.teams.team1.gamesWon).toBe(1);
    expect(state.completedGames).toHaveLength(1);
    expect(state.completedGames[0]).toMatchObject({ gameNumber: 1, team1: 21, team2: 0, winner: 'team1' });
  });

  it('enforces 2-point deuce margin after 20-20 and caps at 30 when configured', () => {
    let state = createInitialMatchState(BWF_CONFIG);
    state = scoreMany(state, 'team1', 20);
    state = scoreMany(state, 'team2', 20);
    expect(state.pendingNextGame).toBe(false);

    // 21-20 is game point, not game over
    state = addPoint(state, 'team1');
    expect(state.pendingNextGame).toBe(false);
    expect(getPointStatus(state, 'team1').isGamePoint).toBe(true);

    // Push to 29-29
    state = addPoint(state, 'team2'); // 21-21
    for (let i = 0; i < 8; i++) {
      state = addPoint(state, 'team1');
      state = addPoint(state, 'team2');
    }
    expect(state.teams.team1.points).toBe(29);
    expect(state.teams.team2.points).toBe(29);
    expect(getPointStatus(state, 'team1').isGamePoint).toBe(true);
    expect(getPointStatus(state, 'team2').isGamePoint).toBe(true);

    // 30-29 wins immediately by BWF 30-point cap
    state = addPoint(state, 'team2');
    expect(state.pendingNextGame).toBe(true);
    expect(state.gameWinner).toBe('team2');
    expect(state.teams.team2.points).toBe(30);
  });

  it('supports custom target scores and incremental bestOfGames values', () => {
    let state = createInitialMatchState({
      ...DEFAULT_MATCH_CONFIG,
      targetPoints: 50,
      maxPointsCap: 0,
      winByTwo: false,
      bestOfGames: 2,
    });
    // Best of 2 requires 2 game wins
    state = scoreMany(state, 'team1', 49);
    expect(getPointStatus(state, 'team1')).toEqual({ isGamePoint: true, isMatchPoint: false });

    state = addPoint(state, 'team1');
    expect(state.pendingNextGame).toBe(true);
    expect(state.isMatchOver).toBe(false);

    state = startNextGame(state, true);
    state = scoreMany(state, 'team1', 49);
    expect(getPointStatus(state, 'team1')).toEqual({ isGamePoint: false, isMatchPoint: true });

    state = addPoint(state, 'team1');
    expect(state.isMatchOver).toBe(true);
    expect(state.matchWinner).toBe('team1');
  });

  it('preserves team identity and colors across Court Change and swaps sides cleanly', () => {
    let state = createInitialMatchState();
    state = addPoint(state, 'team1'); // 1-0, team1 serves
    expect(state.leftTeamId).toBe('team1');
    expect(state.rightTeamId).toBe('team2');

    state = swapCourtSides(state);
    expect(state.leftTeamId).toBe('team2');
    expect(state.rightTeamId).toBe('team1');
    expect(state.serverTeam).toBe('team1');
    expect(state.teams.team1.points).toBe(1);
  });

  it('tracks Doubles court positions and active server accurately per BWF rules', () => {
    let state = createInitialMatchState(
      { ...DEFAULT_MATCH_CONFIG, mode: 'doubles' },
      { team1: ['Alice', 'Bob'], team2: ['Carol', 'Dave'] }
    );

    // 0-0: Team 1 serves from Right court -> Alice (index 0)
    expect(getActiveServerInfo(state)).toMatchObject({
      teamId: 'team1',
      serviceCourt: 'right',
      playerName: 'Alice',
    });

    // Team 1 (serving) scores -> 1-0; Alice & Bob swap boxes so Alice is now in Left (odd) court and keeps serving!
    state = addPoint(state, 'team1');
    expect(getActiveServerInfo(state)).toMatchObject({
      teamId: 'team1',
      serviceCourt: 'left',
      playerName: 'Alice',
    });

    // Team 2 (receiving) scores -> 1-1; service over, NO court swap for Team 2!
    // Team 2 score is 1 (odd -> Left court), where Dave (index 1) stands.
    state = addPoint(state, 'team2');
    expect(getActiveServerInfo(state)).toMatchObject({
      teamId: 'team2',
      serviceCourt: 'left',
      playerName: 'Dave',
    });

    // Manual partner swap flips Team 2's right/left court players
    state = swapTeamPartners(state, 'team2');
    expect(getActiveServerInfo(state).playerName).toBe('Carol');
  });

  it('restores points, serve side, doubles court positions, and game boundaries on Undo', () => {
    let state = createInitialMatchState({ ...BWF_CONFIG, mode: 'doubles' });
    state = scoreMany(state, 'team1', 20);
    const snapshotBeforeWin = state;

    // Win Game 1
    state = addPoint(state, 'team1');
    expect(state.pendingNextGame).toBe(true);
    expect(state.teams.team1.gamesWon).toBe(1);

    // Undo restores Game 1 to 20-0 cleanly
    state = undoLastAction(state);
    expect(state.pendingNextGame).toBe(false);
    expect(state.teams.team1.gamesWon).toBe(0);
    expect(state.teams.team1.points).toBe(20);
    expect(state.serverTeam).toBe(snapshotBeforeWin.serverTeam);
    expect(state.teams.team1.rightCourtPlayerIndex).toBe(
      snapshotBeforeWin.teams.team1.rightCourtPlayerIndex
    );
  });

  it('triggers BWF deciding-game interval court-change prompt at 11 points', () => {
    let state = createInitialMatchState(BWF_CONFIG);
    // Team 1 wins Game 1
    state = scoreMany(state, 'team1', 21);
    state = startNextGame(state, true);
    expect(state.leftTeamId).toBe('team2');

    // Team 2 wins Game 2
    state = scoreMany(state, 'team2', 21);
    state = startNextGame(state, true);
    expect(state.leftTeamId).toBe('team1');

    // Game 3 (deciding game): reaching 11 triggers interval prompt
    state = scoreMany(state, 'team1', 10);
    expect(shouldShowDecidingIntervalPrompt(state)).toBe(false);
    state = addPoint(state, 'team1');
    expect(shouldShowDecidingIntervalPrompt(state)).toBe(true);

    // Swapping court with dismiss flag clears prompt
    state = swapCourtSides(state, true);
    expect(shouldShowDecidingIntervalPrompt(state)).toBe(false);
  });

  it('deducts points without dropping below zero and toggles serve manually', () => {
    let state = createInitialMatchState(BWF_CONFIG);
    state = deductPoint(state, 'team1');
    expect(state.teams.team1.points).toBe(0);

    state = addPoint(state, 'team1');
    state = deductPoint(state, 'team1');
    expect(state.teams.team1.points).toBe(0);

    state = toggleServeTeam(state);
    expect(state.serverTeam).toBe('team2');

    state = updateMatchConfig(state, { targetPoints: 35, bestOfGames: 4 });
    expect(state.config.targetPoints).toBe(35);
    expect(state.config.bestOfGames).toBe(4);
    expect(state.config.maxPointsCap).toBe(0); // auto-cleared since 30 < 35
  });

  it('formats voice score announcements for all three speech orders', () => {
    let state = createInitialMatchState();
    state = addPoint(state, 'team2'); // Team 1 = 0 (left), Team 2 = 1 (right, server & scorer)

    expect(
      formatScoreAnnouncement(state, { ...DEFAULT_SPEECH, order: 'server-receiver' })
    ).toBe('1, love');
    expect(
      formatScoreAnnouncement(state, { ...DEFAULT_SPEECH, order: 'left-right' })
    ).toBe('love, 1');
    expect(
      formatScoreAnnouncement(state, { ...DEFAULT_SPEECH, order: 'scorer-first' })
    ).toBe('1, love');

    state = addPoint(state, 'team1'); // 1-1
    expect(
      formatScoreAnnouncement(state, { ...DEFAULT_SPEECH, order: 'server-receiver' })
    ).toBe('1 all');
  });
});
