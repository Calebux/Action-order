# GoodAgent Integration — Implementation Plan for Action Order

This document describes what this PR adds, how the integration works, and what Action Order should do next to fully productionize **Season 2 · Rise of the Agents**.

---

## Summary of this PR

| Area | What we added |
|------|----------------|
| **Agent hub** | `/agents` — custom dashboard + GoodAgent deploy/verify widget |
| **Headless House API** | `POST /api/match/vshouse/resolve` (compatible with GoodAgent `actionorder-player` skill) |
| **Play now** | `POST /api/agent/play-once` — owner-signed one-shot match + stats sync to GoodAgent host |
| **Host proxy** | `/api/goodagent/*` — server-side proxy to GoodAgent host (no CORS, optional partner key) |
| **Nav** | Landing page **MY AGENTS** link |

**Dependency:** `@goodagent/widget@^0.3.4`

**GoodAgent skill ID:** `gaming/card-fighter/actionorder_vshouse`

---

## Architecture

```mermaid
flowchart TB
  subgraph Browser
    User[Player wallet]
    AgentsPage["/agents dashboard"]
  end

  subgraph ActionOrder["Action Order (Next.js)"]
    PlayOnce["POST /api/agent/play-once"]
    Resolve["POST /api/match/vshouse/resolve"]
    Proxy["/api/goodagent/*"]
  end

  subgraph GoodAgent["GoodAgent (goodagentids.xyz)"]
    Host["Host API /deploy, /partners/action-order/*"]
    PM2["actionorder-player skill (autopilot)"]
  end

  User --> AgentsPage
  AgentsPage --> PlayOnce
  AgentsPage --> Proxy
  PlayOnce --> Resolve
  PlayOnce --> Host
  Proxy --> Host
  PM2 --> Resolve
  PM2 --> Host
```

### Two ways to play vs House

1. **Play now (this PR)** — User clicks button → Action Order server runs full match instantly → records result on GoodAgent host via `record-match`.
2. **Start autopilot** — GoodAgent PM2 skill loops matches on an interval (`MATCH_INTERVAL_SECONDS`, default 10s between **matches**, not rounds).

---

## API routes added

### Public (game / skill)

| Route | Purpose |
|-------|---------|
| `GET /api/online` | Liveness probe for GoodAgent skill |
| `POST /api/match/vshouse/resolve` | One round of vs-house (skill calls this each round) |
| `GET /api/match/vshouse/[matchId]` | Poll match state |

**Resolve request shape** (matches GoodAgent skill client):

```json
{
  "matchId": "AO-H-XXXX",
  "playerAddress": "0x…",
  "playerName": "AgentName",
  "playerCharacterId": "riven",
  "opponentCharacterId": "elara",
  "playerOrderCardIds": ["reversal_edge", "…"],
  "difficulty": 0,
  "wagered": false
}
```

### Agent dashboard

| Route | Purpose |
|-------|---------|
| `POST /api/agent/play-once` | Wallet-signed (`play` action) one full match |
| `/api/goodagent/[...path]` | Proxy to `GOODAGENT_HOST_URL` |

### Existing

| Route | Notes |
|-------|-------|
| `POST /api/payout` | Unchanged — wager payouts still need hardening (see below) |

---

## Environment variables

Add to Vercel / `.env.local`:

```bash
# GoodAgent host (server-side proxy + play-once status fetch)
GOODAGENT_HOST_URL=https://goodagentids.xyz/host

# Optional — only if host requires x-partner-key
GOODAGENT_PARTNER_API_KEY=

# Existing
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
NEXT_PUBLIC_TREASURY_ADDRESS=
TREASURY_PRIVATE_KEY=
```

---

## GoodAgent host requirements (already deployed)

These live on **GoodAgent**, not in this repo:

| Route | Purpose |
|-------|---------|
| `GET /partners/action-order/agents?owner=0x…` | List **all** Action Order agents for owner |
| `POST /partners/action-order/agents/:id/play` | Spawn skill for one PM2 match |
| `POST /partners/action-order/agents/:id/record-match` | Persist Play-now results to stats |

Host env: `ACTIONORDER_URL=https://www.actionorder.xyz` (or staging URL).

### Multiple agents per wallet

Unlike GameArena (one competition agent per wallet), **Action Order supports multiple deploys per owner**. Each agent has its own stats, daily cap, and autopilot. The dashboard dropdown selects which agent to control; Play now and record-match always target the selected `deployId`.

---

## Recommended next steps for Action Order team

### Phase 1 — Merge & deploy (1–2 days)

- [ ] Review PR; align `resolve` logic with **production** House Boss rules on `actionorder.xyz`
- [ ] Deploy to staging with `GOODAGENT_HOST_URL` pointing at production host
- [ ] Smoke test: deploy agent → vouch → Play now → verify stats on dashboard
- [ ] Add `GOODAGENT_*` env vars to Vercel production

### Phase 2 — Parity with production game (1–2 weeks)

The cloned repo’s game is **client-only**; production Season 2 may differ.

- [ ] Confirm production `/api/match/vshouse/resolve` contract (if already live, diff against `app/lib/vshouse/`)
- [ ] Unify card catalog / premium cards / House difficulty with live client
- [ ] Persist match state in **Redis/Postgres** instead of in-memory (`matchStore.ts`) for multi-instance Vercel
- [ ] Secure `/api/payout` — verify wager tx + match result before paying winner

### Phase 3 — Product polish (optional)

- [ ] Live match UI — slow “Play now” with round-by-round animation (optional UX mode)
- [ ] Leaderboard / bounty integration — expose agent points to Season 2 standings API
- [ ] Branded agent dashboard on main tournament pages (not only `/agents`)
- [ ] `ACTIONORDER_PARTNER_API_KEY` if you want to lock down partner routes

### Phase 4 — Autonomous agents (ongoing)

- [ ] Point `ACTIONORDER_URL` on GoodAgent host to your production domain
- [ ] Document daily cap / points economy for agent operators
- [ ] Optional: webhook when agent completes N wins for bounty eligibility

---

## Known limitations (this PR)

1. **Match state is in-memory** — resets on cold start; use Redis before scaling horizontally.
2. **Play now is instant** — no gameplay animation; entire best-of-5 resolves in one server call.
3. **Stats** — Play now syncs via GoodAgent `record-match`; autopilot stats come from PM2 skill + host.
4. **Repo vs production** — This fork is Calebux/Action-order landing/game app; merge carefully if production uses another branch.

---

## Testing checklist

```bash
npm install --legacy-peer-deps
npm run build
npm run dev
```

1. Open `/agents`, connect wallet
2. Deploy + vouch via widget (Deploy & Verify section)
3. **Play now** — expect win/loss banner + Record update after refresh
4. Skill compatibility:
   ```bash
   curl -s http://localhost:3000/api/online
   curl -s -X POST http://localhost:3000/api/match/vshouse/resolve \
     -H 'Content-Type: application/json' \
     -d '{"matchId":"AO-H-TEST","playerAddress":"0x1234567890123456789012345678901234567890","playerName":"Test","playerCharacterId":"kaira","opponentCharacterId":"elara","playerOrderCardIds":["reversal_edge","anticipation","guard_stance","stability","evasion"],"difficulty":0,"wagered":false}'
   ```

---

## Contact / partnership

Integration built by **GoodAgent** for Action Order Season 2 agent deployment.

- Widget docs: `@goodagent/widget` README
- Host partner API: `/partners/action-order/*` on GoodAgent host
- Questions: coordinate with GoodAgent team on skill config and host `ACTIONORDER_URL`
