# Masrofy — Project Plan

Reference: *Masroofi* UX/UI case study (PDF, 23 slides). The deck was designed for a Kuwaiti
bank; this plan keeps its product idea and visual language and adapts it to a **standalone
personal-finance app for Egypt**, built with React Native (Expo) + Node/Express + PostgreSQL.

---

## 0. Decisions (answered)

| Topic | Decision |
|---|---|
| Market | **Egypt only** — the whole app (budgeting, bills, banks, investments) |
| Base currency | **EGP**; other currencies (USD, EUR, SAR, AED, KWD, USDT…) supported for income from abroad, travel, savings and crypto |
| Mobile | **Expo** (React Native, TypeScript, Expo Router) |
| API | Node + Express + TypeScript |
| Database | PostgreSQL + **Prisma** |
| Sign-in | **Email + password** and **Google sign-in** |
| Language | **English first, RTL-ready** (no hard-coded left/right; Arabic added later without rework) |
| Hosting | **Decide later** — Docker Compose locally until the MVP is ready |
| Market/news data | **Free tiers first** + admin-entered local prices; paid providers later |
| Investment output | **Information only** — odds + explanation + disclaimer; the app never executes trades |
| Investment assets at start | **Gold (21K/24K EGP)**, **USD/EGP & other FX**, **bank certificates & funds**, **EGX stocks**, **crypto** |
| Crypto | **Full asset class**, on by default like gold and FX (user decision: crypto is allowed in Egypt; user already uses Binance) |

---

## 1. The product in one line

Turn "where did my money go?" into **"here's what's safe to spend today"** — and then show the
user every **chance** to grow or protect their money: savings they're missing, the right time to
buy gold or dollars, better certificate rates, stock and crypto opportunities — with honest odds.

**Core insight (from the deck):** banking apps show the past. Masrofy shows the future.

### Personas (Egypt)
| | Ahmed, 28 (primary) | Mona, 34 | Karim, 25 |
|---|---|---|---|
| Who | Employee in Cairo, salary ~25,000 EGP/mo on the 25th | Married, two kids, family budget, part of a **gam'eya** | Freelancer paid in **USD** from abroad, irregular months |
| Wants | Know what's safe to spend, save for a car/wedding, protect savings from inflation | Cover school fees and bills, keep the household on track, buy gold for the future | Smooth irregular income, decide when to convert USD → EGP, invest spare money (gold, crypto, stocks) |
| Pain | Money gone by the 15th, prices rising, unsure where to put savings | Many installments (valU, appliances), big yearly costs surprise her | Income unpredictable, too many places to keep money (bank, Binance, cash) |

---

## 2. Key difference from the deck: we are not inside a bank

| Deck feature | Our MVP version | Later |
|---|---|---|
| Salary auto-detected | User enters salary(ies) + pay day in onboarding | Detect from recurring income transactions |
| Bills auto-found | User toggles Egyptian bill templates (section 10.6) | Detect recurring charges from transactions |
| Transactions auto-categorised | Quick manual add + merchant→category memory | Bank SMS / wallet SMS parsing (Android), CSV/statement import, receipt scan |
| Halal/riba flags | Optional tag | Rules engine |
| AI assistant (Phase 2) | Rule-based nudges | LLM assistant under **our own name** |

> Branding: the deck is a Boubyan Bank assessment. We do not use Boubyan's name, logo or its
> "Msa3ed" assistant name. We keep only the visual language (red + ink, Poppins, cards).

---

## 3. Core calculations

### Money storage
- Every amount is an **integer in minor units** (`BIGINT`) **plus a currency code**:
  EGP → piasters (1 EGP = 100), USD → cents, KWD → fils (1000), BTC → satoshi, etc.
  The number of decimals per currency lives in a `currencies` table. Floats never touch money.
- Reporting converts to EGP using the stored rate at the time of the transaction (history) or
  today's rate (current value / net worth).

### Safe to spend
```
monthly_allowance   = Σ expected income this cycle
                    − Σ fixed bills & installments due this cycle
                    − Σ goal auto-saves + sinking-fund reserves + gam'eya payment
spent_this_cycle    = Σ variable expenses since cycle start (not bills, transfers, goal moves)
remaining           = monthly_allowance − spent_this_cycle
days_left           = days until next pay day, including today (≥ 1)
daily               = max(0, (allowance − spent before today) / days_left)
safe_to_spend_today = max(0, daily − spent today)          # the big number on Home
```
Example: allowance 9,000 EGP, 15 days left → 600 EGP/day. Spend 200 today → 400 left today,
and tomorrow's daily amount is spread again from what remains.

Built in milestone 3 as a pure function (`packages/shared/src/safe-to-spend.ts`, unit-tested):
- Main pay day = the biggest fixed income. Bills paid less often than monthly are reserved as
  amount ÷ months (a yearly 12,000 bill reserves 1,000 a cycle).
- Spending = expenses in `expense` categories minus their refunds; bills, installments and
  transfers are not counted (already reserved). Dates are Cairo dates.
- First cycle after onboarding starts from the bank + cash + wallet balance at that moment and
  reserves only bills/installments whose due day is still ahead; goals start next cycle.
- Irregular income: the user's careful estimate until 3 months of history exist, then the lowest
  of the last 3 months — or more, if more already arrived this month.
- No income at all → runway mode: spread the money you have until month end, and show how many
  days it lasts at the last 90 days' average spending.

