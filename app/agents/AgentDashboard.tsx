"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAccount, useSignMessage } from "wagmi";
import {
  getDeployStatus,
  listDeploysByOwner,
  playAgentMatch,
  startDeploy,
  stopDeploy,
  type DeployAgent,
  type DeployStatusResponse,
} from "../lib/goodagent-host";
import { signDeployControl } from "../lib/goodagent-auth";

function statusLabel(status: string): string {
  switch (status) {
    case "awaiting_vouch":
      return "Awaiting vouch";
    case "running":
      return "Running";
    case "paused":
      return "Paused";
    case "provisioning":
      return "Provisioning";
    case "failed":
      return "Failed";
    default:
      return status.replace(/_/g, " ");
  }
}

function actionOrderSkill(status: DeployStatusResponse | null) {
  return status?.skills?.find((s) => s.skillId.includes("actionorder")) ?? null;
}

export function AgentDashboard() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const [deploys, setDeploys] = useState<DeployAgent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<DeployStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastMatchId, setLastMatchId] = useState<string | null>(null);

  const selectedDeploy = useMemo(
    () => deploys.find((d) => d.id === selectedId) ?? deploys[0] ?? null,
    [deploys, selectedId],
  );

  const skill = actionOrderSkill(status);
  const stats = skill?.stats ?? null;
  const config = skill?.configuration ?? {};
  const isOwner =
    Boolean(address) &&
    status?.ownerWallet?.toLowerCase() === address?.toLowerCase();
  const online = status?.pm2?.online ?? status?.status === "running";
  const verified = Boolean(status?.verify?.valid && status?.verify?.agentProven);
  const provisioned = Boolean(status?.agentAddress);
  const canPlay = verified && provisioned;

  const refresh = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listDeploysByOwner(address);
      setDeploys(list);
      const activeId = selectedId ?? list[0]?.id ?? null;
      if (activeId) {
        setSelectedId(activeId);
        const full = await getDeployStatus(activeId);
        setStatus(full);
      } else {
        setStatus(null);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [address, selectedId]);

  useEffect(() => {
    if (!isConnected || !address) return;
    void refresh();
    const timer = setInterval(() => void refresh(), 8000);
    return () => clearInterval(timer);
  }, [address, isConnected, refresh]);

  const runControl = useCallback(
    async (action: "start" | "stop" | "play") => {
      if (!address || !selectedDeploy) return;
      setBusy(action);
      setError(null);
      setNotice(null);
      try {
        const auth = await signDeployControl(
          signMessageAsync,
          address,
          action === "play" ? "play" : action === "start" ? "resume" : "pause",
          selectedDeploy.id,
        );
        if (action === "start") {
          await startDeploy(selectedDeploy.id, auth);
          setNotice("Autopilot started — agent will grind House Boss matches.");
        } else if (action === "stop") {
          await stopDeploy(selectedDeploy.id, auth);
          setNotice("Autopilot paused.");
        } else {
          const play = await playAgentMatch(selectedDeploy.id, auth);
          setLastMatchId(play.matchId);
          const outcome = play.won ? "Won" : "Lost";
          setNotice(
            `${outcome} ${play.matchId} · ${play.playerRoundsWon ?? "?"}-${play.opponentRoundsWon ?? "?"} · ${play.pointsEarned ?? 0} pts`,
          );
        }
        await refresh();
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(null);
      }
    },
    [address, refresh, selectedDeploy, signMessageAsync],
  );

  if (!isConnected) {
    return (
      <div className="ao-dash-card">
        <p>Connect your wallet to view and control your House Boss agents.</p>
      </div>
    );
  }

  if (!deploys.length && !loading) {
    return (
      <div className="ao-dash-card">
        <p>No Action Order agents yet. Deploy one below to get started.</p>
      </div>
    );
  }

  return (
    <div className="ao-dash">
      {error ? <div className="ao-dash-alert ao-dash-alert-error">{error}</div> : null}
      {notice ? <div className="ao-dash-alert ao-dash-alert-ok">{notice}</div> : null}

      <div className="ao-dash-toolbar">
        {deploys.length > 1 ? (
          <select
            className="ao-dash-select"
            value={selectedDeploy?.id ?? ""}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {deploys.map((d) => (
              <option key={d.id} value={d.id}>
                {d.displayName}
              </option>
            ))}
          </select>
        ) : (
          <h2 className="ao-dash-agent-name">
            {selectedDeploy?.displayName ?? "Your agent"}
          </h2>
        )}
        <button
          type="button"
          className="ao-dash-btn ao-dash-btn-ghost"
          disabled={loading}
          onClick={() => void refresh()}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="ao-dash-grid">
        <div className="ao-dash-card">
          <p className="ao-dash-label">Status</p>
          <p className="ao-dash-value">{statusLabel(status?.status ?? "—")}</p>
          <p className="ao-dash-meta">
            {verified ? "Verified" : "Not verified"} ·{" "}
            {online ? "Online" : "Offline"}
            {!verified ? " · complete vouch below" : ""}
          </p>
        </div>
        <div className="ao-dash-card">
          <p className="ao-dash-label">Record</p>
          <p className="ao-dash-value">
            {stats ? `${stats.wins ?? 0}W · ${stats.losses ?? 0}L` : "—"}
          </p>
          <p className="ao-dash-meta">
            {stats?.matchesToday != null
              ? `${stats.matchesToday} matches today`
              : "No matches yet"}
          </p>
        </div>
        <div className="ao-dash-card">
          <p className="ao-dash-label">Loadout</p>
          <p className="ao-dash-value">{config.CHARACTER_ID ?? "riven"}</p>
          <p className="ao-dash-meta">
            {config.STRATEGY ?? "anti_strike"} · house diff{" "}
            {config.DIFFICULTY ?? "0"}
          </p>
        </div>
        <div className="ao-dash-card">
          <p className="ao-dash-label">Agent wallet</p>
          <p className="ao-dash-value ao-dash-mono">
            {status?.agentAddress
              ? `${status.agentAddress.slice(0, 6)}…${status.agentAddress.slice(-4)}`
              : "—"}
          </p>
        </div>
      </div>

      {isOwner ? (
        <div className="ao-dash-actions">
          <button
            type="button"
            className="ao-dash-btn ao-dash-btn-primary"
            disabled={!canPlay || busy !== null}
            title={
              !verified
                ? "Complete verify / vouch first"
                : !provisioned
                  ? "Agent wallet still provisioning"
                  : undefined
            }
            onClick={() => void runControl("play")}
          >
            {busy === "play" ? "Starting…" : "Play now"}
          </button>
          {online ? (
            <button
              type="button"
              className="ao-dash-btn"
              disabled={busy !== null}
              onClick={() => void runControl("stop")}
            >
              {busy === "stop" ? "Stopping…" : "Pause autopilot"}
            </button>
          ) : (
            <button
              type="button"
              className="ao-dash-btn"
              disabled={!verified || busy !== null}
              onClick={() => void runControl("start")}
            >
              {busy === "start" ? "Starting…" : "Start autopilot"}
            </button>
          )}
        </div>
      ) : null}

      {lastMatchId ? (
        <p className="ao-dash-meta ao-dash-last-match">
          Latest match: <code>{lastMatchId}</code>
        </p>
      ) : null}

      {stats?.summary ? (
        <p className="ao-dash-summary">{stats.summary}</p>
      ) : null}

      {stats?.matches?.length ? (
        <div className="ao-dash-history">
          <h3>Recent matches</h3>
          <ul>
            {stats.matches.slice(0, 8).map((m) => (
              <li key={m.matchId}>
                <span className={`ao-result ao-result-${m.result}`}>
                  {m.result}
                </span>
                <code>{m.matchId}</code>
                <span className="ao-dash-meta">
                  {new Date(m.at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
