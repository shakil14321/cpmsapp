# POMS Mobile

React Native (Expo SDK 58) mobile client for **POMS** — Production Orders Management
System. The Django REST backend lives in [`../pms/backend`](../pms/backend); the
web frontend in [`../pms/frontend`](../pms/frontend).

## Status

| Phase | Scope | Status |
|---|---|---|
| 0 | Project foundation: deps, env config, folder structure | ✅ Done |
| 1 | API client (SecureStore + JWT refresh) & authentication | ✅ Done |
| 2 | App shell: NativeTabs, sidebar drawer, dashboards | ⏳ Next |
| 3 | Orders read + My Work status updates | ⏳ |
| 4+ | Order creation, bulk actions, employees, targets, reports, admin | ⏳ |

## Requirements

- Node.js 20+
- Expo CLI (via `npx expo`, never the deprecated global `expo-cli`)
- A running POMS backend (see `pms/backend`), default `http://localhost:8000`

## Getting started

```bash
npm install

# Point the app at your backend (must be an ABSOLUTE URL on native):
#   physical device:    edit .env.development → http://<your-LAN-IP>:8000/api/v1
#   Android emulator:   http://10.0.2.2:8000/api/v1
#   iOS simulator:      http://localhost:8000/api/v1

npx expo start          # dev server; press a / i / w for Android / iOS / web
```

> **Note:** `expo-secure-store` has limited functionality in Expo Go. Use a
> development build (`npx expo run:android` / `npx expo run:ios`) once Phase 1
> lands.

## Environment variables

Expo inlines `EXPO_PUBLIC_*` variables from `.env*` files (SDK 58 loads
`.env.development` in dev mode and `.env.production` for production builds).
See `.env.example` for the full list.

- `EXPO_PUBLIC_API_BASE_URL` — API root, **absolute** `http(s)://…/api/v1`
- `EXPO_PUBLIC_APP_NAME` — display name

Never put secrets in `EXPO_PUBLIC_*` variables — they ship in the JS bundle.
Machine-specific overrides go in `.env.<mode>.local` (gitignored).

## Project structure

```
src/
├── app/                 # Expo Router screens (routes only)
│   ├── _layout.tsx      # Root stack + QueryClient + SessionProvider
│   ├── index.tsx        # Session landing (→ /(tabs) in Phase 2)
│   ├── login.tsx        # Sign in (RHF + zod, 429 lockout countdown)
│   ├── forgot-password.tsx  reset-password.tsx
│   ├── verify-email.tsx     accept-invitation.tsx
├── features/
│   └── auth/            # authApi, SessionContext (can/canAny/hasScope), schemas
├── lib/
│   ├── api/             # config, tokens (SecureStore), client (Axios +
│   │                    #   collapsed refresh), errors, shared types
│   └── utils/           # applyApiError form mapping, …
├── components/
│   ├── ui/              # Button, TextField
│   ├── guards/          # RequireAuth, RequirePermission
│   └── feedback/        # LoadingView/StateView, FormError
├── hooks/               # useTheme, useColorScheme, useAccess
└── constants/           # Colors, spacing, fonts
```

## Commands

```bash
npm run start      # npx expo start
npm run android    # npx expo start --android
npm run ios        # npx expo start --ios
npm run web        # npx expo start --web
npm run lint       # npx expo lint
npx tsc --noEmit   # typecheck
npx expo-doctor    # diagnose dependency/config issues
```

Run `npm run lint` and `npx tsc --noEmit` before declaring any task done.

## Conventions

- **Routes** live in `src/app/`; everything else stays outside it.
- Install packages with `npx expo install <pkg>` (resolves SDK-compatible versions).
- Never import from `@react-navigation/*` (Expo Router SDK 56+).
- `ios/` and `android/` directories are generated (CNG) — configure native
  behavior in `app.json` / config plugins, never by hand.
- Before touching any Expo/RN API, check the SDK 58 docs:
  `https://docs.expo.dev/versions/v58.0.0/` (see `AGENTS.md`).