- Cycle = pay day → next pay day for salaried users; calendar month for irregular income.
- If safe-to-spend falls below a floor the user sets (e.g. 150 EGP/day), goal auto-saves pause
  for that cycle and the user is told (rule from the deck's Goals screen).
- **Inflation view:** Egypt has high inflation, so goals and savings show both nominal and
  **real** (inflation-adjusted) progress, using the official monthly inflation figure.

### Monthly budget
- Optional total + per-category limits; alerts at 80% and on exceed (toggles).

### Zakat readiness (faith layer, opt-in)
```
nisab              = 85 g of gold × local gold price per gram (EGP)
zakatable_balance  = cash + bank + certificates + gold + crypto + stocks (per chosen method)
                     − debts due now
eligible           = zakatable_balance ≥ nisab, held for one lunar year (hawl ≈ 354 days)
zakat_due          = 2.5% × zakatable_balance
readiness %        = days held above nisab / 354
```
- Gold karat used for nisab and how stocks/crypto count are **settings** with a default, to be
  confirmed against Dar al-Ifta guidance before launch. The app shows "estimate — confirm with a
  scholar".

---

## 4. Scope

### MVP (Phase 1)
1. **Auth** — email + password and Google sign-in (JWT access + rotating refresh), profile.
2. **Onboarding** — income(s) → bills & installments → emergency fund → first goal → live
   safe-to-spend preview.
3. **Home** — safe-to-spend hero, budget bar, a zakat line (if zakat is on), top 3 **chances**,
   shortcuts, recent transactions, Add expense.
4. **Accounts & transactions** — banks, cash, wallets, Binance; add/edit/delete, transfers, refunds.
5. **Spending analytics & budgets.**
6. **Goals, sinking funds, installments & debts, gam'eya.**
7. **Zakat & giving.**
8. **Chances** — personal opportunities + market opportunities (section 11), holdings tracker,
   net worth.
9. **Settings** — income, bills, faith layer, notification prefs, security (biometric/PIN), data
   export/delete.

### Phase 2
Bank/wallet SMS parsing, statement import, push notifications, AI assistant, home-screen widget,
Arabic UI, family/shared wallets, receipt scan.

---

## 5. Tech stack

| Layer | Choice |
|---|---|
| Mobile | Expo + TypeScript + Expo Router; TanStack Query; Zustand; react-hook-form + zod; react-native-svg (rings/charts); expo-secure-store; expo-auth-session (Google) |
| API | Node + Express + TypeScript; zod validation (shared package) |
| DB | PostgreSQL 16 (Docker Compose locally) + Prisma migrations |
| Auth | bcrypt + JWT; Google ID-token verification on the server |
| Worker | Node + TypeScript, BullMQ + Redis for scheduled jobs (prices, news, signals, alerts) |
| Tests | Vitest + Supertest (API/worker), Jest + RN Testing Library (mobile) |
| Tooling | npm workspaces monorepo, ESLint, Prettier |

### Repo layout
```
masrofy-app/
├─ apps/
│  ├─ mobile/          # Expo app (src/app/ = Expo Router screens)
│  ├─ api/             # Express API (prisma/, src/routes, src/services)
│  └─ worker/          # data ingestion, strategies, backtests, ranker, alerts (section 11.13)
├─ packages/
│  └─ shared/          # zod schemas, types, money helpers (minor units, currencies)
├─ docker-compose.yml  # postgres + redis
└─ docs/
```

---

## 6. Data model (core)

```
users             id, email, password_hash NULL, google_sub NULL, name, base_currency ('EGP'),
                  faith_layer_enabled, onboarded_at NULL, starting_balance_minor NULL,
                  safe_to_spend_floor_minor NULL, inflation_rate_bps NULL (user-entered, e.g. 1300 = 13%),
                  created_at
refresh_tokens    id, user_id, token_hash, expires_at, revoked_at
currencies        code, minor_digits, name
fx_rates          user_id NULL (NULL = official), date, base, quote, rate (exact decimal),
                  source ('cbe'|'bank'|'provider'|'manual')
accounts          id, user_id, name, type ('bank'|'cash'|'wallet'|'card'|'crypto_exchange'|'broker'),
                  provider, currency, opening_balance_minor (can be < 0 for card debt), is_archived
                  -- balance is computed: opening + income + refunds − expenses ± transfers
income_sources    id, user_id, name, type ('salary'|'freelance'|'rent'|'remittance'|'pension'|'other'),
                  amount_minor (per month), currency, pay_day NULL (NULL = no fixed day),
                  is_variable, paid_early_on_weekend
categories        id, user_id NULL (NULL = default), name, icon, kind ('expense'|'bill'|'income')
bills             id, user_id, template_id NULL, name, provider, amount_minor (one payment),
                  frequency ('monthly'|'bimonthly'|'quarterly'|'yearly'), due_day,
                  due_month NULL (1–12, non-monthly bills: when it is due), category_id,
                  is_prepaid, is_active
transactions      id, user_id, account_id, amount_minor (> 0), currency, fx_rate_to_base,
                  base_amount_minor, type ('expense'|'income'|'transfer'|'refund'; later 'bill'|
                  'goal_transfer'|'investment'), category_id, merchant, note, occurred_at,
                  to_account_id + to_amount_minor (transfers: ONE row, can cross currencies),
                  refund_of_id (refund → the expense it returns money for),
                  goal_id NULL | sinking_fund_id NULL ("paid from savings": lowers that pot,
                  not safe-to-spend; a refund of it goes back to the same pot),
                  source ('manual'|'sms'|'import')
budgets           id, user_id, month ('YYYY-MM', unique per user), total_limit_minor NULL,
                  notify_80, notify_exceed     -- a month without a row reuses the latest earlier one
budget_category_limits  budget_id, category_id, limit_minor
goals             id, user_id, type ('car'|'wedding'|'travel'|'hajj_umrah'|'home'|'education'|
                  'emergency'|'other'), name, target_minor, target_date NULL,
                  auto_save_minor NULL, is_active      -- emergency fund = a goal of type 'emergency'
savings_contributions id, user_id, goal_id NULL | sinking_fund_id NULL (exactly one), amount_minor
                  (≠ 0; < 0 = taken out), note, occurred_at  -- a label on money that stays in accounts
debts             id, user_id, name, lender, kind ('loan'|'installment'|'bnpl'|'credit_card'|
                  'personal'), remaining_minor, instalment_minor, due_day, end_date NULL,
                  interest_rate_bps NULL (yearly, e.g. 2400 = 24%)
debt_payments     id, user_id, debt_id, amount_minor (> 0, lowers remaining), occurred_at,
                  transaction_id NULL UNIQUE (the expense it created from an account, if any)
gameyas           id, user_id, name, members_count, monthly_minor, start_month ('YYYY-MM'),
                  my_turn_month ('YYYY-MM')
sinking_funds     id, user_id, name, preset ('ramadan'|'eid'|'summer'|'back_to_school'|'car_license'|
                  'insurance'|'gifts'|'other'), amount_minor, due_date, repeats_yearly, is_active
                  -- monthly share = what's left ÷ months left; reserved before safe-to-spend
zakat_profiles    user_id, nisab_karat (21|24, default 21), gold_price_21_minor (user-entered,
                  per gram), gold_price_date, hawl_start_date NULL, subtract_due_debts
zakat_assets      id, user_id, kind ('gold'|'certificates'|'stocks'|'crypto'|'receivable'|'business'|
                  'cash'|'other'), label, milligrams + karat (gold) | value_minor + currency (others)
zakat_payments    id, user_id, amount_minor, paid_at, recipient, transaction_id NULL UNIQUE
                  (the Charity expense it created from an account, if any)
                  -- sadaqa = expenses in the 'charity' category that aren't zakat payments (no table)
```
Indexes: `transactions(user_id, occurred_at DESC)`, `fx_rates(base, quote, date)`.

---

## 7. API (REST, `/api/v1`)

```
POST /auth/register | /auth/login | /auth/google | /auth/refresh | /auth/logout
GET  /me   PATCH /me     # PATCH: name, safeToSpendFloorMinor, inflationRateBps, faithLayerEnabled
CRUD /accounts           GET /net-worth          GET|POST /fx-rates
GET  /plan               # incomes, bills, debts, gameyas, goals, sinkingFunds at once
CRUD /income-sources     # plan parts: GET / · POST / · PUT /:id (replace) · DELETE /:id
CRUD /bills              GET /reference/bill-templates   # Egyptian templates
GET  /bills/upcoming?days=7   # next due date per bill, soonest first
CRUD /debts              CRUD /gameyas
GET  /dashboard          # safe-to-spend (+ later: budget %, zakat summary, top chances)
CRUD /transactions       ?from&to&month&q&accountId&categoryId&type&cursor   (PUT replaces)
                         # POST also returns budget `alerts` (crossed 80% / passed a limit)
GET  /transactions/merchants  # places paid before + last category (quick entry)
GET  /analytics/spending?month=2026-12   # total, vs same days last month, by category, by day
GET  /budgets/current    PUT /budgets/current
CRUD /goals              CRUD /sinking-funds
GET  /savings            # goals + funds with progress, monthly share, inflation view
GET  /goals/:id/entries  POST /goals/:id/contributions    (same for /sinking-funds/:id)
DELETE /contributions/:id   # amount < 0 = take out; never more than saved (NOT_ENOUGH_SAVED)
GET|POST /debts/:id/payments  # { amountMinor, accountId? } → accountId also records the expense
DELETE /debt-payments/:id     # undo: amount goes back on the debt, its expense is deleted
GET  /zakat              # estimate (nisab, zakatable, due, hawl, paid, left, monthly set-aside),
                         # assets valued in EGP, payments, giving this year (zakat + sadaqa)
PUT  /zakat/profile      CRUD /zakat/assets
POST /zakat/payments     # { amountMinor, accountId?, recipient? } → accountId also records a Charity expense
DELETE /zakat/payments/:id
POST /onboarding/complete   # { cashBalanceMinor? } → creates "Cash" if no accounts; sets onboarded_at
(+ opportunity-engine endpoints, section 11.12)
```

---

## 8. Screens → deck reference

| Screen | Deck slide |
|---|---|
| Onboarding (income, bills, first goal) | 17 |
| Home | 18 |
| Spending analytics, Set budget, Goals, Zakat & giving, Calculate zakat | 19 |
| Transaction detail, Add expense | 14 |
| Navigation / user flow | 12 |

New screens not in the deck: Accounts, Debts & installments, Gam'eya, Net worth, **Chances
feed**, Chance detail, Asset detail (chart + news), Holdings, Investment profile, Track record.

Navigation: bottom tabs **Home · Spending · Chances · Goals · More**, floating "Add expense".

---

## 9. Design tokens

**Current look: "soft gradient" (2026-12-31).** Chosen by the developer, inspired by a community Figma
expense-tracker kit (same feel, our own content; no copied logos or assets).
- **Page:** lavender `#F3EFFF`; cards white with a soft lavender shadow (no borders); text `#2B2A55`;
  muted text `#62618A` (both pass 4.5:1 on white and on the page).
- **Purple** `#5B4BE8` for actions, links, the open tab, charts. Gradient cards purple `#7A5AF8` →
  indigo `#4C44E0` with white text hold the big number at the top of a screen (total balance,
  spent this month, saved, left to pay...). A second gradient yellow `#FFC24B` → orange `#F2783A`
  (dark text) is ready for a second card.
- **Home:** a white "safe to spend" card with a small ring, the gradient total-balance card, then a
  white sheet that rises over the page with a smooth line chart of the last 7 days (biggest day
  picked, tap to pick another) and tiles for where the money went this month.
- **Fonts:** Poppins for everything. **Radius:** 14 buttons, 20 cards, 28 the sheet.
- Inside a gradient card, all text and progress bars turn white by themselves; the words, not the
  color, say what is good or bad.

The "clean ledger" look (white page, black text, one red number) was used briefly the same day.
The tokens below are the first look, from the deck (slide 16), kept for history.

- **Font:** Poppins (Display 40/32, H1 28, H2 22, H3 18, H4 16, Body 16/14, Label 13/12,
  Caption 11). For Arabic later: a matching Arabic face (e.g. Cairo / IBM Plex Sans Arabic).
- **Colors:** primary-500 red `#D42638` · ink-900 `#222222` · 8-step ink scale · green
  `#16A34A`, orange `#D97706`, red `#DC2626`, blue `#2563EB`, gold `#C9A24A` · surfaces white →
  `#F5F4F2` → `#EBEAE8`. Hero cards: red gradient `#8E1F2E → #5A1520`.
- **Theme:** light only, no dark mode (user decision, 2026-12-21). The app stays light even when the phone is set to dark mode.
- **Spacing:** 4px base. **Radius:** 12 buttons, 16 cards, full for chips.
- Hex values are eyeballed from the PDF; replace with Figma values if available.

---

## 10. Scenarios: a finance system for *any* person in Egypt

Tagged **MVP** or **P2**.

### 10.1 Income
| Scenario | Behaviour | |
|---|---|---|
| Fixed salary (often paid ~25th) | Cycle = pay day → pay day | MVP |
| **Irregular income** (freelance, commission, delivery/ride-hailing, small business) | Calendar-month cycle; allowance based on a conservative baseline (lowest of last 3 months), recalculated when income lands | MVP |
| **Income in foreign currency** (freelancers, family abroad sending money) | Stored in USD/SAR/etc.; converted at the actual rate the user got; app tracks *when* they converted (see FX chances) | MVP |
| Multiple incomes (salary + side job + rent) | One `income_source` each | MVP |
| Pension, bonuses, Eid/annual bonus | One-off income; suggest splitting it (goal / emergency / spend) | MVP |
| No income this month | "Runway mode": how many days savings last | MVP |

### 10.2 Where money lives
| Scenario | | |
|---|---|---|
| Several banks (NBE, Banque Misr, CIB, QNB…), cash, **mobile wallets** (Vodafone Cash, etc.), **InstaPay** transfers, prepaid cards | `accounts`; InstaPay/wallet moves between own accounts = transfers | MVP |
| **Binance / crypto exchange** and **EGX broker** accounts | Account types `crypto_exchange` and `broker`; value = holdings × price | MVP |
| Credit card | Spending counted when it happens; paying the card is a transfer; due date + outstanding | MVP |
| Refunds | Linked to the original transaction | MVP |
| Money lent to / borrowed from family & friends | IOU records | P2 |

### 10.3 What money goes to
| Scenario | | |
|---|---|---|
| **Installments & BNPL** (valU, Contact, Souhoola, appliance/phone installments, car loan) | `debts`; instalment reserved before safe-to-spend; payoff progress | MVP |
| **Gam'eya** (rotating savings circle) | Monthly payment reserved; "your turn" month shows a big income and asks what to do with it | MVP |
| **Yearly/irregular costs** (school & university fees, car license, insurance, summer, Ramadan, Eid clothes, back-to-school) | Sinking funds: yearly amount ÷ months, reserved automatically | MVP |
| Prepaid electricity/gas meter top-ups | Bill with `is_prepaid`; tracks average top-up | MVP |
| Subscriptions (internet, streaming, gym, apps) | Subscriptions view + renewal reminders | MVP |
| Emergency fund | Suggested at onboarding (3–6 months of essentials); never used by investment suggestions | MVP |
| Family support (sending money to parents) | Recurring "family" commitment reserved first | MVP |
| Big one-off expense | Spread over N months or take from emergency fund | MVP |

### 10.4 Safe-to-spend edge cases
| Case | Behaviour |
|---|---|
| Overspent (remaining < 0) | Show 0 today + reduced allowance spread over days left |
| Last day of cycle | days_left = 1 |
| Pay day 29–31 / Friday / holiday | Last valid day; "paid early" setting |
| Salary late | Cycle rolls only when income is recorded or confirmed |
| Onboarding mid-month | First cycle starts today from current balance |
| Prices jump (inflation, devaluation) | Budgets suggest re-baselining from the last 3 months |

### 10.5 Product-wide
Net worth (incl. gold, certificates, stocks, crypto) · reports & export (P2) · local
notifications (MVP) / push (P2) · offline add (P2) · biometric/PIN lock and hide-amounts (MVP) ·
export/delete my data (MVP) · server-side sync (MVP).

### 10.6 Egyptian bill templates
Rent · Electricity (monthly or prepaid) · Water · Natural gas · Home internet (WE, Vodafone,
Orange, e&) · Mobile line · Building/maintenance fees · School / university fees · Club
membership · Transport (metro card, fuel) · Domestic help · Insurance.

---

## 11. Opportunity engine: analyse *all* chances

### 11.1 The idea
The engine scans every opportunity it can measure — across gold, currencies, certificates and
funds, EGX stocks and crypto — and inside the user's own money. Each day it builds one ranked
feed: **"Your best chances today"**, each with odds, expected gain in EGP after costs, risk, and
a "Why?" explanation.

**Worked example — gold.** The local 21K price is 4% below last month. The engine asks:
1. **History:** the last N times gold looked like this, what happened over the next 30 days?
2. **News:** is this week's news pushing gold up or down (global price, USD/EGP, inflation,
   central-bank decisions)?

