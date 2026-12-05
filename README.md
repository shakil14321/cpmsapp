# POMS Mobile

React Native (Expo SDK 58) mobile client for **POMS** — Production Orders Management
System. The Django REST backend lives in [`../pms/backend`](../pms/backend); the
web frontend in [`../pms/frontend`](../pms/frontend).

## Status

| Phase | Scope | Status |
|---|---|---|
| 0 | Project foundation: deps, env config, folder structure | ✅ Done |
| 1 | API client (SecureStore + JWT refresh) & authentication | ✅ Done |
| 2 | App shell: NativeTabs, sidebar drawer, dashboards | ✅ Done |
| 3 | Orders read (list, search, filters, detail) + My Work status updates | ✅ Done |
| 4 | Order creation — single, separate (batch) and combined modes | ✅ Done |
| 5 | Employee directory + deactivate / reactivate lifecycle | ✅ Done |
| 6 | RBAC access workspace (roles, restrictions, superuser, effective access) | ✅ Done |
| 7 | Production targets (list + detail, achievement from completion credits) | ✅ Done |
| 8+ | Order tasks, target creation, roles/permissions/admin CRUD | ⏳ Next |

## Requirements

- Node.js 20+
- Expo CLI (via `npx expo`, never the deprecated global `expo-cli`)
- A running POMS backend (see `pms/backend`), default `http://localhost:8000`

## Getting started

```bash
npm install

# The Django dev server must be reachable from the phone:
python manage.py runserver 0.0.0.0:8000

# In development the app derives the API host from the Expo dev server it was
# loaded from, so a changed LAN IP needs no .env edit — only the port is
# configurable (EXPO_PUBLIC_API_PORT, default 8000). A non-LAN value in
# EXPO_PUBLIC_API_BASE_URL (a real domain) is always respected.

npx expo start          # dev server; press a / i / w for Android / iOS / web
```

> **Note:** `expo-secure-store` has limited functionality in Expo Go. Use a
> development build (`npx expo run:android` / `npx expo run:ios`) once Phase 1
> lands.

## Development build (recommended over Expo Go)

`expo-dev-client` is installed and `eas.json` has a `development` profile
(dev client, internal distribution, Android APK).

```bash
npx eas-cli@latest login                       # once
npx eas-cli@latest build --profile development --platform android
# or locally, with Android Studio / Xcode installed:
npx expo run:android
```

Install the resulting APK on the phone, then run `npx expo start` and open the
build instead of Expo Go. SecureStore then works fully, so the session survives
an app restart.

## Environment variables

Expo inlines `EXPO_PUBLIC_*` variables from `.env*` files (SDK 58 loads
`.env.development` in dev mode and `.env.production` for production builds).
See `.env.example` for the full list.

- `EXPO_PUBLIC_API_BASE_URL` — API root, **absolute** `http(s)://…/api/v1`
- `EXPO_PUBLIC_APP_NAME` — display name
- `EXPO_PUBLIC_API_PORT` — dev API port used by host auto-detection (default 8000)

Never put secrets in `EXPO_PUBLIC_*` variables — they ship in the JS bundle.
Machine-specific overrides go in `.env.<mode>.local` (gitignored).

## Project structure

```
src/
├── app/                     # Expo Router screens (routes only)
│   ├── _layout.tsx          # Root stack + QueryClient + SessionProvider
│   ├── (tabs)/              # Signed-in shell (RequireAuth)
│   │   ├── _layout.tsx      # Permission-filtered NativeTabs + Sidebar
│   │   ├── index.tsx        # Dashboard (reports | personal variant)
│   │   ├── production.tsx   # My work queue (per-department completion)
│   │   ├── orders.tsx       # Orders list (search, filters, pagination)
│   │   └── reports.tsx      # Reports hub → Production targets
│   ├── orders/[id].tsx      # Order detail (pushed from Orders / My work)
│   ├── orders/new.tsx       # Order creation (single / separate / combined)
│   ├── employees/index.tsx  # Employee directory (search, sort, pagination)
│   ├── employees/[id].tsx   # Employee detail + account lifecycle
│   ├── targets/index.tsx    # Target list (department/period/sort, pagination)
│   ├── targets/[id].tsx     # Target detail (achievement + definition)
│   ├── admin/users/[id].tsx # RBAC access workspace for one account
│   ├── login.tsx            # Sign in (RHF + zod, 429 lockout countdown)
│   ├── forgot-password.tsx  reset-password.tsx
│   ├── verify-email.tsx     accept-invitation.tsx
│   ├── profile.tsx          # Identity, roles, profile edit, resend verify
│   └── change-password.tsx
├── features/
│   ├── auth/                # authApi, SessionContext (can/canAny/hasScope), schemas
│   ├── dashboard/           # permission-aware dashboard (reports | personal)
│   ├── employees/           # directory, lifecycle, assignee options
│   ├── rbac/                # roles, restrictions, superuser, effective access
│   ├── targets/             # targetsApi, hooks, types, TargetProgress
│   ├── orders/              # ordersApi, hooks, types, batch helpers, CompleteButton
│   └── reports/             # reportsApi + TanStack Query hooks
├── components/
│   ├── ui/                  # Button, TextField, Card
│   ├── layout/              # ScreenHeader, Sidebar (slide-over drawer)
│   ├── guards/              # RequireAuth, RequirePermission
│   ├── shared/              # status badges, AuthenticatedImage
│   └── feedback/            # LoadingView/StateView, FormError, ApiErrorState
├── store/                   # useUiStore — sidebar open state (Zustand, UI only)
├── hooks/                   # useTheme, useColorScheme, useAccess, useDebouncedValue
├── constants/               # theme, navigation model, status colours
├── lib/
│   ├── api/                 # config, tokens (SecureStore), client (Axios +
│   │                        #   collapsed refresh), errors, shared types
│   └── utils/               # applyApiError form mapping, format helpers
```

