import { NextRequest, NextResponse } from "next/server";
import { createPublicClient, createWalletClient, http, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celoAlfajores } from "viem/chains";
import { ERC20_ABI, CUSD_CONTRACT, PAYOUT_AMOUNT } from "../../lib/cusd";

// POST /api/payout
// Body: { winner: `0x${string}`, matchId: string }
// Returns: { txHash: string }
export async function POST(req: NextRequest) {
  const treasuryKey = process.env.TREASURY_PRIVATE_KEY;
  if (!treasuryKey) {
    return NextResponse.json({ error: "Treasury not configured" }, { status: 500 });
  }

  let winner: `0x${string}`;
  let matchId: string;
  try {
    const body = await req.json() as { winner: string; matchId: string };
    if (!body.winner || !body.matchId) throw new Error("missing fields");
    winner = body.winner as `0x${string}`;
    matchId = body.matchId;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  // Basic address validation
  if (!/^0x[0-9a-fA-F]{40}$/.test(winner)) {
    return NextResponse.json({ error: "Invalid winner address" }, { status: 400 });
  }

  try {
    const account = privateKeyToAccount(treasuryKey as `0x${string}`);

    const publicClient = createPublicClient({
      chain: celoAlfajores,
      transport: http(),
    });

    const walletClient = createWalletClient({
      account,
      chain: celoAlfajores,
      transport: http(),
    });

    const { request } = await publicClient.simulateContract({
      account,
      address: CUSD_CONTRACT,
      abi: ERC20_ABI,
      functionName: "transfer",
      args: [winner, PAYOUT_AMOUNT],
    });

    const txHash = await walletClient.writeContract(request);

    console.log(`Payout ${matchId}: sent ${parseUnits("0.18", 18)} cUSD to ${winner} — tx ${txHash}`);

    return NextResponse.json({ txHash });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Payout failed";
    console.error("Payout error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
