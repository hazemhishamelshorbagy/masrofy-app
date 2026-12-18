# Masrofy — Project Plan

Reference: *Masroofi* UX/UI case study (PDF, 23 slides). This plan treats the deck as a
product reference and adapts it to a **standalone** mobile app built with
React Native + Node/Express + PostgreSQL.

---

## 1. The product in one line

Turn "where did my money go?" into **"here's what's safe to spend today"**, while keeping
goals (travel, Hajj, wedding, car, send‑home) and zakat on track automatically.

**Core insight:** banking apps show the past (a list of transactions). Masrofy shows the
future (one number you can act on today).

### Personas (from the deck)
| | Yousef, 27 (primary) | Maria, 30 (secondary) |
|---|---|---|
| Who | Salaried professional, ~1,400 KWD/mo, mobile-first | Expat nurse, ~500 KWD/mo, remits home every payday |
| Wants | Know where money goes *before* payday, save for travel + Hajj, pay zakat correctly | Protect the amount sent home first, tight control of daily spend, avoid riba/fees |
| Pain | Impulse spend, statements give no insight, no single "safe to spend" view | Every dinar is spoken for, juggles remittance app + bank |

---

## 2. Key difference from the deck: we are not inside a bank

The deck assumes Masroofi lives inside a bank app with native account data (salary and bills
are *auto-detected*). As a standalone app we have no bank feed, so:

| Deck feature | Our MVP version | Later |
|---|---|---|
| Salary auto-detected | User enters salary + pay day in onboarding (one screen, prefilled suggestion) | Detect from recurring income transactions; bank/open-banking import |
| Bills auto-found | User picks from common bill templates (Rent, Electricity & Water, Telecom, …) and toggles them on | Detect recurring charges from transactions (same merchant, ~same amount, ~same interval) |
| Transactions auto-categorised | Quick manual add (amount → category → done) + merchant→category memory | CSV import, SMS parsing (Android), receipt scan |
| Halal/riba flags on transactions | Optional user tag / merchant list | Rules engine |
| Msa3ed AI nudges (Phase 2) | Rule-based alerts (80% budget, overspend pace) | LLM assistant — **our own name**, not Boubyan's "Msa3ed" |

> Branding: the deck is a Boubyan Bank assessment. We must not use Boubyan's name, logo or
> the "Msa3ed" assistant name. We keep the *visual language* (red + ink, Poppins, cards) only.

---

## 3. Core calculations

All money is stored as **integer fils** (`BIGINT`, 1 KWD = 1000 fils) — KWD has 3 decimals
and floats must never touch balances.

### Safe to spend
```
monthly_allowance  = income − Σ active fixed bills − Σ goal auto-saves (this cycle)
spent_this_cycle   = Σ variable expenses since cycle start (excluding bills & goal transfers)
remaining          = monthly_allowance − spent_this_cycle
days_left          = days from today to next pay day (inclusive of today, ≥ 1)
safe_to_spend_today = max(0, remaining / days_left)
```
Deck example: allowance 420 KWD, 15 days left → ~28 KWD/day.

- A "cycle" runs pay day → next pay day (not calendar month), because that is when money
  actually arrives.
- Rule from the Goals screen: *if safe-to-spend drops below a floor (e.g. 10 KWD/day),
  auto-saves pause* for that cycle and the user is told.

### Monthly budget
- Optional total limit + optional per-category limits.
- Notify at 80% and on exceed (user toggles).

### Zakat readiness
```
nisab              = 85 g gold × gold price per gram (user-set or fetched; Hanafi/gold standard)
zakatable_balance  = account balance (user-entered) + other assets (gold, cash, …) − debts due
eligible           = zakatable_balance ≥ nisab held for one lunar year (hawl, ~354 days)
zakat_due          = 2.5% × zakatable_balance
readiness %        = progress through the hawl (days held above nisab / 354)
```
- Show "Lunar year resets: <date>" and months left.
- Faith layer is **opt-in** (deck assumption): a toggle in settings hides zakat/halal UI.
- Disclaimer: calculation is an estimate; users should confirm with a scholar.

---

## 4. Scope

### MVP (Phase 1)
1. **Auth** — email + password (JWT access + refresh), profile, currency fixed to KWD.
2. **Onboarding (3 steps)** — salary + pay day → regular bills → first goal (+ auto-save toggle,
   shows resulting daily safe-to-spend live).
3. **Home** — Safe-to-Spend hero card (today / month allowance / days left), monthly budget bar,
   zakat readiness ring, shortcuts (Spending insights, Goals), recent transactions, Add expense.
