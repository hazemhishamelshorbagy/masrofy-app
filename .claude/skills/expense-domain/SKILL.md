---
name: expense-domain
description: Domain rules for Masrofy expenses — money representation, currencies (EGP default), categories, dates, budgets and totals. Use whenever code creates, stores, calculates, formats or displays expenses, amounts, budgets or reports.
---

# Masrofy expense domain rules

## Money
- **Store amounts as integers in minor units** (piasters for EGP: 1 EGP = 100 piasters). Never store or sum floats.
- Type: `type Money = { amountMinor: number; currency: CurrencyCode }`. Keep `currency` beside every amount.
- Parse user input with a single helper (`parseAmount(input, currency) -> number | null`) that:
  - accepts Western (`0-9`) and Arabic-Indic (`٠-٩`) digits, and `.`, `٫` or `,` as the decimal separator;
  - rejects negatives, empty input and more decimal places than the currency allows;
  - returns minor units.
- Format with one helper (`formatMoney(money, locale)`) built on `Intl.NumberFormat`; never concatenate symbols by hand.
- Never add amounts of different currencies. Totals are grouped per currency unless an explicit conversion with a stored rate is applied.

## Currency
- Default currency is **EGP**. Use ISO 4217 codes (`EGP`, `USD`, `SAR`, ...).
- Minor-unit digits come from the `currencies.minor_digits` table / the money helpers in `packages/shared`, not hard-coded `/ 100` scattered through the code.

## Transaction model
The source of truth is the data model in `docs/PROJECT_PLAN.md` §6; types and zod schemas live in `packages/shared`.
- Every money movement is a `transactions` row with `amount_minor` (always > 0), `currency`, `fx_rate_to_base`, and a `type` (`expense`, `income`, `transfer`, `refund`, `bill`, `goal_transfer`, `investment`). Direction comes from `type`, never from a negative amount.
- `occurred_at` is when it happened (ISO with offset); keep it separate from creation time.
- An expense has exactly one category. Deleting a category reassigns its transactions to "Other", never deletes them.

## Categories
- Default categories (`user_id` NULL) have stable ids and translatable names; the Egypt defaults and bill templates are listed in `docs/PROJECT_PLAN.md`.
- User categories have a name, icon and color; names are unique per user, case-insensitive.

## Dates and periods
- Store timestamps in ISO 8601 with offset; compute "today", "this month" etc. in the device's local time zone.
- Month boundaries: from the 1st 00:00 local to the 1st of next month, exclusive. If a custom month start day is added, centralise it in one helper.
- Display dates via locale-aware helpers (English now, Arabic later; Gregorian calendar).

## Budgets and reports
- Budgets are per category (or overall) per period, in minor units of one currency.
- Progress = spent / budget, computed in integers; show over-budget explicitly rather than clamping silently.
- Report sums must equal the sum of the listed expenses exactly — add a test when you add a report.

## Tests required
Any change to money parsing, formatting, totals or period boundaries needs unit tests covering: Arabic-Indic digits, decimal separators, rounding edge cases, zero/negative rejection, and month boundaries.
