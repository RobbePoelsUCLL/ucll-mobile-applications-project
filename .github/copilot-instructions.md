# Copilot instructions

## Project shape

This is an Expo Router project targeting React Native for iOS/Android and React Native Web for the PWA. `app/` contains file-based routes: the root layout initializes shared auth state, `/login` is the sign-in screen, and `(app)/` is the authenticated route group. The group layout handles loading and redirects unauthenticated users; keep access control there rather than duplicating it in each screen.

Shared application code lives in `src/`: reusable UI in `components/`, Supabase setup in `lib/`, backend operations in `services/`, Zustand state in `state/`, and domain types in `types/`. Keep screens focused on presentation and navigation, and put backend calls in services. `src/components/primitives/` is the cross-platform UI primitive library; its public exports are collected in `index.ts`, and the primitive stories are used by Storybook.

Supabase credentials are read from `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `src/lib/supabase.ts`. Do not put credentials in source control. Auth is currently managed through `useAuthStore`; coordinate changes to sign-in/session behavior with the root and authenticated layouts.

The course target includes a working PWA and native app, Supabase login, unit and Cypress E2E tests, at least one native capability, accessible UX (screen-reader support and text resizing), and settings/profile editing. Treat these as requirements to implement, not as features already present in this starter.

## Commands

Run commands from the repository root:

- `npm start` — start Expo.
- `npm run web` — start the web/PWA target.
- `npm run android` / `npm run ios` — run on a native platform.
- `npm run build:android` — assemble an Android debug build (requires the generated `android/` project).
- `npm run storybook` — start the component Storybook on port 6006.
- `npm test` — run the unit tests.
- `npm test -- src/domain/locationSelection.test.ts` — run the location-selection unit tests only.
- `npm run cypress:open` — open Cypress.
- `npm run cypress:run` — run the Cypress E2E suite.
- `npx cypress run --spec cypress/e2e/login.cy.ts` — run one E2E spec.
- `npx tsc --noEmit` — run the TypeScript compiler without emitting files.

Cypress uses `http://localhost:8081` as its base URL. Start the web app before running Cypress. The current successful-login spec requires a valid Supabase test account. There is no configured lint script in `package.json`.

## Conventions

- Add screens as Expo Router route files under `app/`; keep authentication-gated screens inside `(app)/`.
- Build shared cross-platform UI from the existing primitives and keep platform-specific behavior isolated when a native feature cannot be shared with web.
- Put Supabase queries and mutations in service modules, map database snake_case rows to the app's camelCase domain types there, and surface Supabase errors rather than silently treating failures as success.
- Use the `@/*` TypeScript path alias for modules under `src/` where consistent with nearby code. Re-export shared types from `src/types/index.ts` and services from `src/services/index.ts` when adding public modules.
- Cypress selectors use `data-testid`; keep stable test IDs on interactive controls and use them in E2E tests rather than relying on styling or layout.
- Component stories live beside primitives as `*.stories.tsx`; `.storybook/main.ts` discovers stories from `src/components/primitives/`.
- Preserve React Native cross-platform and accessibility behavior in shared components. In particular, controls should expose suitable accessible names/roles and must not prevent text scaling.
