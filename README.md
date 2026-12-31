# Masrofy (مصروفي)

**A personal-finance app for Egypt.** Masrofy turns *"where did my money go?"* into
**"here's what's safe to spend today"**, then shows every **chance** to grow or protect your money:
savings you're missing, good moments to buy gold or dollars, how a certificate's rate compares
with inflation, and market chances with honest odds.

> **Status: milestones 1–10 done; milestone 11 (polish) part 1 done.**
> - Everyday money: accounts, spending, budgets, bills, goals, debts, gam'eya and zakat.
> - **Opportunity engine:** it tests strategies on price history and shows market chances once
>   your emergency fund is full.
> - **Live data:** real prices (gold, silver and dollar from livepriceofgold.com; crypto and world
>   gold from Binance; 8 big EGX stocks and world silver from Yahoo Finance) and the news (Google News).
> - **What I own:** gold, silver, dollars, EGX stocks, crypto, certificates and funds, valued at
>   today's prices; buy from an account, sell all or part back into one.
> - **Price alerts:** "tell me when 21K gold drops below 5,300", shown on Home and in Chances.
> - **Your data:** download a copy (CSV or JSON) or delete the account for good; every screen says
>   when it can't load and offers *Try again*.
>
> Next: phone notifications and app-store builds.

---

