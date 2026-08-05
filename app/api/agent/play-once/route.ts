import { NextRequest, NextResponse } from "next/server";
import type { DeployStatusResponse } from "../../../lib/goodagent-host";
import {
  parseAuthBody,
  verifyDeployControlAuth,
} from "../../../lib/goodagent-verify";
import { playVsHouseOnce } from "../../../lib/vshouse/playOnce";
import { recordMatchOnHost } from "../../../lib/goodagent-report";
import type { DeployControlAuth } from "../../../lib/goodagent-auth";

const HOST_BASE =
  process.env.GOODAGENT_HOST_URL?.replace(/\/$/, "") ??
  "https://goodagentids.xyz/host";

async function fetchDeployStatus(
  deployId: string,
): Promise<DeployStatusResponse | null> {
  const res = await fetch(`${HOST_BASE}/deploy/${deployId}/status`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json() as Promise<DeployStatusResponse>;
}

/**
 * POST /api/agent/play-once
 * Runs one vs-house match locally — no GoodAgent partner route required.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const deployId =
    typeof body.deployId === "string" ? body.deployId.trim() : "";
  if (!deployId) {
    return NextResponse.json({ error: "deployId required" }, { status: 400 });
  }

  const auth = parseAuthBody(body);
  if (!auth) {
    return NextResponse.json({ error: "OWNER_AUTH_REQUIRED" }, { status: 401 });
  }

  const status = await fetchDeployStatus(deployId);
  if (!status) {
    return NextResponse.json({ error: "DEPLOY_NOT_FOUND" }, { status: 404 });
  }

  const authErr = await verifyDeployControlAuth(
    deployId,
    status.ownerWallet,
    auth,
    "play",
  );
  if (authErr) {
    return NextResponse.json({ error: authErr }, { status: 401 });
  }

  if (!status.agentAddress) {
    return NextResponse.json({ error: "NOT_PROVISIONED" }, { status: 409 });
  }

  const skill = status.skills?.find((s) => s.skillId.includes("actionorder"));
  const config = skill?.configuration ?? {};

  try {
    const result = playVsHouseOnce({
      playerAddress: status.agentAddress,
      playerName: status.displayName ?? "Agent",
      characterId: config.CHARACTER_ID,
      strategy: config.STRATEGY,
      difficulty: Number(config.DIFFICULTY ?? 0),
    });

    await recordMatchOnHost(deployId, auth as DeployControlAuth, result);

    return NextResponse.json({
      ok: true,
      deployId,
      agentAddress: status.agentAddress,
      matchId: result.matchId,
      won: result.won,
      playerRoundsWon: result.playerRoundsWon,
      opponentRoundsWon: result.opponentRoundsWon,
      pointsEarned: result.pointsEarned,
      livePhase: "completed" as const,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "PLAY_FAILED";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