4. **Transactions** — list, detail (note, change category, delete), quick Add Expense.
5. **Spending analytics** — month picker, total spent vs last month, category breakdown vs budget.
6. **Set budget** — total + per-category limits, notification toggles.
7. **Goals** — list (total saved, monthly auto-save), goal detail (progress + history),
   create goal (type, target, date → suggested monthly amount), manual contribution.
8. **Zakat & Giving** — readiness ring, zakatable balance vs nisab, calculate sheet
   (add gold/other assets), result, mark as paid; sadaqah: one-off donation log, monthly sadaqah.
9. **Settings** — salary/pay day, bills, faith layer on/off, notification prefs, logout.

Also in MVP: the general-finance scenarios in **section 10** (multiple accounts, irregular
income, debts, sinking funds, emergency fund, multi-currency) and the **Opportunity engine in
section 11**: personal opportunities for every user, plus market chances starting with gold,
silver and currencies (history + news analysis, ranked "Chances" feed, holdings tracker).
More asset classes follow in later phases.

### Phase 2
- Recurring-charge detection, CSV import, Android SMS parsing.
- Push notifications (Expo Notifications) for budget alerts and pay day.
- AI coach: "dining 18% faster than usual", month-end forecast, "set aside 35 KD/mo for zakat".
- Home-screen widget showing safe-to-spend.
- Arabic + RTL.

---

## 5. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Mobile | **Expo (React Native) + TypeScript**, Expo Router | Fastest RN setup, OTA updates, easy device testing with Expo Go |
| Data fetching | TanStack Query | Caching, refetch, optimistic updates |
| Local state | Zustand | Small (auth token, onboarding draft) |
| Forms | react-hook-form + zod | Same zod schemas as the API |
| Charts/rings | react-native-svg | Zakat ring, progress bars |
| Secure storage | expo-secure-store | Refresh token |
| API | **Node + Express + TypeScript** | As requested |
| Validation | zod (shared package) | One schema for client + server |
| DB access | **Prisma** + migrations | Typed queries, easy migrations (Knex is the alternative) |
| DB | **PostgreSQL 16** (Docker Compose locally) | As requested |
| Auth | bcrypt + JWT (short access, rotating refresh stored hashed in DB) | |
| Tests | Vitest + Supertest (API), Jest + RN Testing Library (mobile) | |
| Tooling | npm workspaces monorepo, ESLint, Prettier | |

### Repo layout
```
masrofy-app/
├─ apps/
│  ├─ mobile/          # Expo app
│  │  └─ app/          # Expo Router screens: (auth)/, (onboarding)/, (tabs)/…
│  └─ api/             # Express API
│     ├─ prisma/       # schema.prisma, migrations, seed
│     └─ src/          # routes/, services/ (safeToSpend, zakat, budget), middleware/
├─ packages/
│  └─ shared/          # zod schemas, types, money helpers (fils <-> KWD)
├─ docker-compose.yml  # postgres
└─ docs/
```

---

## 6. Data model (PostgreSQL)

```
users            id, email, password_hash, name, faith_layer_enabled, created_at
refresh_tokens   id, user_id, token_hash, expires_at, revoked_at
income_profiles  id, user_id, amount_fils, pay_day (1–31), source ('manual'|'detected')
categories       id, user_id NULL (NULL = system default), name, icon, kind ('expense'|'bill')
bills            id, user_id, name, amount_fils, frequency ('monthly'|'bimonthly'|…),
                 due_day, category_id, is_active
transactions     id, user_id, amount_fils, type ('expense'|'income'|'goal_transfer'|'bill'),
                 category_id, merchant, note, occurred_at, source ('manual'|'import'),
                 halal_flag NULL, created_at
budgets          id, user_id, period_start (cycle start), total_limit_fils NULL,
                 notify_80, notify_exceed
budget_category_limits  budget_id, category_id, limit_fils
goals            id, user_id, type ('travel'|'hajj'|'wedding'|'send_home'|'car'|'other'),
                 name, target_fils, target_date, auto_save_fils NULL, is_active
goal_contributions id, goal_id, amount_fils, occurred_at, source ('auto'|'manual')
zakat_profiles   user_id, gold_price_per_gram_fils, hawl_start_date, madhab ('hanafi')
zakat_assets     id, user_id, kind ('cash'|'bank'|'gold'|'other'), label, value_fils
zakat_payments   id, user_id, amount_fils, paid_at, recipient
donations        id, user_id, amount_fils, recipient, recurring ('none'|'monthly'), occurred_at
```
Indexes: `transactions(user_id, occurred_at DESC)`, `goal_contributions(goal_id)`.

---

## 7. API (REST, `/api/v1`)

