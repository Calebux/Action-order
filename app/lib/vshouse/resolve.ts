import { resolveRound } from "../combatEngine";
import {
  energyBudget,
  getVsHouseCard,
  getVsHouseCharacter,
} from "./catalog";
import { cardsFromIds, generateHouseOrder } from "./houseAi";
import {
  createMatch,
  getMatch,
  upsertMatch,
  type VsHouseMatchState,
} from "./matchStore";

export interface ResolveRequest {
  matchId: string;
  playerAddress: string;
  playerName: string;
  playerCharacterId: string;
  opponentCharacterId: string;
  playerOrderCardIds: string[];
  difficulty: number;
  wagered: boolean;
  playerUltimateActivated?: boolean;
  attunedCardIds?: string[];
}

export interface ResolveResponse {
  ok: true;
  aiOrder: string[];
  totalPlayerKnock: number;
  totalOpponentKnock: number;
  roundWinner: "player" | "opponent" | "draw";
  isMatchOver: boolean;
  pointsEarned: number;
  playerRoundsWon: number;
  opponentRoundsWon: number;
}

function validatePlayerOrder(
  characterId: string,
  cardIds: string[],
): void {
  if (cardIds.length !== 5) {
    throw new Error("playerOrderCardIds must contain exactly 5 cards");
  }
  const character = getVsHouseCharacter(characterId);
  const budget = energyBudget(character);
  let spent = 0;
  for (const id of cardIds) {
    const card = getVsHouseCard(id);
    spent += card.energyCost;
  }
  if (spent > budget) {
    throw new Error(`order exceeds energy budget (${spent}/${budget})`);
  }
}

function scorePoints(state: VsHouseMatchState): number {
  if (state.playerRoundsWon >= 3) {
    return 500 + state.difficulty * 50 + state.playerRoundsWon * 25;
  }
  return state.playerRoundsWon * 25;
}

export function resolveVsHouseRound(req: ResolveRequest): ResolveResponse {
  validatePlayerOrder(req.playerCharacterId, req.playerOrderCardIds);

  let state =
    getMatch(req.matchId) ??
    createMatch({
      matchId: req.matchId,
      playerAddress: req.playerAddress.toLowerCase(),
      playerName: req.playerName,
      playerCharacterId: req.playerCharacterId,
      opponentCharacterId: req.opponentCharacterId,
      difficulty: Math.max(0, Math.min(3, req.difficulty)),
      wagered: req.wagered,
    });

  if (state.finished) {
    throw new Error("match already finished");
  }
  if (state.playerAddress !== req.playerAddress.toLowerCase()) {
    throw new Error("playerAddress does not match this match");
  }

  const playerCharacter = getVsHouseCharacter(req.playerCharacterId);
  const houseCharacter = getVsHouseCharacter(req.opponentCharacterId);
  const playerOrder = cardsFromIds(req.playerOrderCardIds);
  const aiOrderIds = generateHouseOrder(
    houseCharacter,
    state.difficulty,
    state.roundNumber,
  );
  const houseOrder = cardsFromIds(aiOrderIds);

  const round = resolveRound(
    playerOrder,
    houseOrder,
    playerCharacter,
    houseCharacter,
  );

  state = {
    ...state,
    roundNumber: state.roundNumber + 1,
    playerRoundsWon:
      state.playerRoundsWon + (round.roundWinner === "player" ? 1 : 0),
    opponentRoundsWon:
      state.opponentRoundsWon + (round.roundWinner === "opponent" ? 1 : 0),
    updatedAt: new Date().toISOString(),
  };

  const isMatchOver =
    state.playerRoundsWon >= 3 || state.opponentRoundsWon >= 3;
  if (isMatchOver) {
    state.finished = true;
    state.pointsEarned = scorePoints(state);
  }

  upsertMatch(state);

  return {
    ok: true,
    aiOrder: aiOrderIds,
    totalPlayerKnock: round.totalPlayerKnock,
    totalOpponentKnock: round.totalOpponentKnock,
    roundWinner: round.roundWinner,
    isMatchOver,
    pointsEarned: state.pointsEarned,
    playerRoundsWon: state.playerRoundsWon,
    opponentRoundsWon: state.opponentRoundsWon,
  };
}