If both point up and the expected gain beats the buy/sell cost (workmanship fee + dealer
spread), the user gets a chance card: *buy now, consider selling in ~1 month*. If they act, the
app tracks the holding and alerts them when the target is hit or the month is over.

### 11.2 Honesty, safety and regulation (built into the design)
- **No guarantees.** Odds only: "in 18 of 25 similar past cases it rose", never "it will rise".
- **Costs first.** Every chance shows the gain **after** costs: gold workmanship fee and dealer
  buy-back discount, bank FX spread, brokerage + EGX fees, Binance trading/withdrawal fees,
  certificate early-break penalties. Gold bars/coins (e.g. gold pound) have lower costs than
  jewellery and are preferred.
- **Real returns.** Egypt's inflation is high, so returns are also shown after inflation.
- **Spare money only.** Market chances unlock only when an emergency fund exists; suggested amounts
  come from *safe to invest* (11.9), never from bills, goals, installments or the emergency fund.
- **Out-of-sample testing.** Scanning many patterns finds some that worked by luck. Every strategy
  is validated walk-forward on data it wasn't built on; only survivors are switched on. The live
  hit rate is shown in the app.
- **Regulation.** Investment advice and securities in Egypt are supervised by the **Financial
  Regulatory Authority (FRA)**; banking and FX by the **Central Bank of Egypt (CBE)**.
  Without a licence/partner the app is **information only**, shows a disclaimer, and never trades
  or holds user funds.
