---
name: rn-expo-standards
description: Coding standards for the Masrofy React Native / Expo app (TypeScript, Expo Router, styling, state, forms, RTL). Use when writing, refactoring or reviewing any screen, component, hook or styling code in this repo.
---

# React Native / Expo standards for Masrofy

## Stack
- Expo (managed workflow) with **Expo Router** for file-based navigation under `app/`.
- **TypeScript strict mode**. No `any`; use `unknown` and narrow it.
- Install native packages with `npx expo install <pkg>` (not `npm install`) so versions match the Expo SDK.

## Project layout
```
app/                 # routes only (screens, layouts); keep them thin
src/components/      # reusable UI, one component per file
src/features/<name>/ # feature code: components, hooks, api, types
src/lib/             # pure helpers (money, dates, formatting)
src/store/           # app state
src/theme/           # colors, spacing, typography tokens
```
- Screens in `app/` compose components from `src/`; business logic lives in hooks or `src/lib`, never inline in JSX.
- Import with the `@/` alias pointing at `src/`.

## Components
- Function components with named exports; props typed with a `type Props = {...}`.
- Keep components under ~150 lines; extract subcomponents or hooks past that.
- Lists: always `FlatList`/`FlashList` with a stable `keyExtractor`; never `.map()` inside a `ScrollView` for unbounded data.
- Memoise only where a profiler or a list row shows the need (`React.memo`, `useCallback` for row handlers).

## Styling
- Use `StyleSheet.create` (or the chosen styling library, once added) with tokens from `src/theme`; no raw hex colors or magic numbers in components.
- Support light and dark mode via the theme, not per-component checks.
- **RTL**: the app targets Arabic and English. Use `start`/`end` (`marginStart`, `paddingEnd`, `textAlign: 'auto'`) instead of `left`/`right`. Mirror directional icons (arrows, chevrons) in RTL.
- Touch targets at least 44×44; every pressable gets `accessibilityRole` and `accessibilityLabel`.

## State and data
- Server/async data: TanStack Query (`useQuery` / `useMutation`) with typed query keys.
- Local UI state: `useState`/`useReducer`. Shared client state: a small store (e.g. Zustand) in `src/store`.
- Persisted data goes through one storage module; never call storage APIs directly from components.

## Forms
- React Hook Form + Zod schema; infer the TS type from the schema (`z.infer`).
- Amount inputs use `keyboardType="decimal-pad"` and are parsed with the helpers in the `expense-domain` skill — never `parseFloat` on raw input.

## Text and i18n
- No hard-coded user-facing strings; use the i18n `t()` function with keys in both `ar` and `en` files.
- Format numbers, money and dates through `src/lib` helpers so locale and digits stay consistent.

## Platform
- Test on both iOS and Android when touching layout, keyboard, or native modules.
- Use `SafeAreaView`/`useSafeAreaInsets` for screens; `KeyboardAvoidingView` on forms.
