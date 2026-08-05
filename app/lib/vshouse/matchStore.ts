export interface VsHouseMatchState {
  matchId: string;
  playerAddress: string;
  playerName: string;
  playerCharacterId: string;
  opponentCharacterId: string;
  difficulty: number;
  wagered: boolean;
  playerRoundsWon: number;
  opponentRoundsWon: number;
  roundNumber: number;
  pointsEarned: number;
  finished: boolean;
  updatedAt: string;
}

const matches = new Map<string, VsHouseMatchState>();

export function getMatch(matchId: string): VsHouseMatchState | undefined {
  return matches.get(matchId);
}

export function upsertMatch(state: VsHouseMatchState): VsHouseMatchState {
  matches.set(state.matchId, state);
  return state;
}

export function createMatch(input: {
  matchId: string;
  playerAddress: string;
  playerName: string;
  playerCharacterId: string;
  opponentCharacterId: string;
  difficulty: number;
  wagered: boolean;
}): VsHouseMatchState {
  const now = new Date().toISOString();
  const state: VsHouseMatchState = {
    ...input,
    playerRoundsWon: 0,
    opponentRoundsWon: 0,
    roundNumber: 0,
    pointsEarned: 0,
    finished: false,
    updatedAt: now,
  };
  matches.set(input.matchId, state);
  return state;
}