- **FX: official channels only.** Rates and suggestions use bank/CBE rates. The app never refers
  to or facilitates unofficial (parallel-market) exchange.
- **Crypto.** A normal asset class, scanned and ranked like gold and FX (user decision). Because
  prices move much more than gold or certificates, the risk model gives it a higher risk badge and
  sizes suggestions by the user's risk level; like every market chance, it only uses spare money,
  never goals or the emergency fund.
- **Sharia (faith layer on).** Gold bought spot (hand to hand); only Sharia-compliant funds,
  certificates (Islamic banks) and screened stocks are suggested.

### 11.3 What "all chances" covers

**A. Asset classes (Egypt)** — each is a plugin with its price feed, cost model, hours and
Sharia rule.

| Asset class | Examples | Typical chance | Main cost to beat | Phase |
|---|---|---|---|---|
| **Gold** | 24K, 21K, 18K per gram; gold pound (8 g 21K); bars & coins | Dip below normal; local price vs global price × USD/EGP gap; seasonality (weddings, Ramadan) | Workmanship fee, dealer buy-back discount | A |
| **FX** | USD/EGP, EUR, SAR, AED, KWD, GBP | Best day to convert foreign income to EGP; when to hold USD; travel money | Bank buy/sell spread, fees | A |
| **Bank certificates & funds** | Fixed/variable-rate certificates, savings accounts, money-market funds, Islamic funds, gold funds | Highest rate for the user's term; rate-cut expectations → lock a fixed rate now; idle cash | Early-break penalty, fund fees | A |
| **Crypto** | BTC, ETH, USDT/EGP P2P rate, top coins on Binance | Dip/trend/analogue patterns; news shifts | Trading & withdrawal fees, P2P spread, high volatility | A |
| **EGX stocks** | EGX30/EGX70 constituents, ETFs | Dips in strong companies, momentum, dividends, earnings, events | Brokerage + exchange fees, liquidity | B (needs a market-data source) |
| Silver | per gram | Dip, gold/silver ratio | Dealer spread | B |
| Real estate | Rental yield vs price | Information only | Ticket size, illiquid | C |

