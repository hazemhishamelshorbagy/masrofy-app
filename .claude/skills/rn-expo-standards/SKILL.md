---
name: rn-expo-standards
description: Coding standards for the Masrofy React Native / Expo app (TypeScript, Expo Router, styling, state, forms, RTL). Use when writing, refactoring or reviewing any screen, component, hook or styling code in this repo.
---

# React Native / Expo standards for Masrofy

## Stack
- Expo (managed workflow) with **Expo Router** for file-based navigation under `src/app/` (Expo SDK 58 layout).
- **TypeScript strict mode**. No `any`; use `unknown` and narrow it.
- Install native packages with `npx expo install <pkg>` (not `npm install`) so versions match the Expo SDK.

## Project layout
The repo is an npm-workspaces monorepo (see `docs/PROJECT_PLAN.md` §5). The mobile app lives in `apps/mobile/`:
```
apps/mobile/src/app/             # routes only (screens, layouts); keep them thin
apps/mobile/src/components/      # reusable UI, one component per file
apps/mobile/src/features/<name>/ # feature code: components, hooks, api, types
apps/mobile/src/lib/             # app-only helpers (dates, formatting)
apps/mobile/src/store/           # Zustand stores
apps/mobile/src/theme/           # colors, spacing, typography tokens
apps/mobile/src/i18n/            # t() and the en.ts strings file
packages/shared/                 # zod schemas, types, money helpers shared with the API
```
- Screens in `src/app/` compose components from `src/`; business logic lives in hooks or `src/lib`, never inline in JSX.
- Import with the `@/` alias pointing at `src/`.

## Components
- Function components with named exports; props typed with a `type Props = {...}`.
- Keep components under ~150 lines; extract subcomponents or hooks past that.
- Lists: always `FlatList`/`FlashList` with a stable `keyExtractor`; never `.map()` inside a `ScrollView` for unbounded data.
- Memoise only where a profiler or a list row shows the need (`React.memo`, `useCallback` for row handlers).

## Styling
- Use `StyleSheet.create` (or the chosen styling library, once added) with tokens from `src/theme`; no raw hex colors or magic numbers in components.
- **Light theme only** (user decision, 2026-12-21): no dark mode. Get colors from `useTheme()`, never per-component checks of the color scheme.
- **RTL-ready**: Arabic is planned. Use `start`/`end` (`marginStart`, `paddingEnd`, `textAlign: 'auto'`) instead of `left`/`right`. Mirror directional icons (arrows, chevrons) in RTL.
- Touch targets at least 44×44; every pressable gets `accessibilityRole` and `accessibilityLabel`.

## State and data
- Server/async data: TanStack Query (`useQuery` / `useMutation`) with typed query keys.
- Local UI state: `useState`/`useReducer`. Shared client state: a small store (e.g. Zustand) in `src/store`.
- Persisted data goes through one storage module; tokens and secrets only in `expo-secure-store`. Never call storage APIs directly from components.

## Forms
- React Hook Form + Zod schema; infer the TS type from the schema (`z.infer`).
- Amount inputs use `keyboardType="decimal-pad"` and are parsed with the helpers in the `expense-domain` skill — never `parseFloat` on raw input.

## Text and i18n
- **English first, RTL-ready**: Arabic comes later without rework. No hard-coded user-facing strings; use the i18n `t()` function with keys in the `en` file (add `ar` when Arabic lands).
- Format numbers, money and dates through `src/lib` helpers so locale and digits stay consistent.

## Platform
- Test on both iOS and Android when touching layout, keyboard, or native modules.
- Use `SafeAreaView`/`useSafeAreaInsets` for screens; `KeyboardAvoidingView` on forms.
