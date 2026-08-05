import { verifyMessage } from "viem";
import {
  buildDeployControlMessage,
  type DeployControlAuth,
} from "./goodagent-auth";

const MAX_AGE_MS = 5 * 60 * 1000;
const MAX_FUTURE_MS = 60 * 1000;

export async function verifyDeployControlAuth(
  deployId: string,
  recordedOwner: string | null | undefined,
  auth: DeployControlAuth,
  action: "play" | "resume" | "pause" = "play",
): Promise<string | null> {
  if (!recordedOwner) return "OWNER_NOT_SET";

  const claimed = auth.ownerWallet.toLowerCase();
  const expected = recordedOwner.toLowerCase();
  if (claimed !== expected) return "OWNER_MISMATCH";

  const now = Date.now();
  if (auth.issuedAt > now + MAX_FUTURE_MS) return "SIGNATURE_FUTURE";
  if (now - auth.issuedAt > MAX_AGE_MS) return "SIGNATURE_EXPIRED";

  const message = buildDeployControlMessage(action, deployId, auth.issuedAt);
  const valid = await verifyMessage({
    address: claimed as `0x${string}`,
    message,
    signature: auth.signature,
  });
  if (!valid) return "INVALID_SIGNATURE";

  return null;
}

export function parseAuthBody(body: Record<string, unknown>): DeployControlAuth | null {
  const ownerWallet =
    typeof body.ownerWallet === "string" ? body.ownerWallet.trim() : "";
  const signature =
    typeof body.signature === "string" ? body.signature.trim() : "";
  const issuedAt =
    typeof body.issuedAt === "number"
      ? body.issuedAt
      : typeof body.issuedAt === "string"
        ? Number(body.issuedAt)
        : NaN;

  if (!ownerWallet || !signature || !Number.isFinite(issuedAt)) return null;

  return {
    ownerWallet,
    signature: signature as `0x${string}`,
    issuedAt,
  };
}