## Contents
- [Screens](#screens)
- [Why Masrofy](#why-masrofy)
- [Features](#features)
- [How it fits together](#how-it-fits-together)
- [How the key numbers work](#how-the-key-numbers-work)
- [The opportunity engine](#the-opportunity-engine)
- [Data model](#data-model)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Running the worker](#running-the-worker)
- [Security and your data](#security-and-your-data)
- [Roadmap](#roadmap)
- [Working on this repo](#working-on-this-repo)
- [Documentation](#documentation)
- [Disclaimer](#disclaimer)

---

## Screens

Real screenshots from the app (web build, phone size). The data in them is made up for testing.

**The current look, "soft gradient"** (lavender page, white cards with soft shadows, purple gradient cards, smooth charts):

| Home | Spending | Goals | Accounts |
|:---:|:---:|:---:|:---:|
| <img src="docs/learn/images/design-soft-gradient/1-home.png" width="200" alt="Home: safe to spend card, purple total balance card, and a smooth chart of the last 7 days"> | <img src="docs/learn/images/design-soft-gradient/2-spending.png" width="200" alt="Spending: the month's total on a purple gradient card"> | <img src="docs/learn/images/design-soft-gradient/3-goals.png" width="200" alt="Goals: money put aside on a purple gradient card"> | <img src="docs/learn/images/design-soft-gradient/4-accounts.png" width="200" alt="Accounts: total balance on a purple gradient card"> |

Screens from earlier milestones (older look):

| Home | Spending | Budgets |
|:---:|:---:|:---:|
| <img src="docs/learn/images/milestone-7/1-home.png" width="230" alt="Home: safe to spend today, budget bar and the best chance"> | <img src="docs/learn/images/milestone-4/2-overview.png" width="230" alt="Spending by category"> | <img src="docs/learn/images/milestone-4/5-budgets.png" width="230" alt="Monthly budgets with limits"> |
| **Goals** | **Debt payoff plan** | **Inflation view** |
| <img src="docs/learn/images/milestone-5/1-goals.png" width="230" alt="Goals and sinking funds"> | <img src="docs/learn/images/milestone-5/7-plan-avalanche.png" width="230" alt="Debt payoff plan"> | <img src="docs/learn/images/milestone-5/8-inflation.png" width="230" alt="Real future costs after inflation"> |
| **Zakat** | **Personal chances** | **Market chance** |
| <img src="docs/learn/images/milestone-6/5-zakat.png" width="230" alt="Zakat estimate"> | <img src="docs/learn/images/milestone-7/2-chances.png" width="230" alt="Personal chances"> | <img src="docs/learn/images/milestone-8/3-market.png" width="230" alt="Market chance with odds"> |
| **Today's prices** | **What I own** | **Compare a certificate** |
| <img src="docs/learn/images/milestone-9/1-prices.png" width="230" alt="Today's gold, dollar and crypto prices"> | <img src="docs/learn/images/milestone-9/3-holdings.png" width="230" alt="Holdings valued at today's prices"> | <img src="docs/learn/images/milestone-9/4-compare.png" width="230" alt="Certificate vs inflation, gold and the dollar"> |
| **Add a fund** | **Sell part of it** | **Owned and sold** |
| <img src="docs/learn/images/milestone-9/5-fund-form.png" width="230" alt="Adding a fund paid from an account"> | <img src="docs/learn/images/milestone-9/6-sell.png" width="230" alt="Selling 5 g of gold into cash"> | <img src="docs/learn/images/milestone-9/7-holdings-sold.png" width="230" alt="What I own with the sold part and its gain"> |
| **Silver and EGX stocks** | **New price alert** | **Alert reached on Home** |
| <img src="docs/learn/images/milestone-10/1-prices.png" width="230" alt="Today's prices grouped: gold and silver, dollar and crypto, EGX stocks"> | <img src="docs/learn/images/milestone-10/3-new-alert.png" width="230" alt="New alert: 21K gold below a price"> | <img src="docs/learn/images/milestone-10/4-home-alert.png" width="230" alt="Home shows a reached price alert"> |
| **Can't load? Try again** | **My data** | **Delete the account** |
| <img src="docs/learn/images/milestone-11/1-offline.png" width="230" alt="A screen that couldn't load, with Try again"> | <img src="docs/learn/images/milestone-11/2-my-data.png" width="230" alt="Download a copy as CSV or JSON"> | <img src="docs/learn/images/milestone-11/3-delete-wrong-password.png" width="230" alt="Deleting the account needs the email and password">

More screenshots for each milestone are in [`docs/learn/images/`](docs/learn/images/).

## Why Masrofy

Banking apps show the past. Masrofy shows the future: how much you can spend today without
breaking next week, and what to do with the money left over.

It is built for everyday people in Egypt, for example:

| | Ahmed, 28 | Mona, 34 | Karim, 25 |
|---|---|---|---|
| Who | Employee in Cairo, salary on the 25th | Family budget, part of a **gam'eya** | Freelancer paid in **USD** |
| Wants | Know what's safe to spend, protect savings from inflation | Cover school fees, bills and installments; buy gold | Smooth irregular income, decide when to convert USD → EGP |

## Features

**Built so far**

| Area | What you can do |
|---|---|
| **Sign-in & onboarding** | Email + password (Google sign-in ready); first setup walks through income, bills, installments, emergency fund and a first goal. |
| **Home** | Safe to spend today, budget bar, upcoming bills, best chance, recent transactions, quick *Add expense*. |
| **Accounts & transactions** | Banks, cash, wallets; transfers and refunds; many currencies converted to EGP; net worth. |
| **Spending & budgets** | Spending by category and by day, search, monthly limits with alerts at 80% and over, subscriptions. |
| **Plan** | Incomes, bills (monthly or yearly), installments, gam'eya, debts with payoff plans (snowball / avalanche). |
| **Goals & funds** | Goals, sinking funds for yearly costs, real future cost after inflation. |
| **Zakat & giving** | Zakat estimate (nisab, gold, wealth, zakat day), payments, sadaqa this year. Opt-in. |
| **Personal chances** | Tips from your own money: emergency fund, overspending, idle cash, bills, subscriptions, gam'eya, zakat. |
| **Market chances** | Odds from tested strategies, gain after costs, a suggested amount from spare money, track record. |
| **Live prices & news** | Gold (24K, 21K), silver, US dollar, 8 EGX stocks, world gold and silver, Bitcoin, Ethereum; news headlines read as up or down. |
| **What I own** | Gold, silver, dollars, EGX stocks, crypto, bank certificates and funds valued at today's prices; counted in net worth and zakat. Pay from an account and sell all or part back into one (neither is spending nor income). "I bought it" on a market chance fills the form. |
| **Compare a certificate** | A bank rate vs your inflation figure, and what gold and the dollar did over the same time. |
| **Price alerts** | Above or below a number for any price followed (and 21K gold); shown on Home and in Chances. |
| **My data** | Transactions as a CSV spreadsheet (opens in Excel / Sheets), everything as JSON, delete the account and all its data. |

**Later:** phone notifications, bank SMS parsing, statement import, Arabic UI, family wallets,
receipt scan.

## How it fits together

```mermaid
flowchart LR
    subgraph Phone["📱 Mobile app (Expo)"]
        UI[Screens<br/>Home · Spending · Goals · Chances · More]
        Q[TanStack Query cache]
        UI --> Q
    end

    subgraph Server["🖥️ API (Node + Express)"]
        R[Routes<br/>auth · accounts · plan · zakat<br/>chances · invest · holdings]
        S[Services<br/>safe-to-spend · budgets · zakat<br/>ranker · holdings]
        R --> S
    end

    subgraph Worker["⚙️ Worker (every hour)"]
        P[Fetch prices]
        N[Fetch news]
        G[Make signals]
        O[Score old chances<br/>every 6 h]
    end

    DB[(PostgreSQL<br/>Prisma)]
    SH[[packages/shared<br/>zod schemas · money math]]

    Q -- HTTPS + JWT --> R
    S --> DB
    P --> DB
    N --> DB
    G --> DB
    O --> DB
    SH -.-> UI
    SH -.-> S

    LP[(livepriceofgold.com<br/>gold, silver & dollar)] --> P
    BN[(Binance<br/>crypto & world gold)] --> P
    YF[(Yahoo Finance<br/>EGX stocks & world silver)] --> P
    GN[(Google News<br/>headlines)] --> N
```

- **One shared package** holds the validation and the money math, so the phone and the server
  always agree (for example, the zakat and holdings values).
- **The worker** lives in `apps/api/src/worker/`. It uses the same database and runs on a timer
  (no queue needed yet).

### The app's screens

```mermaid
flowchart TB
    Start([Open app]) --> Auth{Signed in?}
    Auth -- no --> SignIn[Sign in / Register] --> Onb[Onboarding:<br/>income → bills → emergency fund → first goal]
    Auth -- yes --> Tabs
    Onb --> Tabs

    subgraph Tabs["Bottom tabs"]
        Home[🏠 Home]
        Spend[📊 Spending]
        Goals[🎯 Goals]
        Chances[💡 Chances]
        More[☰ More]
    end

    Home --> AddTx[Add expense / income]
    Spend --> Budgets[Budgets] & Subs[Subscriptions] & Search[Search]
    Goals --> Goal[Goal / sinking fund] & Debts[Debts & payoff plan] & Infl[Inflation view]
    Chances --> Personal[Personal chances] & Market[Market chances<br/>+ news + Why?] & Track[Track record]
    Chances --> Prices[Today's prices] & Compare[Compare a certificate] & Holdings[What I own]
    More --> Accounts[Accounts & net worth] & Plan[Plan: incomes, bills, gam'eya] & Zakat[Zakat & giving]
    More --> Holdings & InvestProfile[Invest profile] & Alerts[Price alerts]
    Chances --> Alerts
```

### Full code map

![Masrofy code map](docs/images/floorplan-masrofy.png)

An interactive map of the whole codebase, made with the [Floorplan](https://github.com/haydenschmitty/floorplan) skill: 288 files, 93 server addresses, and the outside services (Postgres, Google sign-in, Binance, Yahoo Finance, the gold price site, Google News). Every part, file and address has a plain-language name and one-line description, with three walk-through flows (safe to spend, add an expense, money chances) and a short tour.

To explore it, download [`docs/floorplan/masrofy-map.html`](docs/floorplan/masrofy-map.html) and open it in any browser. It is one file and needs no internet. To rebuild it after big changes, ask Claude to "update the floorplan" (the Floorplan skill is installed on the owner's computer).

## How the key numbers work

**Money** is always stored as an **integer in minor units plus a currency code**
(EGP → piasters, USD → cents). Floats never touch money.

**Safe to spend today**

```mermaid
flowchart LR
    I[Expected income<br/>this cycle] --> A
    B[Bills &<br/>installments] -->|minus| A
    G[Goal saves, reserves,<br/>gam'eya] -->|minus| A
    A[Monthly<br/>allowance] --> R
    V[Variable spending<br/>so far] -->|minus| R
    R[Remaining] --> D
    DD[Days until<br/>next pay day] -->|divide| D
    D[✅ Safe to spend today]
```

```
monthly_allowance   = expected income − bills & installments − goal saves, reserves, gam'eya
remaining           = monthly_allowance − variable spending so far this cycle
safe_to_spend_today = max(0, remaining / days until next pay day)
```
Example: 9,000 EGP left with 15 days to go → **600 EGP/day**.

**Safe to invest** is what's left after bills, goals and a full emergency fund. Market chances
only ever suggest amounts from this money.

**Net worth** = all accounts (converted to EGP) + what you own at today's prices.

**Zakat** (an estimate) = 2.5% of zakatable wealth (cash, gold, what you own, minus debts due),
once it is above the nisab (85 g of gold, 21K by default).

Full formulas: [`docs/PROJECT_PLAN.md` §3](docs/PROJECT_PLAN.md#3-core-calculations).

## The opportunity engine

The engine only shows a market chance when a strategy has **proved itself on years it was not
built on**, and only to people whose emergency fund is full.

```mermaid
flowchart TB
    subgraph Daily["Every hour (worker)"]
        P[Latest prices<br/>gold · dollar · crypto] --> F[Features<br/>trend, dips, volatility]
        NW[News headlines<br/>last 3 days] --> NT[News mood<br/>up − down / count]
    end

    subgraph Test["When you run npm run backtest"]
        H[Years of price history] --> WF[Walk-forward test:<br/>learn on the past,<br/>test on the next year]
        WF --> Q{Beats simply buying,<br/>after costs?}
        Q -- yes --> ON[Strategy ON]
        Q -- no --> OFF[Strategy OFF]
    end

    F --> SIG[Signal per asset<br/>odds of a gain in 21 days]
    ON --> SIG
    NT --> CL{Classify}
    SIG --> CL
    CL -- "odds high + news > 0.2" --> SB[STRONG BUY]
    CL -- "odds good + news ≥ 0" --> BUY[BUY]
    CL -- otherwise --> NONE[No chance]

    SB & BUY --> RK[Ranker<br/>safe-to-invest · your risk profile]
    RK --> CARD[💡 Market card<br/>odds · gain after costs · amount · news · Why?]
    CARD --> OUT[After 21 days:<br/>did it gain?] --> TR[📈 Track record]
```

- **Costs are always taken off** (gold workmanship, spreads, exchange fees) before a chance is shown.
- **News can only confirm or hold back** a chance; it never creates one on its own.
- **The track record shows every past chance**, wins and losses.

## Data model

The main tables (30 in total; reference tables such as currencies and categories are left out).

```mermaid
erDiagram
    User ||--o{ Account : has
    User ||--o{ Transaction : records
    User ||--o{ IncomeSource : earns
    User ||--o{ Bill : pays
    User ||--o{ Debt : owes
    User ||--o{ Gameya : joins
    User ||--o{ Goal : saves_for
    User ||--o{ SinkingFund : saves_for
    User ||--o{ Budget : limits
    User ||--o| ZakatProfile : sets
    User ||--o{ ZakatAsset : declares
    User ||--o{ ZakatPayment : pays
    User ||--o{ Holding : owns
    Holding ||--o{ Transaction : bought_and_sold_through
    User ||--o| InvestProfile : sets

    Account ||--o{ Transaction : holds
    Category ||--o{ Transaction : groups
    Goal ||--o{ SavingsContribution : gets
    SinkingFund ||--o{ SavingsContribution : gets
    Debt ||--o{ DebtPayment : gets
    Budget ||--o{ BudgetCategoryLimit : splits

    Asset ||--o{ AssetPrice : priced_daily
    Asset ||--o{ BacktestRun : tested
    Asset ||--o{ Opportunity : signals
    Strategy ||--o{ Opportunity : finds

    Holding {
        enum kind "gold, fx, crypto, certificate, fund"
        bigint costMinor
        int milligrams
        decimal quantity
        int rateBps
    }
    Transaction {
        bigint amountMinor
        string currency
        datetime occurredAt
    }
    Opportunity {
        string signal "BUY or STRONG_BUY"
        int pUpBps "odds of a gain"
        int netBps "gain after costs"
        int outcomeBps "filled after 21 days"
    }
```

`NewsItem` (headlines with an up / down / neutral tone) is linked to an asset by its symbol.

## Tech stack

| Layer | Choice |
|---|---|
| Mobile | Expo (React Native, TypeScript, Expo Router), TanStack Query, Zustand, react-hook-form + zod |
| API | Node + Express 5 + TypeScript, zod validation (shared package) |
| Database | PostgreSQL 16 + Prisma 7 |
| Auth | bcrypt + JWT (rotating refresh tokens), Google ID-token verification; tokens in SecureStore |
| Worker | Node + TypeScript on a timer (prices, news, signals, outcomes) |
| Data sources | livepriceofgold.com (gold, silver, USD/EGP), Binance public data (crypto, world gold), Yahoo Finance (EGX stocks, world silver; unofficial, personal use only), Google News RSS |
| Tests | Jest (mobile), Vitest + Supertest (API, worker, shared), Playwright for web checks |
| Tooling | npm workspaces monorepo, ESLint, Prettier, Docker Compose locally |

Language: **English first, RTL-ready.** Arabic will be added later without layout rework.
The app uses a light theme.

## Repository layout

```
masrofy-app/
├─ apps/
│  ├─ mobile/                # Expo app
│  │  └─ src/
│  │     ├─ app/             # Expo Router screens ((tabs), holdings, invest, zakat, …)
│  │     ├─ features/        # one folder per area: api hooks, cards, text helpers, tests
│  │     ├─ components/      # Screen, ListRow, Button, TextField, ChipSelect, …
│  │     ├─ theme/ i18n/ lib/
│  └─ api/                   # Express API
│     ├─ prisma/             # schema, migrations, seed
│     └─ src/
│        ├─ routes/          # HTTP endpoints
│        ├─ services/        # business logic
│        ├─ engine/          # features, strategies, backtest, odds, signal
│        ├─ worker/          # timer jobs + price and news sources
│        └─ cli/             # npm run ingest / backtest / prices
├─ packages/
│  └─ shared/                # zod schemas, types, money, zakat and holdings math
├─ docker-compose.yml        # PostgreSQL 16 (+ Redis, not used yet)
├─ .claude/skills/           # the arabic-report skill for Claude
├─ docs/
│  ├─ PROJECT_PLAN.md        # full product + technical plan
│  ├─ learn/                 # beginner guides in Arabic + screenshots
│  └─ reports/               # simple Arabic report after every task
└─ CLAUDE.md
```

## Getting started

You need **Node.js 22+**, **Docker**, and either the **Expo Go** app on your phone or an
iOS/Android simulator. Step-by-step instructions in Arabic:
[`docs/learn/how-to-run.md`](docs/learn/how-to-run.md).

1. Install all packages (app, API and shared, in one go):

   ```bash
   npm install
   ```

2. Start PostgreSQL:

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

5. Fetch today's prices and news (the first run also loads years of Binance and Yahoo history):

   ```bash
   npm run prices --workspace @masrofy/api
   ```

6. Test the strategies so the engine knows which ones to switch on:

   ```bash
   npm run backtest --workspace @masrofy/api
   ```

7. Run the API (http://localhost:4000/health should answer `ok`):

   ```bash
   npm run dev:api
   ```

8. In a second terminal, run the app (press `w` for web, `a` for Android, `i` for iOS):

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

## Running the worker

The worker keeps prices, news and chances fresh. Run it in its own terminal, next to the API:

```bash
npm run worker --workspace @masrofy/api
```

```mermaid
sequenceDiagram
    participant W as Worker
    participant S as Price & news sites
    participant DB as Database
    loop every 60 min
        W->>S: today's gold, silver, dollar, crypto, stock prices
        W->>DB: save prices
        W->>S: latest headlines
        W->>DB: save news + tone
        W->>DB: make today's signals (odds + news)
        W->>DB: mark price alerts that were reached
    end
    loop every 6 h
        W->>DB: chances older than 21 days → gained or not
    end
```

- It stops when you close the terminal. Local gold, silver and dollar history is built day by day,
  so days it's off are missing.
- Price alerts are checked after each price update, and again when the app opens the alerts.
  There are no phone notifications yet: the alert shows the next time the app is opened.
- Run `npm run backtest` again every week or two so strategies are re-tested on new prices.
- To keep it running all the time, it needs a server (a VPS or a host like Railway or Render).

## Security and your data

- Passwords are hashed with bcrypt; sign-in tokens are short-lived (15 min) and refresh tokens are
  stored hashed and rotated. On the phone, tokens live only in the secure store.
- Every request is checked against its owner: one user can't read, change or use another
  user's accounts, transactions, holdings, goals or alerts (tested in `apps/api/test/security.test.ts`).
- Limits: 20 sign-in tries per 15 minutes, 5 account-deletion tries and 10 exports per 15
  minutes, and a ceiling of 300 requests a minute per address. Bodies over 100 KB are refused.
- Helmet security headers; error answers never show internal details.
- **Export:** transactions as CSV (text that a spreadsheet would run as a formula is made plain)
  and everything as JSON, without passwords or tokens.
- **Delete:** the account and all of its data go for good, after the email (and the password,
  for password accounts) are typed again.

## Roadmap

```mermaid
flowchart LR
    M1[1 Scaffold ✅] --> M2[2 Money model ✅] --> M3[3 Onboarding +<br/>dashboard ✅] --> M4[4 Spending &<br/>budgets ✅]
    M4 --> M5[5 Goals, debts,<br/>inflation ✅] --> M6[6 Zakat ✅] --> M7[7 Personal<br/>chances ✅] --> M8[8 Engine core ✅]
    M8 --> M9[9 Prices, news,<br/>holdings ✅] --> M10[10 EGX stocks,<br/>silver, alerts ✅] --> M11[11 Polish &<br/>store builds ⏳]
```

1. ✅ **Scaffold:** monorepo, Docker, Prisma schema + seed, Express skeleton with auth, Expo shell with theme and navigation.
2. ✅ **Core money model:** accounts, multi-currency transactions, transfers, refunds, FX rates.
3. ✅ **Onboarding + dashboard:** incomes, bills, installments, gam'eya, emergency fund, first goal, safe-to-spend.
4. ✅ **Transactions, analytics, budgets, subscriptions:** spending by category and day, search, monthly budgets with alerts, upcoming bills, subscriptions.
5. ✅ **Goals, sinking funds, debt payoff, inflation view:** goal progress, yearly costs saved monthly, payments and payoff plans, real future costs.
6. ✅ **Zakat & giving:** zakat estimate (nisab, gold and other wealth, zakat day), payments, sadaqa this year.
7. ✅ **Personal chances:** tips from your own money in the Chances tab, best chance on Home.
8. ✅ **Opportunity engine core:** strategies, walk-forward backtests, worker, ranker, market chances in the feed, track record.
9. ✅ **Phase A assets:** real prices, news, holdings (gold, dollars, crypto, certificates, funds), buying and selling through accounts, certificate comparison.
10. ✅ **Phase B:** EGX stocks (8 big companies, last close), silver (999/925/800), in-app price alerts.
11. **Polish** (part 1 ✅): loading / error states with *Try again*, data export (CSV, JSON), account deletion, security checks.
    Still to do: phone notifications, app-store builds.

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

**Claude skills.** Only `arabic-report` (how to write the Arabic report) lives in this repo, in
`.claude/skills/`. The other skills (`rn-expo-standards`, `expense-domain`, `feature-workflow`,
`review-checklist`, `floorplan`) are kept on the owner's computer in `~/.claude/skills/`, not on GitHub.

## Documentation

- [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md): decisions, scope, data model, API, screens, design tokens, scenarios, opportunity engine, milestones.
- [`docs/learn/`](docs/learn/): beginner guides in Arabic, including [how to run](docs/learn/how-to-run.md).
- [`docs/reports/`](docs/reports/README.md): Arabic reports for every task (تقارير بالعربي).
- [`CLAUDE.md`](CLAUDE.md): rules Claude follows in this repo.

## Disclaimer

Masrofy's investment features are **information only**. They show odds and explanations, never
guarantees, and the app never executes trades or holds user funds. Prices are market prices from
public sources, not a bank or shop rate. Crypto features are opt-in and come with a regulatory and
Sharia notice. News comes from Google News for personal, non-commercial use; a public release
needs a licensed news source. Zakat figures are estimates; confirm them with a scholar.
