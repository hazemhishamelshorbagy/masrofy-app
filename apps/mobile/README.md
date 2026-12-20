# Masrofy mobile app (Expo)

React Native app built with Expo SDK 58 and Expo Router.

```bash
cp .env.example .env      # set EXPO_PUBLIC_API_URL
npm run start             # then press a (Android), i (iOS) or w (web)
npm run typecheck && npm run lint && npm test
```

Layout:

- `src/app/`: routes only. `(auth)` holds sign-in/up; `(tabs)` holds Home · Spending · Chances · Goals · More.
- `src/components/`: shared UI (AppText, Button, TextField, Screen, EmptyState).
- `src/features/auth/`: auth API calls, forms, Google button.
- `src/lib/`: config, API client (auto refresh), secure storage.
- `src/store/`: Zustand stores.
- `src/theme/`: colors, spacing and fonts (PROJECT_PLAN §9).
- `src/i18n/`: `t()` with English strings in `en.ts`.

Read `AGENTS.md` for Expo-specific rules (use `npx expo install` to add native packages).