**B. Strategy library** — each strategy runs on every asset it applies to and is backtested per
asset.

| Strategy | Detects | Example |
|---|---|---|
| Dip / mean reversion | Price unusually below its normal range, historically bounces | 21K −4% vs last month |
| Trend / momentum | Steady rise with strength that historically continues | EGX stock at a 6-month high on volume |
| Historical analogues | Today's full picture matches past days → what followed | "Last 25 times it looked like this…" |
| Seasonality | Calendar effects | Gold demand before wedding season / Ramadan; tourism-season FX |
| Event-driven | Scheduled events with known reactions | CBE MPC rate decisions, inflation release, US Fed, earnings, IMF reviews |
| News & sentiment | Sudden shift in tone/volume | Wave of positive news for gold |
| Relative value | Cheap vs related asset | Local gold premium vs global price; gold/silver ratio; stock vs sector |
| Volatility filter | Panic / extreme moves | Wait or size smaller during crashes |
| Yield / carry | Better return, same risk | Certificate at bank A > bank B; fund yield > savings rate |
| Conversion timing | Best moment in next N days to convert | USD income: convert part now, part later |

**C. Personal chances (no market risk)**

| Chance | Example message |
|---|---|
| Unused / duplicate subscriptions | "3 subscriptions, 450 EGP/month, one unused for 60 days" |
| Bill increase | "Internet bill up 25% vs your 6-month average" |
| Idle cash | "40,000 EGP has sat in your current account for 3 months; the best certificate for 1 year pays ~X" |
| Surplus | "You're 1,200 EGP under budget — move it to your car goal?" |
| Installment payoff | "Paying 2,000 EGP extra on valU ends it 3 months earlier and saves Y in fees" |
| Overspend pace | "Delivery food is 18% faster than usual; trimming 100 EGP/day keeps you on track" |
| Gam'eya turn | "Your gam'eya turn pays 30,000 EGP next month — here's how to split it" |
| Inflation drag | "Your savings lost ~X in real value this year; options that beat inflation: …" |
| Zakat planning | "Zakat due in 3 months; set aside 700 EGP/month" |
| Planned purchase price drop | Wish-list item cheaper (P2) |

### 11.4 Pipeline (same for every asset)
```
ingest prices / FX / rates / news            (scheduled jobs)
for each enabled (strategy, asset):
    features   = compute(history, macro, calendar)
    raw        = strategy.evaluate(features)          # direction, horizon, entry, target, stop
    odds       = strategy.historical_odds(features)   # p_up, median, p10, p90, n_matches
    news_adj   = news_score(asset, last 7 days)
    net        = expected_return − asset.cost_model(amount)  (also real, after inflation)
filter  net > 0, odds ≥ threshold, liquidity OK, Sharia setting, user profile
rank    score = w1·probability + w2·net/risk + w3·track_record + w4·news_agreement
              − penalties (volatility, concentration, low liquidity)
dedupe  one card per asset, strongest reason first
merge   with the user's personal chances → Chances feed
```
- Strategy registry: modules with `appliesTo(asset)`, `evaluate()`, `backtest()`.
- Start small and deep (gold karats, 5–6 currencies, top certificates/funds, ~10 coins, EGX30),
  then widen.
- Every card stores numbers *and* reasons (pattern, matches, headlines) for the "Why?" view.
- Engine runs in TypeScript in the worker; a Python service (pandas/scikit-learn) can be added
  later for heavier models, writing to the same tables.

### 11.5 Chances feed (main screen of the module)
- Ranked cards: asset or personal, action (buy / wait / convert now / lock certificate / move
  money / cancel subscription), odds, expected net gain in EGP for the suggested amount, horizon,
  risk badge, "Why?".
- Filters: All · Gold · Currencies · Certificates & funds · Stocks · Crypto · My money · Watchlist.
- Detail: chart, matched history, news with labels, cost breakdown, "I acted on this".
- Track record: hit rate per strategy and asset, after costs.

