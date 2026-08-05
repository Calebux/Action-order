"use client";

import Link from "next/link";
import { GoodAgentWidget } from "@goodagent/widget";
import "@goodagent/widget/styles.css";
import "./agents.css";
import { AgentDashboard } from "./AgentDashboard";
import {
  useGoodAgentWallet,
  useGoodAgentWidgetConfig,
} from "../lib/goodagent-wallet";

export default function AgentsPage() {
  const wallet = useGoodAgentWallet();
  const config = useGoodAgentWidgetConfig();

  return (
    <main className="ao-agents-page">
      <header className="ao-agents-header">
        <Link href="/" className="ao-agents-back">
          ← Back to game
        </Link>
        <div>
          <p className="ao-agents-kicker">Season 2 · Rise of the Agents</p>
          <h1>Deploy your House Boss agent</h1>
          <p className="ao-agents-sub">
            Connect your wallet, deploy a verified GoodAgent, and trigger House
            Boss matches from your dashboard.
          </p>
        </div>
      </header>

      <section className="ao-agents-section">
        <h2 className="ao-section-title">Agent dashboard</h2>
        <AgentDashboard />
      </section>

      <section className="ao-agents-section">
        <h2 className="ao-section-title">Deploy & verify</h2>
        <div className="ao-agents-widget">
          <GoodAgentWidget mode="onboard" wallet={wallet} config={config} />
        </div>
      </section>
    </main>
  );
}
