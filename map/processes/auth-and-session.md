---
type: process
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Supabase Auth sign-in/up, session hydration, account-switch guard, and sign-out
consumes:
  - ../objects/backend/supabase-client.md
produces:
  - ../objects/workspace/auth-session.md
---

# auth-and-session

Authenticates a user through Supabase Auth, protects workspace routes, guards in-flight API calls against account switches, and clears account state on sign-out.

## Input → Movement → Output

Credentials or an existing Supabase browser session enter `AuthProvider`. The provider hydrates `user`/`session`, `RootLayout` gates protected routes, and `api.ts` attaches the active Bearer JWT while verifying `expectedOwner`. The output is an owner-scoped session context (or redirect to `/login` when signed out).

## Why this shape

Checking `expectedOwner` against `supabase.auth.getSession()` right before every Edge Function fetch prevents a delayed write from account A from landing in account B after a tab switch (`src/app/utils/api.ts:10-12`).

## Steps

1. `AuthLayout` mounts `AuthProvider` above all routes (`src/app/routes.ts:17`).
2. `AuthProvider` reads the initial session via `supabase.auth.getSession()` and subscribes to `onAuthStateChange` (`src/app/context/AuthContext.tsx:21-33`).
3. `RootLayout` redirects to `/login` if `!loading && !user` (`src/app/components/RootLayout.tsx:24-28`).
4. `LoginPage` calls `signIn`, `signUp` (passing `full_name` in `user_metadata`), or `resetPasswordForEmail` redirecting to `${window.location.origin}/login` (`src/app/components/LoginPage.tsx:27-68`).
5. Every request in `src/app/utils/api.ts:9-17` fetches the current session, rejects if missing or mismatched with `expectedOwner`, and attaches `Authorization: Bearer <access_token>`.
6. `Sidebar` calls `api.signOut()`, which signs out, preserves `APPEARANCE_KEY`, clears remaining `localStorage`, and navigates to `/login` (`src/app/components/Sidebar.tsx:3`, `src/app/utils/api.ts:98-107`).

## If you change this

- **Hits:** `AuthContext`, `RootLayout`, `LoginPage`, `Sidebar`, and `src/app/utils/api.ts`
- **Does not hit:** `kv_store_a01f8da9` schema or `referenceChecks.ts`

## Surfaces

| Surface | Role |
| --- | --- |
| Browser SPA | runs Supabase Auth client and `expectedOwner` check |
| Supabase Auth | issues and verifies user JWTs |

## See

- Objects: [auth-session](../objects/workspace/auth-session.md), [supabase-client](../objects/backend/supabase-client.md)
- Source: [src/app/context/AuthContext.tsx](../../src/app/context/AuthContext.tsx), [src/app/utils/api.ts](../../src/app/utils/api.ts)
