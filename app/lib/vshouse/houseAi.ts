import type { Card, Character } from "../gameData";
import {
  energyBudget,
  getVsHouseCard,
  listHousePoolCards,
} from "./catalog";

/** House AI — strike-heavy at low difficulty (matches live ACTION-ORDER house). */
export function generateHouseOrder(
  houseCharacter: Character,
  difficulty: number,
  roundIndex: number,
): string[] {
  const pool = listHousePoolCards(difficulty);
  const budget = energyBudget(houseCharacter);
  const strikeBias = Math.max(0, 4 - difficulty);

  const scored = pool.map((card) => {
    let score = card.knock + card.priority * 0.35;
    if (card.type === "strike") score += strikeBias * 2.5;
    if (card.type === "control") score += difficulty * 0.5;
    if (card.type === "defense") score += difficulty * 0.25;
    score += card.energyCost === 0 ? 1.5 : card.knock / (card.energyCost + 0.5);
    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  if (roundIndex > 0) {
    const shift = roundIndex % Math.max(1, scored.length - 5);
    for (let i = 0; i < shift; i++) scored.push(scored.shift()!);
  }

  const picks: Card[] = [];
  let spent = 0;
  for (const { card } of scored) {
    if (picks.length >= 5) break;
    if (spent + card.energyCost > budget) continue;
    picks.push(card);
    spent += card.energyCost;
  }

  for (const { card } of scored) {
    if (picks.length >= 5) break;
    if (picks.some((p) => p.id === card.id)) continue;
    if (spent + card.energyCost > budget) continue;
    picks.push(card);
    spent += card.energyCost;
  }

  for (const { card } of scored) {
    if (picks.length >= 5) break;
    if (picks.some((p) => p.id === card.id)) continue;
    picks.push(card);
  }

  return picks.slice(0, 5).map((c) => c.id);
}

export function cardsFromIds(ids: string[]): Card[] {
  return ids.map((id) => getVsHouseCard(id));
}