### 11.6 Gold example — data
- Global gold (XAU/USD) daily history (10–20 years) + USD/EGP history.
- **Local price per gram** for 24K/21K/18K and the gold pound, buy and sell, from Egyptian
  gold-price publishers / dealers (admin-entered or collected daily at first).
- Theoretical price = (XAU/USD ÷ 31.1035) × USD/EGP × purity (24K 1.000, 21K 0.875, 18K 0.750).
  The **gap between local and theoretical price** is itself a signal (it often reflects
  expectations about the pound).
- Workmanship fee and buy-back discount per product type (bars, coins, jewellery).

### 11.7 Gold example — analysis
1. **Features:** change vs 7/30/90 days, moving averages (20/50/200), RSI(14), 30-day volatility,
   distance from 52-week high/low, local premium vs theoretical, month of year, USD/EGP trend,
   upcoming CBE/Fed decisions.
2. **Historical matches:** past days with similar features → distribution of 30-day returns
   (count, % up, median, p10, p90).
3. **News:** last 7 days of headlines (gold, Fed, CBE, inflation, EGP, geopolitics) → each labelled
   bullish/bearish/neutral with a reason (keyword rules first, LLM classifier later) → score −1…+1.
4. **Signal:**
   ```
   STRONG_BUY  p_up ≥ 0.65, news > 0.2, net_return > threshold
   BUY         p_up ≥ 0.58, news ≥ 0,   net_return > 0
   WAIT        otherwise / extreme volatility
   SELL_HINT   holders: target hit, 30 days passed, or pattern turns down
   ```
   Thresholds come from the backtest, not guesswork.
5. **Backtest:** walk-forward, no look-ahead; hit rate, average net return, drawdown, signals per
   year; compared with "buy a fixed amount of gold every month". If it doesn't beat that, the
   honest advice shown is "save in gold monthly".

### 11.8 Gold example — user flow
1. Investment profile: risk level, horizon, max % of spare money, allowed asset classes,
   preferred gold form.
2. Gold screen: today's price per gram (24K/21K/18K, gold pound), chart, change vs last month,
   signal badge.
3. Chance card:
   > 21K gold is **4.2% below** last month. In **25 similar moments** since 2010, it was higher
   > 30 days later **72%** of the time (median **+3.1%**, worst 10% **−2.4%**). News this week:
   > **mostly positive**. After an estimated **1.5%** workmanship/buy-back cost, expected net:
   > **+1.6%**. You could invest up to **5,000 EGP** of spare money.
   > *Information only, not financial advice.*
4. "I bought" → holding (grams, karat, price, workmanship, dealer).
5. Tracker → current value at **buy-back** price, P/L, target, days held; sell alerts.
6. "I sold" → realised P/L; track record. Gold also feeds net worth and zakat.

### 11.9 Safe to invest
```
safe_to_invest = cash & bank balances
               − remaining bills, installments, gam'eya, family support this cycle
               − reserved goal and sinking-fund money
               − emergency-fund target (must already be met)
               − buffer (1 week of average spending)
suggested      = min(safe_to_invest × risk_pct, per-chance cap)
volatile assets (crypto, small stocks) are sized down by their risk badge
```

### 11.10 Data sources (to evaluate on price, licence, limits)
| Data | Candidates |
|---|---|
| Global gold / silver | Metals-API, GoldAPI, MetalpriceAPI, Nasdaq Data Link |
| Local gold prices (EGP) | Egyptian gold-price publishers / dealers (admin-entered or collected daily) |
| FX (USD/EGP etc.) | CBE published rates, bank rates, FX APIs |
| Certificates & savings rates | Banks' published rates (admin-entered, updated on change) |
| Funds | Fund managers' published NAVs |
| EGX stocks | EGX official data / licensed vendors (EODHD, Twelve Data, etc. — check EGX coverage) |
| Crypto | **Binance public market-data API** (prices, candles), CoinGecko |
| Inflation & rates | CBE / CAPMAS releases, CBE MPC calendar, FRED for US data |
| News | NewsAPI, GDELT, Marketaux; Egyptian business news RSS feeds |
| Sharia screening | Islamic indices/fund lists, screening provider |

### 11.11 Extra tables
> Built in milestone 8: `assets` (with `cost_bps` in place of `asset_cost_models`), `asset_prices`
> (close only), `strategies`, `backtest_runs` (in and out of sample in one row, `passed`),
> `opportunities` (+ `outcome_bps` for the live record), `invest_profiles`. "Not now" on a market
> chance uses `chance_dismissals`.
```
assets              id, symbol, name, class ('gold'|'silver'|'fx'|'certificate'|'fund'|'stock'|
                    'crypto'), currency, exchange, sharia_status, is_active
asset_prices        asset_id, date, open, high, low, close, volume, source
asset_cost_models   asset_id, provider, spread_pct, fixed_fee_minor, notes
gold_local_prices   date, karat_or_product, buy_minor_per_gram, sell_minor_per_gram,
                    workmanship_minor, source
deposit_products    provider, product, type ('fixed'|'variable'), term_months, rate_pct,
                    payout ('monthly'|'quarterly'|'maturity'), min_amount_minor, sharia, updated_at
macro_series        key ('egypt_cpi'|'cbe_rate'|...), date, value
news_articles       id, published_at, source, title, url, summary
news_sentiment      article_id, asset_id, label, score, reason
strategies          id, key, version, description, applies_to_classes, is_enabled
backtest_runs       id, strategy_id, asset_id, period, sample ('in'|'out'), hit_rate,
                    avg_net_return, max_drawdown, n_signals
opportunities       id, scope ('market'|'personal'), user_id NULL, asset_id NULL, strategy_id,
                    date, action, horizon_days, p_up, median_return, p10_return, p90_return,
                    n_matches, news_score, net_expected_return, real_expected_return, score,
                    risk_level, reasons JSONB, expires_at
user_opportunity_state  user_id, opportunity_id, status ('new'|'seen'|'dismissed'|'acted')
chance_dismissals   user_id, chance_id, until   -- built in milestone 7: personal chances are
                    computed on each request (not stored); "Not now" hides one for 30 days
investment_profiles user_id, risk_level, horizon_days, max_pct, allowed_classes[], preferred_gold_form
watchlist           user_id, asset_id
holdings            id, user_id, account_id, asset_id, quantity, unit ('gram'|'share'|'unit'|
                    'coin'|'ccy'), karat NULL, buy_price_minor, buy_currency, fees_minor,
                    bought_at, provider, target_price_minor NULL, opportunity_id NULL, status
holding_sales       id, holding_id, quantity, sell_price_minor, fees_minor, sold_at
conversions         id, user_id, from_ccy, to_ccy, amount_minor, rate, fee_minor, provider, at
```