```
POST   /auth/register | /auth/login | /auth/refresh | /auth/logout
GET    /me                         PATCH /me

PUT    /income                     # salary + pay day
GET    /bills   POST /bills   PATCH /bills/:id   DELETE /bills/:id
GET    /bills/templates            # Rent, Electricity & Water, Telecom, …

GET    /dashboard                  # safe-to-spend today, allowance, days left,
                                   # budget % used, zakat summary, 5 recent txns
GET    /transactions?from&to&category&cursor
POST   /transactions   GET/PATCH/DELETE /transactions/:id

GET    /analytics/spending?month=2026-06   # total, vs last month %, per-category vs limit
GET    /budgets/current   PUT /budgets/current

GET    /goals   POST /goals   GET/PATCH/DELETE /goals/:id
POST   /goals/:id/contributions

GET    /zakat                      # readiness %, zakatable, nisab, hawl reset date
PUT    /zakat/profile   CRUD /zakat/assets
POST   /zakat/calculate            # → estimated due
POST   /zakat/payments
GET    /donations   POST /donations

POST   /onboarding/complete        # salary + bills + first goal in one transaction
```

---

## 8. Screens → deck reference

| Screen | Deck slide |
|---|---|
| Onboarding 1/3 Salary, 2/3 Bills, 3/3 First goal | 17 |
| Home (Safe to Spend hub) | 18 |
| Spending Analytics, Set Budget, Goals, Zakat & Giving, Calculate Zakat sheet | 19 |
| Transaction Detail, Add Expense | 14 (wireframes) |
| User flow / navigation | 12 |

Navigation: bottom tabs **Home · Spending · Goals · Giving**, plus a floating "Add expense".

---

## 9. Design tokens (from the deck's design system, slide 16)

- **Font:** Poppins (Display 40/32, H1 28, H2 22, H3 18, H4 16, Body 16/14, Label 13/12, Caption 11)
- **Colors:** primary-500 brand red `#D42638` · ink-900 `#222222` · 8-step ink scale ·
  semantic green `#16A34A`, orange `#D97706`, red `#DC2626`, blue `#2563EB`, gold `#C9A24A`
  (zakat) · surfaces white → `#F5F4F2` → `#EBEAE8`
- **Hero cards:** deep red gradient (`#8E1F2E → #5A1520`) with white text
- **Spacing:** 4px base (4, 8, 12, 16, 20, 24, 32, 40, 48, 64)
- **Radius:** 12 buttons, 16 cards, full for chips/avatars
- **Components:** Button (primary ink, outline, text, destructive red), Input, Toggle, Card,
  ProgressBar, Ring, Chip, ListItem

Exact hex values are eyeballed from the PDF; replace with Figma values if available.

---

## 10. Missing scenarios: a finance system for *any* person

The deck covers one happy path: a single salaried customer, one bank account, monthly bills.
A real personal-finance app has to handle all of the cases below. Each is tagged **MVP** or **P2**.

