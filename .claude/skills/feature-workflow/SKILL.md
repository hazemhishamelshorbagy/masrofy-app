---
name: feature-workflow
description: Step-by-step workflow for building a new feature or screen in Masrofy, from plan to commit. Use when the user asks to add, build or implement a feature, screen or flow.
---

# Feature workflow

1. **Understand** — check `docs/PROJECT_PLAN.md` for the feature's scope and phase, then restate the feature in one or two sentences. Identify the screens, data and domain rules involved (read the `expense-domain` and `rn-expo-standards` skills). Ask only if a decision truly changes the design.
2. **Plan** — list the files to add or change under `apps/mobile/app/`, `apps/mobile/src/features/<feature>/`, `packages/shared/` and, if needed, `apps/api/`, the types, and the tests. For anything larger than a single screen, share the plan before coding.
3. **Types and logic first** — write types, Zod schemas and pure helpers in `packages/shared` (if the API needs them too) or the feature folder, with unit tests.
4. **UI** — build components, then wire the screen in `app/`. Add all strings to the `en` translation file. Check the layout is RTL-safe. The app is light theme only, so don't add dark-mode styles.
5. **Verify** — run, and fix until clean:
   ```bash
   npx tsc --noEmit
   npx eslint .
   npm test --workspaces
   ```
   (Jest + RN Testing Library for mobile, Vitest + Supertest for API/worker.)
   When the change is visual, start the app (`npx expo start`) or describe what was not verified.
6. **Review** — go through the `review-checklist` skill before calling the work done.
7. **Commit** — small, focused commits with an imperative subject (`Add monthly budget screen`). One feature per branch. Do not commit secrets or `.env` files.

8. **Arabic report** — write the report with the `arabic-report` skill, as `CLAUDE.md` requires, and commit it with the work.

Report at the end: what was built, what was tested, and anything not verified.
