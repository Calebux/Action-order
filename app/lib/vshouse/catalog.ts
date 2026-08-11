import { CARDS, CHARACTERS, type Card, type Character } from "../gameData";

/** Premium Black Market cards the house can field (not in the base UI deck). */
const PREMIUM_CARDS: Card[] = [
  { id: "rko", name: "RKO", type: "strike", priority: 7, knock: 11, energyCost: 4, effect: "", color: "#ef4444", bgColor: "#450a0a", image: "" },
  { id: "go_to_hell", name: "Go To Hell", type: "strike", priority: 3, knock: 15, energyCost: 5, effect: "", color: "#ef4444", bgColor: "#450a0a", image: "" },
  { id: "jaw_breaker", name: "Jaw Breaker", type: "strike", priority: 4, knock: 10, energyCost: 4, effect: "", color: "#ef4444", bgColor: "#450a0a", image: "" },
  { id: "headbutt", name: "Headbutt", type: "strike", priority: 8, knock: 7, energyCost: 3, effect: "", color: "#ef4444", bgColor: "#450a0a", image: "" },
  { id: "fire", name: "Fire", type: "strike", priority: 4, knock: 9, energyCost: 4, effect: "", color: "#ef4444", bgColor: "#450a0a", image: "" },
  { id: "lightning", name: "Lightning", type: "strike", priority: 8, knock: 7, energyCost: 4, effect: "", color: "#ef4444", bgColor: "#450a0a", image: "" },
  { id: "gravity_well", name: "Gravity Well", type: "control", priority: 3, knock: 7, energyCost: 3, effect: "", color: "#a855f7", bgColor: "#3b0764", image: "" },
  { id: "shadow_bind", name: "Shadow Bind", type: "control", priority: 7, knock: 6, energyCost: 3, effect: "", color: "#a855f7", bgColor: "#3b0764", image: "" },
];

const ALL_CARDS: Card[] = [...CARDS, ...PREMIUM_CARDS];
const CARD_BY_ID = new Map(ALL_CARDS.map((c) => [c.id, c]));

export function getVsHouseCard(id: string): Card {
  const card = CARD_BY_ID.get(id);
  if (!card) throw new Error(`unknown card id: ${id}`);
  return card;
}

export function getVsHouseCharacter(id: string): Character {
  const character = CHARACTERS.find((c) => c.id === id);
  if (!character) throw new Error(`unknown character id: ${id}`);
  return character;
}

export function listVsHouseCharacters(): Character[] {
  return CHARACTERS.filter((c) => !c.isLocked);
}

export type CharacterRef = Character;

export function listHousePoolCards(difficulty: number): Card[] {
  if (difficulty >= 2) return ALL_CARDS;
  if (difficulty >= 1) return ALL_CARDS.filter((c) => !["go_to_hell"].includes(c.id));
  return CARDS;
}

export function energyBudget(character: Character): number {
  return Math.max(10, Math.round(7 + (character.drainStat / 100) * 6));
}
