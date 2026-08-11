import { NextRequest, NextResponse } from "next/server";
import { getMatch } from "../../../../lib/vshouse/matchStore";

/** GET /api/match/vshouse/:matchId — poll match state after play. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ matchId: string }> },
) {
  const { matchId } = await params;
  const state = getMatch(matchId);
  if (!state) {
    return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, match: state });
}
