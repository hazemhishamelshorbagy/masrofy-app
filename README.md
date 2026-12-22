# Masrofy (مصروفي)

**A personal-finance app for Egypt.** Masrofy turns *"where did my money go?"* into
**"here's what's safe to spend today"**, then shows every **chance** to grow or protect your money:
savings you're missing, good moments to buy gold or dollars, better certificate rates, and stock and
crypto opportunities, all with honest odds.

> **Status: milestone 8 (opportunity engine core) done.** The engine studies price history,
> tests each strategy on years it wasn't built on, switches on only the ones that beat simply
> buying, and shows market chances in the Chances tab with odds, the gain after costs, a suggested
> amount from your spare money and the track record, once your emergency fund is full.
> Milestone 9 is mostly done: the app fetches real prices by itself (gold and dollar from
> livepriceofgold.com, crypto and world gold from Binance) and the news (Google News); you can
> record what you own (gold, dollars, crypto, certificates) and see it in your net worth and
> zakat, and compare a certificate's rate with inflation, gold and the dollar.

---

## Contents
- [Why Masrofy](#why-masrofy)
- [Features](#features)
- [How the key numbers work](#how-the-key-numbers-work)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Roadmap](#roadmap)
- [Working on this repo](#working-on-this-repo)
- [Documentation](#documentation)
- [Disclaimer](#disclaimer)

---

## Why Masrofy

Banking apps show the past. Masrofy shows the future: how much you can spend today without
breaking next week, and what to do with the money left over.

It is built for everyday people in Egypt, for example:

| | Ahmed, 28 | Mona, 34 | Karim, 25 |
|---|---|---|---|
| Who | Employee in Cairo, salary on the 25th | Family budget, part of a **gam'eya** | Freelancer paid in **USD** |
| Wants | Know what's safe to spend, protect savings from inflation | Cover school fees, bills and installments; buy gold | Smooth irregular income, decide when to convert USD → EGP |

## Features

**MVP (Phase 1)**
1. **Sign-in:** email + password and Google sign-in.
2. **Onboarding:** income(s) → bills & installments → emergency fund → first goal → live safe-to-spend preview.
3. **Home:** safe-to-spend hero, budget bar, zakat ring (optional), top 3 chances, recent transactions, quick *Add expense*.
4. **Accounts & transactions:** banks, cash, wallets, Binance; transfers and refunds; multiple currencies.
5. **Spending analytics & budgets:** per-category limits, alerts at 80% and on exceed.
6. **Goals, sinking funds, installments & debts, gam'eya.**
7. **Zakat & giving** (opt-in faith layer).
8. **Chances:** personal opportunities and market opportunities (gold, FX, certificates & funds, EGX stocks, crypto), holdings tracker, net worth.
9. **Settings:** income, bills, notifications, biometric/PIN, data export/delete.

**Phase 2:** bank/wallet SMS parsing, statement import, push notifications, AI assistant,
home-screen widget, Arabic UI, family/shared wallets, receipt scan.

Egypt-specific by design: EGP as the base currency, Egyptian bill templates (electricity, water,
gas, internet, mobile…), gam'eya, installment plans, gold prices for 21K/24K, and an inflation view
that shows *real* progress on goals.

## How the key numbers work

**Money** is always stored as an **integer in minor units plus a currency code**
(EGP → piasters, USD → cents, KWD → fils). Floats never touch money.

**Safe to spend today**
```
monthly_allowance   = expected income − bills & installments − goal saves, reserves, gam'eya
remaining           = monthly_allowance − variable spending so far this cycle
safe_to_spend_today = max(0, remaining / days until next pay day)
```
Example: 9,000 EGP left with 15 days to go → **600 EGP/day**.

**Chances** are ranked by odds from past similar cases and current news, and every one shows the
expected gain **after costs** (workmanship fees, spreads, brokerage, exchange fees) and after
inflation. Market chances only use money that is *safe to invest*, never bills, goals or the
emergency fund.

Full formulas, including zakat: [`docs/PROJECT_PLAN.md` §3](docs/PROJECT_PLAN.md#3-core-calculations).

## Tech stack

| Layer | Choice |
|---|---|
| Mobile | Expo (React Native, TypeScript, Expo Router), TanStack Query, Zustand, react-hook-form + zod |
| API | Node + Express + TypeScript, zod validation (shared package) |
| Database | PostgreSQL 16 + Prisma |
| Auth | bcrypt + JWT (rotating refresh tokens), Google ID-token verification |
| Worker | Node + TypeScript, BullMQ + Redis (prices, news, signals, alerts) |
| Tests | Jest + React Native Testing Library (mobile), Vitest + Supertest (API/worker) |
| Tooling | npm workspaces monorepo, ESLint, Prettier, Docker Compose locally |

Language: **English first, RTL-ready.** Arabic will be added later without layout rework.

## Repository layout

```
masrofy-app/
├─ apps/
│  ├─ mobile/          # Expo app (src/app = Expo Router screens, src/features, src/theme…)
│  └─ api/             # Express API (prisma/ schema + migrations + seed, src/routes, src/services)
├─ packages/
│  └─ shared/          # zod schemas, types, money helpers used by both app and API
├─ docker-compose.yml  # PostgreSQL 16 + Redis 7 for local development
├─ .claude/skills/     # working rules for Claude
├─ docs/
│  ├─ PROJECT_PLAN.md  # full product + technical plan
│  ├─ learn/           # beginner guides in Arabic
│  └─ reports/         # simple Arabic report after every task
└─ CLAUDE.md
```

The worker app (`apps/worker/`, for the opportunity engine) comes in a later milestone.

## Getting started

You need **Node.js 22+**, **Docker**, and either the **Expo Go** app on your phone or an
iOS/Android simulator. Step-by-step instructions in Arabic:
[`docs/learn/how-to-run.md`](docs/learn/how-to-run.md).

1. Install all packages (app, API and shared, in one go):

   ```bash
   npm install
   ```

2. Start PostgreSQL and Redis:

   ```bash
   npm run db:up
   ```

3. Create the API settings file, then put a long random value in `JWT_ACCESS_SECRET`:

   ```bash
   cp apps/api/.env.example apps/api/.env
   ```

4. Create the database tables and fill the reference data (currencies, categories, bill templates):

   ```bash
   npm run db:deploy --workspace @masrofy/api && npm run db:seed --workspace @masrofy/api
   ```

5. Run the API (http://localhost:4000/health should answer `ok`):

   ```bash
   npm run dev:api
   ```

6. In a second terminal, run the app (press `w` for web, `a` for Android, `i` for iOS):

   ```bash
   cp apps/mobile/.env.example apps/mobile/.env
   ```

   ```bash
   npm run dev:mobile
   ```

Checks that must pass before every commit:

```bash
npm run typecheck && npm run lint && npm test
```

The API tests need PostgreSQL running and a `masrofy_test` database. Create it once with:

```bash
docker compose exec postgres createdb -U masrofy masrofy_test
```

## Roadmap

1. ✅ **Scaffold:** monorepo, Docker (Postgres + Redis), Prisma schema + seed, Express skeleton with auth, Expo shell with theme and navigation.
2. ✅ **Core money model:** accounts, multi-currency transactions, transfers, refunds, FX rates.
3. ✅ **Onboarding + dashboard:** incomes, bills, installments, gam'eya, emergency fund, first goal, safe-to-spend.
4. ✅ **Transactions, analytics, budgets, subscriptions:** spending by category and day, search, monthly budgets with alerts, upcoming bills, subscriptions.
5. ✅ **Goals, sinking funds, debt payoff, inflation view:** goal progress, yearly costs saved monthly, payments and payoff plans, real future costs.
6. ✅ **Zakat & giving:** zakat estimate (nisab, gold and other wealth, zakat day), payments, sadaqa this year.
7. ✅ **Personal chances:** tips from your own money in the Chances tab, best chance on Home.
8. ✅ **Opportunity engine core:** strategies, walk-forward backtests, worker, ranker, market chances in the feed, track record.
9. 🟡 **Phase A assets:** ✅ real prices, news, holdings, certificate comparison; next funds and conversions.
10. **Phase B:** EGX stocks, silver, watchlist alerts.
11. **Polish:** empty/loading/error states, security, export/delete, app-store builds.

Open questions are listed in [`docs/PROJECT_PLAN.md` §13](docs/PROJECT_PLAN.md#13-remaining-open-questions).

## Working on this repo

**Branches.** `main` is the main branch. Every change goes on its own branch with one of these
prefixes, then a pull request into `main`:

| Prefix | Use for | Example |
|---|---|---|
| `feature/` | New functionality | `feature/add-expense-screen` |
| `fixbug/` | Bug fixes | `fixbug/budget-total` |
| `chore/` | Setup, tooling, docs | `chore/readme` |

**Arabic report.** After every task, a short, simple Arabic report goes in `docs/reports/`
and is listed in [`docs/reports/README.md`](docs/reports/README.md).

**Claude skills.** Claude Code follows the skills in `.claude/skills/`:

| Skill | What it covers |
|---|---|
| `rn-expo-standards` | Mobile code conventions: layout, styling, state, forms, RTL, i18n |
| `expense-domain` | Money in minor units, currencies, transactions, categories, periods, budgets |
| `feature-workflow` | Plan → logic → UI → verify → review → Arabic report → commit |
| `review-checklist` | Checks before a change is called done |
| `arabic-report` | How to write the Arabic report |

## Documentation

- [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md): decisions, scope, data model, API, screens, design tokens, scenarios, opportunity engine, milestones.
- [`docs/reports/`](docs/reports/README.md): Arabic reports for every task (تقارير بالعربي).
- [`CLAUDE.md`](CLAUDE.md): rules Claude follows in this repo.

## Disclaimer

Masrofy's investment features are **information only**. They show odds and explanations, never
guarantees, and the app never executes trades or holds user funds. FX suggestions use official
bank/CBE rates only. Crypto features are opt-in and come with a regulatory and Sharia notice.
Zakat figures are estimates; confirm them with a scholar.
