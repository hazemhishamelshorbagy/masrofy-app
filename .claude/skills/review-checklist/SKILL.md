---
name: review-checklist
description: Checklist Claude runs before calling a Masrofy change done, or when asked to review code or a pull request. Covers correctness, money handling, RTL/i18n, accessibility, performance and tests.
---

# Review checklist

Go through each item for the changed code. Report findings as: file:line — problem — suggested fix. Say plainly when a check could not be run.

## Correctness
- [ ] Types compile (`npx tsc --noEmit`); no new `any`, `@ts-ignore` or non-null `!` without a reason.
- [ ] Loading, empty and error states are handled for every async screen.
- [ ] No stale closures or missing hook dependencies; effects clean up subscriptions/timers.

## Money and data (see `expense-domain`)
- [ ] Amounts are integer minor units; no float arithmetic on money.
- [ ] Input parsed with the shared helper; output formatted with `formatMoney`.
- [ ] No sums across different currencies.
- [ ] Date ranges use the shared period helpers and local time zone.

## UI, i18n and accessibility
- [ ] No hard-coded user-facing strings; keys exist in the `en` file.
- [ ] Layout uses `start`/`end` (RTL-ready); directional icons can mirror.
- [ ] Colors and spacing come from theme tokens (light theme only; no dark-mode styles).
- [ ] Pressables have accessibility role and label; targets ≥ 44pt.

## Performance
- [ ] Long lists use `FlatList`/`FlashList` with `keyExtractor`.
- [ ] No heavy work in render; expensive derivations memoised.

## Tests and hygiene
- [ ] New logic has unit tests; money/date changes cover the edge cases listed in `expense-domain`.
- [ ] `npx eslint .` and `npm test --workspaces` pass.
- [ ] An Arabic report was written in `docs/reports/` (see `arabic-report`).
- [ ] No leftover `console.log`, commented-out code, secrets or `.env` files.
- [ ] Native packages added with `npx expo install`.
