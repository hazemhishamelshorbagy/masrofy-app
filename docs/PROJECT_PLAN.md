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

## 10. Milestones

1. **Scaffold:** monorepo, Docker Postgres, Prisma schema + seed, Express skeleton (health, auth),
   Expo app with theme + navigation shell.
2. **Onboarding + Dashboard:** income/bills/goal endpoints, safe-to-spend service (unit-tested),
   Home screen.
3. **Transactions + Spending:** add/edit/delete, analytics, budgets + alerts.
4. **Goals:** CRUD, contributions, auto-save logic + pause rule.
5. **Zakat & Giving:** profile, assets, calculator, payments, donations.
6. **Polish:** empty/loading/error states, settings, faith-layer toggle, tests, EAS build.

---

## 11. Open questions

- Expo (managed) OK, or do you need bare React Native CLI?
- Prisma OK, or prefer Knex / raw SQL?
- Auth: email+password only, or also phone OTP / Google / Apple sign-in?
- Languages: English only for MVP, or Arabic + RTL from day one?
- Gold price for nisab: user-entered, or fetch from a live API?
- Deployment target for the API + DB (Railway, Render, Fly, AWS, Vercel + Neon…)?
