import { randomBytes } from "node:crypto";
import {
  getVsHouseCard,
  getVsHouseCharacter,
  listVsHouseCharacters,
  energyBudget,
  type CharacterRef,
} from "./catalog";
import { resolveVsHouseRound } from "./resolve";

type Profile = "anti_strike" | "knock_max";

const TYPE_BIAS: Record<Profile, Record<string, number>> = {
  anti_strike: { defense: 7, control: 3.5, strike: 0 },
  knock_max: { defense: 0, control: 0, strike: 0 },
};

const ANTI_STRIKE_BONUS: Record<string, number> = {
  reversal_edge: 5,
  anticipation: 4,
  stability: 2,
  guard_stance: 2,
  disrupt: 1.5,
};

function pickCharacter(preferId: string | undefined, profile: Profile) {
  if (preferId) {
    try {
      return getVsHouseCharacter(preferId);
    } catch {
      /* fall through */
    }
  }
  const chars = listVsHouseCharacters();
  const sorted = [...chars].sort((a, b) =>
    profile === "knock_max"
      ? b.knockStat - a.knockStat || b.priorityStat - a.priorityStat
      : b.priorityStat - a.priorityStat || energyBudget(b) - energyBudget(a),
  );
  return sorted[0]!;
}

function pickHouseCharacter(excludeId: string): string {
  const others = listVsHouseCharacters().filter((c) => c.id !== excludeId);
  return [...others].sort((a, b) => a.knockStat - b.knockStat)[0]!.id;
}

function buildOrder(
  character: CharacterRef,
  profile: Profile,
  variant = 0,
): string[] {
  const budget = energyBudget(character);
  const pool = [
    "phantom_break",
    "storm_kick",
    "power_punch",
    "direct_impact",
    "finisher",
    "guard_stance",
    "stability",
    "reversal_edge",
    "anticipation",
    "mind_game",
    "evasion",
    "pressure_advance",
    "disrupt",
  ]
    .map((id) => getVsHouseCard(id))
    .map((card) => {
      const mult = character.knockStat / 75;
      const bias = TYPE_BIAS[profile][card.type] ?? 0;
      const antiStrike =
        profile === "anti_strike" ? (ANTI_STRIKE_BONUS[card.id] ?? 0) : 0;
      const score =
        card.knock * mult +
        bias +
        antiStrike +
        card.priority * (profile === "anti_strike" ? 0.5 : 0.15) +
        0.3 / (card.energyCost + 0.5);
      return { card, score };
    })
    .sort((a, b) => b.score - a.score);

  if (variant > 0) {
    const shift = variant % Math.max(1, pool.length - 5);
    for (let i = 0; i < shift; i++) pool.push(pool.shift()!);
  }

  const order: string[] = [];
  let spent = 0;
  for (const { card } of pool) {
    if (order.length >= 5) break;
    if (spent + card.energyCost > budget) continue;
    order.push(card.id);
    spent += card.energyCost;
  }
  for (const { card } of pool) {
    if (order.length >= 5) break;
    if (order.includes(card.id)) continue;
    if (spent + card.energyCost > budget) continue;
    order.push(card.id);
    spent += card.energyCost;
  }
  for (const { card } of pool) {
    if (order.length >= 5) break;
    if (order.includes(card.id)) continue;
    order.push(card.id);
  }
  return order.slice(0, 5);
}

function newMatchId(): string {
  return `AO-H-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export interface PlayOnceInput {
  playerAddress: string;
  playerName: string;
  characterId?: string;
  strategy?: string;
  difficulty?: number;
}

export interface PlayOnceResult {
  matchId: string;
  won: boolean;
  playerRoundsWon: number;
  opponentRoundsWon: number;
  pointsEarned: number;
}

export function playVsHouseOnce(input: PlayOnceInput): PlayOnceResult {
  const profile: Profile =
    input.strategy === "knock_max" ? "knock_max" : "anti_strike";
  const character = pickCharacter(input.characterId, profile);
  const opponentId = pickHouseCharacter(character.id);
  const difficulty = Math.max(0, Math.min(3, input.difficulty ?? 0));
  const matchId = newMatchId();

  let playerRoundsWon = 0;
  let opponentRoundsWon = 0;
  let pointsEarned = 0;
  let isMatchOver = false;

  for (let round = 1; round <= 9 && !isMatchOver; round++) {
    const order = buildOrder(character, profile, round - 1);
    const res = resolveVsHouseRound({
      matchId,
      playerAddress: input.playerAddress,
      playerName: input.playerName,
      playerCharacterId: character.id,
      opponentCharacterId: opponentId,
      playerOrderCardIds: order,
      difficulty,
      wagered: false,
    });
    playerRoundsWon = res.playerRoundsWon;
    opponentRoundsWon = res.opponentRoundsWon;
    pointsEarned = res.pointsEarned;
    isMatchOver = res.isMatchOver;
  }

  return {
    matchId,
    won: playerRoundsWon > opponentRoundsWon,
    playerRoundsWon,
    opponentRoundsWon,
    pointsEarned,
  };
}