## Navigation

- **Tabs** — `NativeTabs` in `src/app/(tabs)/_layout.tsx`. Each trigger declares
  the permission key the backend enforces and is `hidden` when the account lacks
  it; Dashboard is always visible. The bar waits for the effective-permissions
  snapshot before rendering, so tabs never flash in and out while loading.
- **Sidebar** — slide-over drawer opened from any screen's hamburger, generated
  from `src/constants/navigation.ts` (the mobile mirror of the web
  `NAV_SECTIONS`) and filtered with `canAny`. Entries whose screens arrive in a
  later phase render dimmed with a "Soon" tag instead of a dead link.
- Hiding navigation is a usability affordance only — the backend re-checks every
  request and answers 403 regardless of what the client renders.

## Order images

Order images are served by permission-checked API endpoints, never public
`/media/` paths, so a plain `<Image source={{ uri }} />` cannot render them — it
would send no bearer token. `AuthenticatedImage` downloads the bytes with the
client's token into the FileSystem cache (`fetchAuthenticatedImage`) and renders
the resulting local file URI; concurrent mounts of one image share a single
download, and the URL is versioned with the order's `updated_at` to bust the
cache when the generated card changes.

## Order creation

`/orders/new` mirrors the backend's three creation endpoints and is reachable
from the Orders tab when the account holds `orders.create_order`:

| Mode | Endpoint | Result |
|---|---|---|
| Single | `POST /orders/` | One image → one order |
| Separate | `POST /orders/batch/` | One order per image, all grouped under one Task |
| Combined | `POST /orders/combined/` | Several images → one order |

The order number, department statuses, overall status and generated card are all
produced server-side. In Separate mode the entered number is the base and later
rows get a numeric suffix (`ORD-1-2`, …), each of which stays inside the backend's
pattern and length limits. Per-item failures are reported without discarding the
orders that succeeded.

Assignees are picked from the employee list, which needs
`employees.view_employee` — creating an order does not imply that permission, so
the form explains the block instead of offering an unusable picker.

## Employees

`/employees` (directory) and `/employees/[id]` (detail) read `GET /employees/`,
scoped server-side by `employees.view_employee`. Accounts are **never deleted** —
only deactivated — so production history stays intact.

Deactivating requires `employees.deactivate_employee` and is confirmed first. The
backend revokes the account's active roles and reports any order assignments that
now need reassigning. **Reactivation does not restore those roles**: they have to
be granted again explicitly, which the confirmation text states.

Role assignment, personal scope restrictions and superuser status live in the
access workspace this screen links to. Profile editing stays on the web, where it
replaces role grants in one form.

## Access workspace (RBAC)

`/admin/users/[id]` — the mobile counterpart of the web `/admin/users/:userId`,
reached from the employee detail's "Manage roles & access" button. It is guarded
by `users.manage_users` **or** `scopes.manage_user_restrictions`, and every
section re-checks its own permission so a partial administrator sees only what
they can actually do:

| Section | Endpoint | Permission |
|---|---|---|
| Role assignments (active + revoked, assign, revoke) | `/rbac/users/{id}/roles/` | `users.manage_users` |
| Scope restrictions | `/rbac/users/{id}/scope-restrictions/` | `scopes.manage_user_restrictions` |
| Effective access (read-only) | `/rbac/users/{id}/effective-permissions/` | own snapshot always; others need `users.view_effective_permissions` |
| Superuser toggle | `/rbac/users/{id}/superuser/` | `system.manage_superusers` **and** a superuser actor |

Secondary permissions are handled the same way as assignee options in order
creation: role options need `roles.view_roles` and the restriction picker needs
`permissions.view_permissions`, so those controls explain the gap instead of
rendering a picker that would 403. Mutations refresh the session snapshot when
the edited account is your own, so the UI re-gates immediately.

Failures are rendered per section and never collapsed into one message: 403
(permission denied) and 404 both stay distinct, and an unknown target user — which
the backend answers with 400 `{"user": "User not found."}` rather than 404 — gets
its own "User not found" state.

System-level permissions (`system.*`) cannot be restricted per user and are
filtered out of the restriction picker. Administrative safeguards the backend
enforces are surfaced verbatim from its 409 responses: last active superuser,
your own last role-management permission, and the last account able to manage
roles.

## Targets

`/targets` (list) and `/targets/[id]` (detail) read `GET /targets/`, scoped
server-side by `targets.view_targets`, and are reached from the Reports tab or
the sidebar's Performance section.

`achieved_count` is the number of **completion credits** the backend attributed
to the target when a department finished an order — the client never counts
anything itself, and `TargetProgress` mirrors the backend's own capped
percentage so the two can never disagree.

This phase is **read-only**: the backend has no `DELETE /targets/`, and creating
or editing a target needs `targets.manage_targets`, which stays on the web
client. The detail screen explains two server rules rather than tempting an
invalid edit: a target that already holds completion credits has its employee,
department, period type and date range frozen (only `target_count` stays
editable), and overlapping targets for the same employee and period type are
rejected with the backend's own field message.

`created_by` is nullable on the backend, so the attribution line degrades to the
creation date alone rather than showing an empty author.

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
