---
type: object
cluster: workspace
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Supabase Auth session context, current-user display profile, and login/sign-out boundary
entity: src/app/context/AuthContext.tsx
---

# Auth Session

The authenticated Supabase user session (`AuthContext`) and display profile (`useCurrentUser`) that gate every protected route and scope every backend request.

## Why this shape

`AuthLayout` wraps all routes in `AuthProvider` (`src/app/routes.ts:17`), while `RootLayout` enforces the redirect to `/login` when `!loading && !user` (`src/app/components/RootLayout.tsx:24`). Keeping session state in Supabase Auth rather than a module-load `localStorage` read avoids stale user IDs across account switches; `src/app/lib/userState.ts` is leftover.

## Shape

- `AuthProvider` / `useAuth()` expose `{ user, session, loading, signIn, signUp, signOut }` (`src/app/context/AuthContext.tsx:5-69`).
- Session initializes via `supabase.auth.getSession()` and stays synced via `onAuthStateChange` (`src/app/context/AuthContext.tsx:21-33`).
- `signUp` passes `options.data.full_name` and checks `!!data.session` to detect auto-confirmation (`src/app/context/AuthContext.tsx:41-49`).
- `useCurrentUser()` derives `{ name, initials, email }` from `user.user_metadata.full_name` or email prefix (`src/app/context/CurrentUser.ts:19-33`).
- Sign-out exists in **two places**: `AuthContext.signOut()` clears all `localStorage` (`src/app/context/AuthContext.tsx:52-57`), whereas `api.signOut()` preserves `APPEARANCE_KEY` (`src/app/utils/api.ts:98-107`). `Sidebar` calls `api.signOut()` (`src/app/components/Sidebar.tsx:3`).
- `LoginPage` handles `signin`, `signup`, and `forgot` modes, sending password reset redirects to `${window.location.origin}/login` (`src/app/components/LoginPage.tsx:8-36`).

Citations: `src/app/context/AuthContext.tsx:5-69`, `src/app/context/CurrentUser.ts:19-33`, `src/app/components/RootLayout.tsx:24-41`, `src/app/utils/api.ts:98-107`

## Connected to

- **owns:** browser auth state and route protection gate
- **owned-by:** Supabase Auth (`btwakgxtgvaxcfuxefrf`)
- **joins:** [Workspace Record](workspace-record.md), [Supabase Client](../backend/supabase-client.md)
- **looks-like-but-is-not:** `src/app/lib/userState.ts` (unreferenced synchronous `localStorage` helper; see [Leftover UI and Prototypes](../legacy/leftover-ui-and-prototypes.md))

## If you change this

- **Hits:** `AuthLayout`, `RootLayout`, `LoginPage`, `Sidebar`, `useWorkspaceRecord` key scoping, and `api.ts` `expectedOwner` checks
- **Does not hit:** `supabase/functions/server/kv_store.tsx` schema (the server re-verifies JWTs independently via `storage().auth.getUser(token)`)

## Surfaces

| Surface | Role |
| --- | --- |
| `LoginPage` | signs in, signs up, triggers password reset |
| `RootLayout` | redirects unauthenticated users to `/login` |
| `Sidebar` | displays `useCurrentUser()` and invokes `api.signOut()` |
| `useWorkspaceRecord` | reads `user.id` to prefix KV cache keys |

## See

- Source: [src/app/context/AuthContext.tsx](../../../src/app/context/AuthContext.tsx)
- Source: [src/app/context/CurrentUser.ts](../../../src/app/context/CurrentUser.ts)
- Source: [src/app/components/LoginPage.tsx](../../../src/app/components/LoginPage.tsx)
- Source: [src/app/components/RootLayout.tsx](../../../src/app/components/RootLayout.tsx)
