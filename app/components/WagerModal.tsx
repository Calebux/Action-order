"use client";

import { useState, useEffect } from "react";
import { useWriteContract, useWaitForTransactionReceipt, useAccount } from "wagmi";
import { ERC20_ABI, CUSD_CONTRACT, WAGER_AMOUNT } from "../lib/cusd";
import { useGameStore } from "../lib/gameStore";

const TREASURY = (process.env.NEXT_PUBLIC_TREASURY_ADDRESS ?? "0x0000000000000000000000000000000000000000") as `0x${string}`;

type Props = {
  onConfirmed: () => void;
  onSkip: () => void;
};

type Step = "idle" | "pending" | "confirming" | "done" | "error";

export function WagerModal({ onConfirmed, onSkip }: Props) {
  const { address } = useAccount();
  const setWager = useGameStore((s) => s.setWager);
  const [step, setStep] = useState<Step>("idle");
  const [errMsg, setErrMsg] = useState("");

  const { writeContractAsync } = useWriteContract();

  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  // Fire once when receipt lands (must be in effect, not render)
  useEffect(() => {
    if (isSuccess && step === "confirming") {
      setStep("done");
      setWager(true, txHash ?? null);
      onConfirmed();
    }
  }, [isSuccess, step]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePay = async () => {
    if (!address) { setErrMsg("Wallet not connected."); return; }
    setStep("pending");
    setErrMsg("");
    try {
      const hash = await writeContractAsync({
        address: CUSD_CONTRACT,
        abi: ERC20_ABI,
        functionName: "transfer",
        args: [TREASURY, WAGER_AMOUNT],
      });
      setTxHash(hash);
      setStep("confirming");
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message.slice(0, 120) : "Transaction failed.");
      setStep("error");
    }
  };

  const busy = step === "pending" || step === "confirming" || isConfirming;

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 200,
      display: "flex", alignItems: "center", justifyContent: "center",
      backgroundColor: "rgba(5, 5, 16, 0.85)",
      backdropFilter: "blur(8px)",
    }}>
      <div style={{
        position: "relative", width: 420,
        background: "rgba(15, 23, 42, 0.95)",
        border: "2px solid #56a4cb",
        borderRadius: 8,
        padding: "40px 40px 32px",
        boxShadow: "0 0 40px rgba(86,164,203,0.3)",
        fontFamily: "var(--font-space-grotesk), sans-serif",
      }}>
        {/* Scanline */}
        <div style={{ position: "absolute", top: -1, left: -1, right: -1, height: 2, backgroundColor: "#56a4cb" }} />

        {/* Corner accents */}
        <div style={{ position: "absolute", top: -10, left: -10, width: 24, height: 24, borderLeft: "1.5px solid #b9e7f4", borderTop: "1.5px solid #b9e7f4" }} />
        <div style={{ position: "absolute", top: -10, right: -10, width: 24, height: 24, borderRight: "1.5px solid #b9e7f4", borderTop: "1.5px solid #b9e7f4" }} />
        <div style={{ position: "absolute", bottom: -10, left: -10, width: 24, height: 24, borderLeft: "1.5px solid #b9e7f4", borderBottom: "1.5px solid #b9e7f4" }} />
        <div style={{ position: "absolute", bottom: -10, right: -10, width: 24, height: 24, borderRight: "1.5px solid #b9e7f4", borderBottom: "1.5px solid #b9e7f4" }} />

        <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: 4, color: "#6b7280", textTransform: "uppercase", marginBottom: 10 }}>
          Match Wager
        </p>
        <h2 style={{ fontSize: 28, fontWeight: 800, color: "#f1f5f9", textTransform: "uppercase", letterSpacing: -0.5, margin: "0 0 8px" }}>
          Enter the Arena
        </h2>
        <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 28, lineHeight: 1.6 }}>
          Stake <strong style={{ color: "#b9e7f4" }}>0.1 cUSD</strong> to play.
          Win and claim <strong style={{ color: "#4ade80" }}>0.18 cUSD</strong> back.
        </p>

        {/* Wager breakdown */}
        <div style={{
          background: "rgba(17,10,24,0.6)", border: "1px solid #334155",
          borderRadius: 8, padding: "16px 20px", marginBottom: 24,
          display: "flex", flexDirection: "column", gap: 8,
        }}>
          {[
            { label: "Entry fee",    value: "0.1 cUSD",  color: "#b9e7f4" },
            { label: "Win payout",   value: "0.18 cUSD", color: "#4ade80" },
            { label: "House cut",    value: "10%",        color: "#6b7280" },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#6b7280", letterSpacing: 0.5 }}>{label}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color }}>{value}</span>
            </div>
          ))}
        </div>

        {/* Status */}
        {step === "pending" && (
          <p style={{ fontSize: 12, color: "#b9e7f4", textAlign: "center", marginBottom: 16 }}>
            Confirm in your wallet…
          </p>
        )}
        {step === "confirming" && (
          <p style={{ fontSize: 12, color: "#b9e7f4", textAlign: "center", marginBottom: 16 }}>
            Waiting for confirmation…
          </p>
        )}
        {step === "error" && (
          <p style={{ fontSize: 11, color: "#f87171", textAlign: "center", marginBottom: 16, wordBreak: "break-word" }}>
            {errMsg || "Transaction failed."}
          </p>
        )}

        {/* Buttons */}
        <button
          onClick={() => void handlePay()}
          disabled={busy}
          style={{
            width: "100%", padding: "14px 0", marginBottom: 12,
            background: busy ? "rgba(86,164,203,0.3)" : "linear-gradient(135deg, #222f42, #56a4cb40)",
            border: "1.5px solid #56a4cb",
            borderRadius: 6, cursor: busy ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
            transition: "all 0.2s",
          }}
        >
          <span className="material-icons" style={{ fontSize: 18, color: "#fff" }}>
            {busy ? "hourglass_empty" : "payments"}
          </span>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#fff", textTransform: "uppercase", letterSpacing: 3 }}>
            {busy ? "Processing…" : "Pay 0.1 cUSD"}
          </span>
        </button>

        <button
          onClick={onSkip}
          disabled={busy}
          style={{
            width: "100%", background: "none", border: "none",
            cursor: busy ? "not-allowed" : "pointer",
            fontSize: 12, color: "#6b7280", letterSpacing: 1,
            textTransform: "uppercase", fontFamily: "inherit", padding: "8px 0",
          }}
        >
          Skip — Play for free
        </button>
      </div>
    </div>
  );
}