### 11.12 Extra endpoints
> Built in milestone 8: `GET /chances?type=all|personal|<class>` (personal + market),
> `GET/PUT /invest/profile`, `GET /invest/safe-to-invest`, `GET /invest/track-record`.
```
GET  /invest/profile   PUT /invest/profile
GET  /chances?type=all|gold|fx|deposits|stocks|crypto|personal
GET  /chances/:id      POST /chances/:id/dismiss | /chances/:id/acted
# Built in milestone 7 (personal only): GET /chances · POST /chances/:id/dismiss · DELETE /chances/dismissed
GET  /assets?class=…   GET /assets/:id/prices?range=1y   GET /assets/:id/news
GET  /deposits/compare?amount&term
GET  /watchlist        POST/DELETE /watchlist/:assetId
GET  /invest/safe-to-invest
GET  /holdings         POST /holdings   POST /holdings/:id/sell
GET  /conversions      POST /conversions
GET  /invest/track-record?strategy&asset
```

### 11.13 Worker layout
> Built in milestone 8 inside the API package, so it shares Prisma and the config:
> `apps/api/src/engine/` (features, odds, strategies, signal, backtest, asset plugins),
> `apps/api/src/worker/` (prices, jobs, `index.ts` = the worker), `apps/api/src/cli/` (ingest,
> backtest). Personal chances live in `packages/shared/src/chances.ts`; the ranker in
> `packages/shared/src/invest.ts`. It can move to `apps/worker` when it needs its own deploy.
```
apps/worker/
├─ ingest/      # adapters: global gold, local gold, FX/CBE, deposit rates, funds, Binance, EGX, news, macro
├─ assets/      # plugins per class: cost model, hours, Sharia rule
├─ strategies/  # appliesTo / evaluate / backtest
├─ personal/    # subscriptions, idle cash, surplus, installments, gam'eya, inflation drag
├─ ranker/      # scoring, user filters, dedupe
├─ backtest/    # walk-forward CLI → backtest_runs, auto-enable/disable strategies
└─ jobs.ts      # schedules: crypto & FX intraday, gold/EGX daily, news hourly, rates daily
```

---

## 12. Milestones

1. ✅ **Scaffold** (done 2026-12-20): monorepo, Docker (Postgres + Redis), Prisma schema + seed (currencies, Egyptian
   categories and bill templates), Express skeleton (health, email + Google auth), Expo shell with
   theme, navigation and RTL-safe layout.
2. ✅ **Core money model** (done 2026-12-21): accounts (bank, cash, wallet, Binance, broker), multi-currency
   transactions, transfers, refunds, FX rates.
3. ✅ **Onboarding + dashboard** (done 2026-12-21): incomes (fixed/irregular/foreign), bills, installments, gam'eya,
   emergency fund, first goal; safe-to-spend with all edge cases unit-tested.
4. ✅ **Transactions, analytics, budgets, subscriptions** (done 2026-12-21): spending by category
   and by day (Egypt calendar days, net of refunds, bills included), search and filters, merchant
   memory, monthly budgets (total + per category, carried over, alerts at 80% and 100%), bills due
   this week, subscriptions with yearly cost.
5. ✅ **Goals, sinking funds, debt payoff, inflation view** (done 2026-12-22): money put aside
   for (or taken out of) goals and yearly costs (as labels: it stays in the accounts), progress and
   "on track" per goal, sinking funds (Ramadan, Eid, summer, school, car license…) whose monthly share is
   reserved before safe-to-spend, expenses "paid from savings", debt payments (optionally recorded as an
   expense) with payoff month, interest, "what if I pay more" and a snowball/avalanche plan, and an
   inflation view from a yearly rate the user enters (official CBE/CAPMAS figure).
6. ✅ **Zakat & giving** (done 2026-12-22): opt-in; nisab from 85 g of gold at a price the user
   enters (21K by default, 24K optional), zakatable = accounts + gold and other wealth − debts due
   now + zakat already paid this year, 2.5% when at least the nisab, lunar year (354 days) from a
   start day the user sets, monthly set-aside, payments (optionally recorded as a Charity expense),
   and giving this year (zakat + sadaqa). Always labelled "an estimate, confirm with a scholar".
