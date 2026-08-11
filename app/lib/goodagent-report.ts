import type { DeployControlAuth } from "./goodagent-auth";
import type { PlayOnceResult } from "./vshouse/playOnce";

const HOST_BASE =
  process.env.GOODAGENT_HOST_URL?.replace(/\/$/, "") ??
  "https://goodagentids.xyz/host";

const PARTNER_KEY =
  process.env.GOODAGENT_PARTNER_API_KEY?.trim() ??
  process.env.NEXT_PUBLIC_GOODAGENT_PARTNER_KEY?.trim();

/** Sync a completed vs-house match to GoodAgent host stats (best-effort). */
export async function recordMatchOnHost(
  deployId: string,
  auth: DeployControlAuth,
  result: PlayOnceResult,
): Promise<void> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (PARTNER_KEY) headers["x-partner-key"] = PARTNER_KEY;

  const res = await fetch(
    `${HOST_BASE}/partners/action-order/agents/${encodeURIComponent(deployId)}/record-match`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...auth,
        matchId: result.matchId,
        result: result.won ? "won" : "lost",
        playerRoundsWon: result.playerRoundsWon,
        opponentRoundsWon: result.opponentRoundsWon,
        pointsEarned: result.pointsEarned,
        at: new Date().toISOString(),
      }),
    },
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.warn(
      `[play-once] record-match failed (${res.status}): ${text.slice(0, 200)}`,
    );
  }
}