### 10.1 Who the user is
| Scenario | What the app must do | |
|---|---|---|
| Salaried, fixed pay day | Current design | MVP |
| **Irregular income** (freelancer, commission, driver, small business) | No fixed pay day. Cycle = calendar month; allowance is based on a *conservative baseline* (e.g. lowest of last 3 months' income) and recalculated whenever income arrives | MVP |
| **Multiple incomes** (salary + side job + rent received) | `income_sources` table, each with its own amount/frequency/day | MVP |
| **No income this month** (job loss, unpaid leave, delayed salary) | Safe-to-spend switches to "runway mode": days your savings/emergency fund last at current spend | MVP |
| Student / allowance from family | Same as irregular income, small amounts | MVP |
| Household / family (shared expenses, spouse) | Shared wallets with members and per-member spend | P2 |

### 10.2 Where money lives
| Scenario | What the app must do | |
|---|---|---|
| **Multiple accounts / wallets** (bank A, bank B, cash, credit card, e-wallet) | `accounts` table; every transaction belongs to an account; balance per account | MVP |
| **Transfers between own accounts** | Transaction type `transfer` — never counted as spending or income | MVP |
| **Credit card** | Spending counts when it happens (not when the card is paid); card bill payment is a transfer; show outstanding balance + due date | MVP |
| **Cash spending** | Cash wallet, quick add | MVP |
| **Multi-currency** (expats sending home in EGP, INR, PHP; travel spend in USD/EUR) | Store original amount + currency + FX rate at time of transaction; reporting in base currency (KWD) | MVP for remittance, P2 for full |
| Refunds / reversals | Transaction type `refund` linked to the original; reduces category spend | MVP |
| Split bill with friends / "they owe me" | IOU records, settle later | P2 |

### 10.3 What money goes to
| Scenario | What the app must do | |
|---|---|---|
| **Debts & loans** (personal loan, car loan, installments, BNPL) | `debts` table: principal, remaining, monthly instalment, end date. Instalment is a fixed commitment in safe-to-spend. Payoff progress screen | MVP |
| **Non-monthly bills** (every 2 months, quarterly, yearly: insurance, school fees, residency renewal, car registration) | "Sinking funds": the yearly amount is divided per month and reserved automatically, so the month it's due isn't a shock | MVP |
| **Subscriptions** | Recurring bills with a "subscriptions" view, total per month, renewal reminders | MVP |
| **Emergency fund** | Built-in goal suggested at onboarding (target = 3–6 months of essential spend). Protected: investment suggestions never use it | MVP |
| **Seasonal spikes** (Ramadan, Eid, summer travel, back to school, wedding season) | Seasonal goals pre-filled with a date; "Ramadan is in 6 weeks, last year you spent X" | P2 |
| Remittance / send home (Maria) | "Send home" goal is reserved *first*, before anything else, in its own currency | MVP |

### 10.4 Edge cases in the safe-to-spend number
| Scenario | Behaviour |
|---|---|
| User overspent → remaining < 0 | Show 0 today + "you're X KWD over; tomorrow's allowance is reduced to Y" (spread the deficit over days left) |
| Last day of the cycle | days_left = 1, never divide by zero |
| Pay day falls on 31st / weekend / holiday | Use last valid day of the month; allow "paid early on Thursday" setting |
| Salary arrives late | Cycle doesn't roll over until the income is actually recorded (or the user confirms) |
| Big one-off expense (car repair) | Option to "spread over N months" or pay from emergency fund instead of breaking today's number |
| Mid-month onboarding | First cycle starts today with the user's current balance, not the full salary |

### 10.5 Product-wide
| Scenario | |
|---|---|
| Net worth screen (assets − debts, including gold holdings) | MVP |
| Monthly report + export (PDF/CSV) | P2 |
| Notifications: bill due, pay day, budget 80%/100%, goal reached, investment signal | MVP (local) / P2 (push) |
| Offline add-expense, sync later | P2 |
| Arabic + RTL | P2 (design for it from day one: no hard-coded left/right) |
| Security: biometric lock, PIN, hide amounts toggle | MVP |
| Privacy: export my data, delete my account | MVP |
| Backup / multi-device sync | MVP (server is source of truth) |

---

## 11. Opportunity engine: analyse *all* chances

### 11.1 The idea
The system scans **every opportunity it can measure**, across many assets and many kinds of
patterns, and also inside the user's own spending. Each day it produces one ranked list:
"Your best chances today", each with odds, expected gain after costs, risk and a plain
explanation. Gold (below) is the worked example of how one opportunity is found; sections
11.3–11.6 show how the same method covers everything else.

**Worked example — gold:** the system watches the gold price every day. When the price is **lower than usual** (e.g. below
last month), it asks two questions:

1. **History:** "The last N times gold looked like this, what happened over the next 30 days?"
2. **News:** "Is today's news pushing gold up or down?"

If both point up, and the expected gain is bigger than the cost of buying and selling, the user
gets an **opportunity alert**: *buy now, consider selling in ~1 month*. The user can then track
the gold they bought, and the app tells them when the target is reached or the month is over.

### 11.2 Things we must be honest about (built into the design)
- **Nobody can know that gold *will* go up.** The system gives a *probability* based on history
  and news, never a promise. The UI must say "in 18 of 25 similar past cases gold rose", not
  "gold will rise".
- **The buy/sell spread can eat the profit.** Retail gold in Kuwait is sold above spot and bought
  back below it (plus making charges on jewellery). A 3% expected rise is a loss if the round
  trip costs 4%. Every signal is shown **after** costs. Bullion bars/coins have much lower spread
  than jewellery; the app recommends bullion for this use case.
- **Only invest spare money.** Signals are only shown when the user has an emergency fund in
  place, and the suggested amount comes from "safe to invest" money (section 11.9), never from
  bills, goals or the emergency fund.
- **Regulation.** Giving personalised investment advice is regulated (in Kuwait: the Capital
  Markets Authority). Until there is a licensed partner, the feature is positioned as
  **market information and education**, with a clear disclaimer, and the app never executes trades.
- **Sharia (faith layer on).** Gold must be bought and delivered on the spot (hand to hand), with
  no deferred delivery or credit purchase. The app shows this note and only tracks physical/
  allocated gold the user actually owns.
- **More scanning = more false alarms.** Testing hundreds of patterns on thousands of assets
  will always find some that "worked" by luck. Every strategy is validated on data it was not
  built on (out-of-sample / walk-forward), and only strategies that survive are switched on.
- **Backtest before launch.** The signal is tested on years of past data; the real hit rate is
  shown in the app ("this signal was right 61% of the time over 2015–2025"). If the backtest
  shows no edge after costs, we don't ship the signal.

### 11.3 What "all chances" covers

**A. Asset classes (the market universe)** — each is a plugin with its own price feed, cost
model, trading hours and Sharia rule.

| Asset class | Examples | Typical chance | Main cost to beat | |
|---|---|---|---|---|
| Precious metals | Gold, silver, platinum | Dip below normal, seasonal demand, safe-haven news | Dealer buy/sell spread, making charge | Phase A |
| **Currencies (FX)** | KWD→EGP, INR, PHP, PKR, LKR, USD, EUR | **Best day to send money home** or to buy travel currency | Exchange-house margin + fee | Phase A |
| Local stocks | Boursa Kuwait, other GCC markets | Dips in strong companies, dividends, earnings | Brokerage fee, low liquidity | Phase B |
| Global stocks & ETFs | US/EU stocks, index ETFs | Trend, dip, earnings, sector rotation | Fees, FX conversion | Phase B |
| Islamic funds & sukuk | Sharia-compliant funds, sukuk | Yield higher than deposits, rate changes | Fund fees, lock-up | Phase B |
| Deposits / savings products | Term deposits, Islamic savings (murabaha/wakala) | Idle cash earning nothing | Early-withdrawal penalty | Phase A |
| Commodities | Oil (via ETFs) | Supply news, OPEC decisions | Fees | Phase C |
| Crypto | BTC, ETH | Trend/dip | Very high volatility; Sharia status disputed → off by default | Phase C (opt-in) |
| Real estate | Rental yield, REITs | Yield vs price | Huge ticket size, illiquid | Information only |

**B. Strategy library (the kinds of pattern it looks for)** — every strategy runs on every asset
it applies to, and each one is backtested separately per asset.

| Strategy | What it detects | Example |
|---|---|---|
| Dip / mean reversion | Price unusually far below its normal range and historically bounces | Gold −4% vs last month |
| Trend / momentum | Steady rise with strength, historically continues | Stock breaking a 6-month high on volume |
| Historical analogues | Today's full picture (moves, volatility, season, macro) matches past days → what followed | "Last 25 times it looked like this…" |
| Seasonality | Repeating calendar effects | Gold before wedding/festival season; currency before Ramadan/Eid remittance peaks |
| Event-driven | Scheduled events with a known reaction pattern | Interest-rate decisions, CPI, earnings, OPEC meetings, dividend dates |
| News & sentiment | Sudden shift in news tone or volume | Wave of positive news on central-bank gold buying |
| Relative value | One asset cheap vs a related one | Gold/silver ratio at an extreme; stock cheap vs its sector |
| Volatility | Unusually calm or wild periods | Avoid buying during panic; size smaller when volatile |
| Yield / carry | Better return for the same risk | Deposit rate at bank B > bank A; sukuk yield > deposit |
| Timing for conversion | Best moment in the next N days to convert currency | KWD/EGP at a 3-month high → good day to remit |

**C. Personal opportunities (no market risk at all)** — found in the user's own data; often the
best "chances" for most people.

| Opportunity | Example message |
|---|---|
| Unused / duplicate subscriptions | "3 streaming subscriptions, 12 KWD/month, one unused for 60 days" |
| Bill increase | "Your telecom bill went up 20% vs your 6-month average" |
| Idle cash | "800 KWD has sat in your current account for 3 months; a savings product could earn ~X" |
| Surplus this month | "You're 45 KWD under budget — move it to your Hajj goal and arrive 2 months early?" |
| Debt payoff | "Paying 50 KWD extra on the car loan saves Y in fees/profit and ends it 4 months sooner" |
| Category overspend | "Dining is 18% faster than usual; trimming 2 KWD/day keeps you on track" |
| Remittance timing | "KWD→INR is 1.8% better than your usual rate today" |
| Zakat planning | "Zakat due in 3 months; set aside 35 KWD/month instead of a lump sum" |
| Price drop on planned purchase | User's wish-list item / flight route got cheaper (Phase C) |

### 11.4 How the engine works for every asset (same pipeline)
```
for each asset in universe:
    fetch prices (+ volume, dividends, FX) → store
for each news source:
    fetch headlines → link to assets → label sentiment
for each (strategy, asset) that is ENABLED (passed backtest):
    features   = compute(asset history, macro, calendar)
    raw_signal = strategy.evaluate(features)          # direction, horizon, entry, target, stop
    odds       = strategy.historical_odds(features)   # p_up, median, p10, p90, n_matches
    news_adj   = news_score(asset, last 7 days)
    net        = expected_return − asset.cost_model(amount)
    → candidate opportunity
filter: net > 0, odds ≥ threshold, liquidity OK, Sharia OK (if faith layer), allowed by user profile
rank:   score = w1·probability + w2·net_return/risk + w3·strategy_track_record + w4·news_agreement
        − penalties (volatility, concentration in assets the user already holds, low liquidity)
dedupe: one card per asset (strongest reason first, others listed as "also supporting")
personal opportunities (section C) are computed per user and ranked in the same feed
```
- **Per user:** the global market list is filtered by the user's risk level, horizon, allowed
  asset classes, Sharia setting and **safe-to-invest** amount, then mixed with that user's
  personal opportunities.
- **Strategy registry:** each strategy is a module with `appliesTo(asset)`, `evaluate()`,
  `backtest()`. Adding a new idea = adding a module + passing its backtest.
- **Universe size:** start small and deep (gold, silver, ~10 currencies, 1–2 index ETFs, a few
  Sharia funds), then widen. Quality of the odds matters more than the number of assets.
- **Explanations:** every card stores the numbers *and* the reasons (pattern, matches, headlines)
  so the user can tap "Why?".

### 11.5 The "Chances" feed (main screen of the module)
- Ranked cards: asset/personal, action (buy / wait / convert now / move money / cancel), odds,
  expected net gain in KWD for the suggested amount, horizon ("~30 days"), risk badge, "Why?".
- Filters: All · Markets · Currencies · My money · Watchlist.
- Watchlist: user follows assets; alerts when a chance appears on them.
- Each card → detail: chart, matched history, news list, cost breakdown, "I acted on this" button
  (creates a holding / logs a conversion / sets up the transfer).
- Track record screen: per strategy and per asset — how often past alerts were right, after costs.

### 11.6 Worked example — gold: data
| Data | Detail | Candidate sources (to evaluate: price, licence, limits) |
|---|---|---|
| Gold spot price history | Daily XAU/USD, at least 10–20 years | Metals-API, GoldAPI, MetalpriceAPI, LBMA (licensed), Nasdaq Data Link |
| FX | USD → KWD (and user's other currencies) | Same providers / exchangerate APIs |
| Local retail prices | KWD per gram for 24K / 22K / 21K / 18K, buy and sell | Kuwaiti gold dealers' published prices (manual/admin-entered at first), or spot × karat purity + configurable premium |
| Macro indicators (optional) | US interest-rate expectations, USD index, inflation (CPI) | FRED (US Fed data, free) |
| News | Headlines about gold, Fed, inflation, USD, geopolitics, central-bank buying | NewsAPI, GDELT (free), Finnhub, Marketaux |

KWD price per gram = (XAU/USD ÷ 31.1035) × USD/KWD × purity (24K = 1.000, 22K = 0.916,
21K = 0.875, 18K = 0.750).

### 11.7 Worked example — gold: analysis
Runs as a scheduled job once a day (after market close) and writes results to the database; the
app only reads results.

**Step 1 — Features for today**
- Change vs 7 / 30 / 90 days ago (e.g. "−4.2% vs last month")
- Position vs moving averages (20, 50, 200-day)
- RSI(14) (oversold/overbought), 30-day volatility
- Distance from 52-week high/low
- Month-of-year seasonality (gold has historically had seasonal demand, e.g. Indian wedding /
  festival season, Chinese New Year)
- Macro: USD trend, rate-cut expectations (optional)

**Step 2 — Historical pattern matching ("same pattern in history")**
- Find every past day whose features are close to today's (nearest-neighbour search on the
  feature vector, or simple rules like "dropped 3–6% over 30 days while above the 200-day average").
- For each match, look at the return over the **next 30 days**.
- Output: number of matches, % that went up, median return, worst case (10th percentile),
  best case (90th percentile).

**Step 3 — News sentiment**
- Fetch the last 7 days of relevant headlines.
- Classify each as bullish / bearish / neutral for gold with a short reason
  (keyword rules first; an LLM classifier for better accuracy).
- Weight by recency and source reliability → news score from −1 to +1.
- Store headlines with their label so the user can see *why*.

**Step 4 — Combine into a signal**
```
history_score   = P(up in 30d | similar pattern)         from step 2
news_score      = −1 … +1                                 from step 3
expected_return = median 30d return of matches, adjusted by news
net_return      = expected_return − round_trip_cost (spread + making charge)

signal = STRONG_BUY  if history_score ≥ 0.65 and news_score > 0.2 and net_return > threshold
         BUY         if history_score ≥ 0.58 and news_score ≥ 0   and net_return > 0
         WAIT        otherwise (or if volatility is extreme)
         SELL_HINT   for users holding gold when target reached / pattern turns down
```
Thresholds are set from the backtest, not by guesswork.

**Step 5 — Backtest (offline, before go-live and monthly after)**
- Replay the rules over history with no look-ahead (only data available on each day).
- Metrics: hit rate, average net return after costs, max drawdown, number of signals per year.
- Compare against "buy every month regardless" (dollar-cost averaging). If the signal doesn't beat
  that, the honest recommendation is "save in gold monthly" instead.

> Language choice: the engine can start in TypeScript inside the Node worker (the maths above is
> simple). If we later want heavier models (gradient boosting, time-series models), we add a small
> Python service (pandas, scikit-learn) that writes to the same Postgres tables.

### 11.8 Worked example — gold: user flow
1. **Investment profile (one-time):** risk level (low/medium/high), horizon, max % of spare money
   to invest, preferred form (bars/coins/jewellery), faith layer on/off. Requires emergency fund ≥
   1 month of expenses before signals unlock.
2. **Gold screen:** today's price per gram (24K/22K/21K) in KWD, chart (1M/6M/1Y/5Y), change vs
   last month, current signal badge (Strong buy / Buy / Wait).
3. **Opportunity card / alert:**
   > Gold is **4.2% below** last month. In **25 similar moments** since 2010, it was higher 30 days
   > later **72%** of the time (median **+3.1%**, worst 10% **−2.4%**). News this week: **mostly
   > positive** (expected rate cuts, central-bank buying). After an estimated **1.2%** buy/sell cost,
   > expected net: **+1.9%**. You could invest up to **150 KWD** of spare money.
   > *Information only, not financial advice.*
4. **"I bought gold":** user logs grams, karat, price paid, dealer, date → holding created.
5. **Holding tracker:** current value, profit/loss after sell spread, target price, days held.
   Alerts: target reached / 30 days passed / signal turned down → "consider selling".
6. **"I sold":** log sale → realised profit added to income; history of all trades and the
   signal's real track record for this user.
7. Gold holdings feed **net worth** and **zakat** (gold is zakatable).

### 11.9 Safe to invest (applies to every market opportunity)
```
safe_to_invest = cash balance
               − remaining bills + debt instalments this cycle
               − reserved goal money
               − emergency fund target (must already be met)
               − buffer (e.g. 1 week of average spending)
suggested_amount = min(safe_to_invest × risk_pct, user max per trade)
```

### 11.10 Data sources for the other asset classes
| Data | Candidate sources (to evaluate) |
|---|---|
| FX rates (mid-market) | Central-bank reference rates, exchangerate/FX APIs |
| Exchange-house remittance rates (what users really get) | Published rates of local exchange companies (scraped or admin-entered), user-reported rate on each remittance |
| Stocks / ETFs | Boursa Kuwait data feed (licensed), Polygon, Twelve Data, Alpha Vantage, EODHD |
| Funds / sukuk | Fund providers' NAV pages, exchange data |
| Deposit / savings rates | Banks' published rates (admin-entered, updated monthly) |
| Macro & calendar | FRED, central-bank calendars, earnings calendars |
| Sharia screening | Fund/stock Sharia lists (e.g. AAOIFI-based screening provider or index constituents) |

### 11.11 Extra tables
```
accounts           id, user_id, name, type ('bank'|'cash'|'card'|'wallet'), currency, balance_fils
income_sources     id, user_id, name, type ('salary'|'freelance'|'rent'|'other'),
                   amount_fils, frequency, pay_day NULL, is_variable
debts              id, user_id, name, lender, principal_fils, remaining_fils,
                   instalment_fils, due_day, end_date
sinking_funds      id, user_id, name, yearly_amount_fils, due_date   (or bills.frequency = yearly)
fx_rates           date, base, quote, rate
assets             id, symbol, name, class ('metal'|'fx'|'stock'|'etf'|'fund'|'sukuk'|'deposit'|'crypto'),
                   currency, exchange, sharia_status ('compliant'|'non'|'unknown'), is_active
asset_prices       asset_id, date, open, high, low, close, volume, source
asset_cost_models  asset_id, spread_pct, fixed_fee_fils, notes          (per dealer/broker/exchange house)
retail_gold_prices date, karat, buy_fils_per_gram, sell_fils_per_gram, dealer
remittance_rates   date, provider, from_ccy, to_ccy, rate, fee_fils
deposit_rates      provider, product, term_months, rate_pct, sharia, updated_at
strategies         id, key, version, description, applies_to_classes, is_enabled
news_articles      id, published_at, source, title, url, summary
news_sentiment     article_id, asset, label ('bullish'|'bearish'|'neutral'), score, reason
opportunities      id, scope ('market'|'personal'), user_id NULL, asset_id NULL, strategy_id,
                   date, action, horizon_days, p_up, median_return, p10_return, p90_return,
                   n_matches, news_score, net_expected_return, score, risk_level,
                   reasons JSONB, expires_at
user_opportunity_state  user_id, opportunity_id, status ('new'|'seen'|'dismissed'|'acted')
backtest_runs      id, strategy_id, asset_id, period, in/out-of-sample, hit_rate,
                   avg_net_return, max_drawdown, n_signals
investment_profiles user_id, risk_level, horizon_days, max_pct, allowed_classes[], preferred_gold_form
watchlist          user_id, asset_id
holdings           id, user_id, asset_id, quantity, unit ('gram'|'share'|'unit'|'ccy'),
                   karat NULL, buy_price, buy_currency, bought_at, provider,
                   target_price NULL, opportunity_id NULL, status ('open'|'closed')
holding_sales      id, holding_id, quantity, sell_price, sold_at
remittances        id, user_id, amount_fils, to_ccy, rate, fee_fils, provider, sent_at
```

### 11.12 Extra endpoints
```
GET  /accounts  POST/PATCH/DELETE ...     GET /net-worth
GET  /debts     POST/PATCH/DELETE ...
GET  /invest/profile        PUT /invest/profile
GET  /chances?type=all|market|fx|personal  # ranked feed for this user
GET  /chances/:id                         # detail: chart, matches, news, costs, reasons
POST /chances/:id/dismiss | /chances/:id/acted
GET  /assets?class=metal|fx|...           GET /assets/:id/prices?range=1y
GET  /assets/:id/news                     # labelled headlines
GET  /watchlist   POST/DELETE /watchlist/:assetId
GET  /invest/safe-to-invest
GET  /holdings  POST /holdings  POST /holdings/:id/sell
GET  /remittances  POST /remittances      # + best-rate hint
GET  /invest/track-record?strategy&asset  # backtest + live hit rate
```

### 11.13 Extra repo parts
```
apps/worker/
├─ ingest/          # one adapter per data source (prices, FX, remittance, news, rates)
├─ assets/          # one plugin per asset class: cost model, hours, Sharia rule
├─ strategies/      # one module per strategy: appliesTo / evaluate / backtest
├─ personal/        # per-user detectors (subscriptions, idle cash, surplus, debt, remittance)
├─ ranker/          # scoring, filtering by user profile, dedupe
├─ backtest/        # CLI: walk-forward backtests → backtest_runs, auto-enable/disable strategies
└─ jobs.ts          # schedules (BullMQ + Redis): intraday FX, daily close, hourly news
```

---

## 12. Milestones

1. **Scaffold:** monorepo, Docker Postgres, Prisma schema + seed, Express skeleton (health, auth),
   Expo app with theme + navigation shell.
2. **Core money model:** accounts, income sources (fixed + irregular), transfers, refunds,
   multi-currency fields.
3. **Onboarding + Dashboard:** salary/income, bills, debts, emergency fund, first goal;
   safe-to-spend service with all edge cases (section 10.4) unit-tested; Home screen.
4. **Transactions + Spending:** add/edit/delete, analytics, budgets + alerts, subscriptions.
5. **Goals + sinking funds + debts payoff.**
6. **Zakat & Giving.**
7. **Personal opportunities:** subscriptions, idle cash, surplus → goal, debt payoff, overspend
   pace (no market data needed — fastest value for every user).
8. **Engine core:** worker, asset/strategy plugin interfaces, ingestion adapters, backtest CLI,
   ranker, opportunities table, Chances feed screen.
9. **Phase A assets:** gold & silver (dip, analogues, seasonality) and currencies for remittance
   timing; news sentiment; holdings + remittance tracking; track record screen.
10. **Phase B assets:** Sharia funds/sukuk, deposits comparison, GCC/global stocks & ETFs
    (trend, dip, events, relative value), watchlist alerts.
11. **Phase C:** commodities, opt-in crypto, purchase-price drops.
12. **Polish:** empty/loading/error states, security (biometric lock), data export/delete, EAS build.

---

## 13. Open questions

- Expo (managed) OK, or do you need bare React Native CLI?
- Prisma OK, or prefer Knex / raw SQL?
- Auth: email+password only, or also phone OTP / Google / Apple sign-in?
- Languages: English only for MVP, or Arabic + RTL from day one?
- Deployment target for the API + DB (Railway, Render, Fly, AWS, Vercel + Neon…)?
- Gold/news data: OK to start with free tiers (and some manually entered local prices), and pick
  paid providers later?
- Investment signals: information-only with disclaimer for now, or is there a licensed partner?
- Should the investment module target only Kuwait (KWD, local dealers) or other countries too?
- Phase order for asset classes OK (metals + currencies first, then funds/stocks, then the rest)?
- Crypto: include as opt-in later, or leave out completely?