7. ✅ **Personal chances** (done 2026-12-22): computed from the user's own data on each request,
   ranked, with "Not now" (hidden 30 days): emergency fund (3 months of spending), zakat due within
   90 days, gam'eya payout this/next month, a category going ≥ 20% faster than usual, extra
   payment on the debt that saves the most interest, last month's budget surplus to a goal, money
   with no job beyond a month of spending (with the inflation loss at the user's rate), a jump in a
   varying bill (utilities, internet & mobile), two streaming or music subscriptions. Best chance
   on Home.
8. ✅ **Engine core** (done 2026-12-22): asset-class plugins (round-trip cost, risk, priced or not),
   daily features (returns, moving averages, RSI, volatility, distance from the 1-year high),
   three strategies (dip, trend, similar days) whose odds use only days already known then,
   BUY/STRONG BUY with fixed thresholds, walk-forward backtest (first 60% / last 40%) that switches
   a strategy/asset pair on only if out of sample it has ≥ 10 signals, ≥ 55% hits after costs and
   beats simply buying; `npm run ingest` (CSV prices), `npm run backtest`, `npm run worker`
   (signals hourly, live outcomes every 6 h); investment profile, safe to invest, ranker (one card
   per asset, sized from safe to invest, smaller for volatile assets), market cards in the Chances
   feed only once the emergency fund is full, and a track record (out of sample + live).
   Real prices arrived in milestone 9 part 1. News sentiment is neutral until milestone 9 adds it.
9. **Phase A assets:** gold (local + global), FX, certificates & funds, crypto (Binance) — with
   news sentiment, holdings and conversions tracking.
   - 🟡 Part 1 done (2026-12-22): price sources. Gold 24K per gram and USD/EGP from
     livepriceofgold.com (the page the user's own budget sheet reads); world gold (PAX Gold),
     Bitcoin and Ethereum daily history from Binance's market-data host `data-api.binance.vision`
     (api.binance.com refuses some server locations). 21K = 24K × 21/24. The worker fetches every
     hour before the signals (`npm run prices` once by hand); market-shut days and jumps over 25%
     are not saved. `GET /invest/prices`; "Today's prices" on the Chances tab; zakat settings can
     fill in today's 21K price. Local gold and USD have no history on the page, so they build it
     day by day (400 days before their backtest, or load history with `npm run ingest`).
   - 🟡 Part 2 done (2026-12-22):
     - **Holdings** (`holdings` table, `GET/POST/PUT/DELETE /holdings`, "What I own" screen):
       gold by grams + karat, US dollars, Bitcoin/Ethereum, and bank certificates (rate, term,
       payout). Valued at the latest saved prices, with the gain on what was paid; certificate
       interest follows its payout dates. Counted in net worth (accounts + holdings) and in zakat
       (gold at the zakat settings' price so it matches the nisab).
     - **Certificates are entered by the user** (no scraped bank rates). "Compare a certificate"
       (`GET /invest/compare-certificate`): real gain after the user's inflation figure, and what
       local gold, the dollar and world gold did over the same length of time (only where the app
       has enough saved prices).
     - **News**: Google News search feeds (Arabic for local gold and the dollar, English for world
       gold and crypto) into `news_items`; each headline is "up", "down" or neither by word lists.
       News = (up − down) / headlines of the last 3 days (0 under 5 headlines): STRONG BUY needs it
       above 0.2 and mostly-bad news holds a BUY back. The market card shows the count and the
       latest 3 headlines. Google allows these feeds for personal, non-commercial use only: a public
       release needs a licensed news source.
   - ✅ Part 3 done (2026-12-22):
     - **Funds** in "What I own": name, units and a unit price the user types (and updates); no
       free live source for Egyptian fund prices.
     - **Buying from an account:** a holding can say which EGP account paid for it. That account
       goes down by the cost as an `invest` movement, which isn't spending (budgets and
       safe-to-spend ignore it, like a transfer).
     - **Selling / converting:** "I sold it" sells all or part (grams or units; a certificate whole,
       broken early or matured) into an EGP account as a `divest` movement, which isn't income. A
       part becomes its own sold item with its share of the cost and of the purchase. Sold items
       show the gain made; a sale can be undone.
     - **"I bought it"** on a market chance opens the form for that market with the suggested amount.
     - Purchases and sales can only be changed from "What I own" (the transactions list opens them there).
10. ✅ **Phase B** (done 2026-12-22):
    - **EGX stocks:** 8 big, much-traded companies (CIB, Talaat Moustafa, Telecom Egypt, Eastern
      Company, Elsewedy Electric, Abu Qir Fertilizers, EFG Holding, Fawry) with daily closes from
      Yahoo Finance's chart data (`<code>.CA`, about 16 years of history). Yahoo is unofficial and
      for personal use only: a public release needs a licensed EGX feed (see §13). The EGX30 index
      itself has no usable history there, so it isn't shown.
    - **Silver:** 999 silver per gram in EGP from livepriceofgold.com's silver page (built day by
      day), plus world silver in dollars (Yahoo `SI=F`, years of history) so the engine can test
      strategies on silver now, like world gold.
    - The engine runs on the new markets as on the rest (stock and silver strategies switch on only
      if they beat just buying out of sample). News feeds in Arabic for each stock and for silver.
    - **What I own:** silver (grams, purity 999/925/800) and EGX shares (whole shares), valued at
      the latest price and counted in net worth and zakat like the rest; bought from and sold into
      accounts as in milestone 9.
    - **Price alerts** (`price_alerts`): "tell me when <price> goes above/below <number>" for any
      market followed, plus 21K gold. Checked by the worker after each price update and when the
      app reads them; only prices from the day the alert was set count. Shown on Home and in
      Chances until dismissed; can be watched again or deleted. No phone notifications yet.
11. **Polish**
    - ✅ Part 1 (done 2026-12-22):
      - **Loading and error states:** every screen shows a spinner while loading and, if a request
        fails, says so in plain words ("You're offline" / "This didn't load") with *Try again*,
        instead of spinning forever.
      - **My data:** `GET /me/export?format=csv|json`. The CSV has the transactions, oldest first,
        with names in place of ids; cells a spreadsheet would run as formulas are made plain; a BOM
        for Arabic in Excel. The JSON has every table of the user, without password hashes, Google
        ids or tokens. On phones the file opens the share sheet; on the web it downloads.
      - **Delete the account:** `POST /me/delete` with the email (and the password for password
        accounts) removes the user and all their rows in one database transaction.
      - **Security checks:** cross-user tests on every kind of id, rate limits (per user for export
        and delete, per address overall, and on token refresh), 413 for big bodies, database
        "not found" answers no longer show as 500s.
    - Next: phone notifications (bills, price alerts), EAS builds for the stores (needs the
      developer's Expo account).
11. **Polish:** empty/loading/error states, security, export/delete, EAS builds.

---

## 13. Remaining open questions

- EGX data: Yahoo Finance (unofficial, personal use) is used for now. Before a public release: a licensed
  end-of-day feed (EGX or a vendor such as EODHD / Twelve Data).
- Nisab and zakat method defaults (gold karat, how stocks/crypto count) — confirm with a scholar /
  Dar al-Ifta guidance.
- Legal review of the investment-information features before public launch.
