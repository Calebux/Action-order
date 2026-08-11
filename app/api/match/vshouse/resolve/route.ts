import { NextRequest, NextResponse } from "next/server";
import {
  resolveVsHouseRound,
  type ResolveRequest,
} from "../../../../lib/vshouse/resolve";

/**
 * POST /api/match/vshouse/resolve
 * One round of a vs-house match. Called by GoodAgent actionorder-player skill
 * and by partner "play now" flows.
 */
export async function POST(req: NextRequest) {
  let body: Partial<ResolveRequest>;
  try {
    body = (await req.json()) as Partial<ResolveRequest>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const required = [
    "matchId",
    "playerAddress",
    "playerName",
    "playerCharacterId",
    "opponentCharacterId",
    "playerOrderCardIds",
  ] as const;

  for (const key of required) {
    if (!body[key]) {
      return NextResponse.json(
        { ok: false, error: `missing field: ${key}` },
        { status: 400 },
      );
    }
  }

  if (!/^0x[a-fA-F0-9]{40}$/.test(body.playerAddress!)) {
    return NextResponse.json({ ok: false, error: "invalid playerAddress" }, { status: 400 });
  }

  if (!Array.isArray(body.playerOrderCardIds) || body.playerOrderCardIds.length !== 5) {
    return NextResponse.json(
      { ok: false, error: "playerOrderCardIds must be an array of 5 card ids" },
      { status: 400 },
    );
  }

  try {
    const result = resolveVsHouseRound({
      matchId: body.matchId!,
      playerAddress: body.playerAddress!,
      playerName: body.playerName!,
      playerCharacterId: body.playerCharacterId!,
      opponentCharacterId: body.opponentCharacterId!,
      playerOrderCardIds: body.playerOrderCardIds!,
      difficulty: Number(body.difficulty ?? 0),
      wagered: Boolean(body.wagered),
      playerUltimateActivated: Boolean(body.playerUltimateActivated),
      attunedCardIds: body.attunedCardIds ?? [],
    });
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "resolve failed";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
