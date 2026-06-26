# Plan: "Sign in with Microsoft" OAuth as an alternative sign-in path

**Date:** 15 June 2026
**Status:** 📝 Proposed — not yet implemented (for review)

---

## Context

Per [`2026-06-15-cardiff-email-deliverability-and-auth-error-page.md`](./2026-06-15-cardiff-email-deliverability-and-auth-error-page.md),
`@cardiff.ac.uk` users can't receive the app's magic-link emails because
Microsoft 365 / Exchange Online Protection quarantines mail from our
brand-new sending domain (`contant.nanzhang.me`) on org reputation grounds —
not an SPF/DKIM/DMARC issue, and not fixable via DNS or a Cardiff IT
allowlist we can ship ourselves. That doc's "Outstanding items" flags
"Sign in with Microsoft OAuth" as the durable alternative worth scoping.

This plan adds **"Continue with Microsoft"** as a second, optional sign-in
path on `/login`, alongside the existing Resend magic-link form. It uses
Microsoft's multi-tenant + personal-account endpoint (`/common/`), so anyone
with a Microsoft account — work (`@cardiff.ac.uk` or any other org) or
personal (Outlook/Hotmail/Live) — can sign in via OAuth and completely skip
the email step. The existing `ALLOWED_EMAIL_DOMAINS` gate in the `signIn`
callback (currently empty = open) still applies uniformly since it checks
`user.email`, which OIDC populates regardless of provider.

**No Prisma migration needed** — `prisma/schema.prisma`'s `Account` model
(lines 84-99) already matches Auth.js's standard OAuth shape, and
`next-auth@^5.0.0-beta.31` ships `next-auth/providers/microsoft-entra-id`
(confirmed present in `node_modules`).

The code ships safely with the button **hidden** until Azure credentials
exist — registering the Azure AD app registration is an external step the
user does themselves (similar to how the Cardiff allowlist was out of scope
for a code change).

---

## Implementation

### 1. `src/lib/auth.ts`

- Import the provider: `import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";`
- Add a gating export right after the `csvEnv` helper:
  ```ts
  // "Sign in with Microsoft" is an optional second provider — only enabled
  // once an Azure AD / Entra ID app registration exists (see .env.example).
  // Until then this is false everywhere and the login page hides the button.
  export const microsoftEntraIdEnabled =
    !!process.env.AUTH_MICROSOFT_ENTRA_ID_ID && !!process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET;
  ```
- Update `providers` (line 30) to conditionally include it:
  ```ts
  providers: [
    Resend({ from: process.env.EMAIL_FROM }),
    ...(microsoftEntraIdEnabled ? [MicrosoftEntraID({})] : []),
  ],
  ```
  `MicrosoftEntraID({})` type-checks — `OIDCUserConfig<Profile>` is
  `Omit<Partial<OIDCConfig<Profile>>, "options" | "type">`, so every field is
  optional. Auth.js auto-detects `clientId`/`clientSecret`/`issuer` from
  `AUTH_MICROSOFT_ENTRA_ID_ID` / `_SECRET` / `_ISSUER`. With `_ISSUER` unset,
  it defaults to `https://login.microsoftonline.com/common/v2.0` — the
  multi-tenant + personal accounts endpoint we want.
- Add an `events.createUser` hook (after `callbacks`) to auto-fill
  `displayName` from the OAuth profile's `name`, so Microsoft sign-ups skip
  `/onboarding`. Magic-link users never have `user.name` set, so this is a
  no-op for them:
  ```ts
  events: {
    async createUser({ user }) {
      const name = user.name?.trim();
      if (!name) return;
      await prisma.user.update({
        where: { id: user.id },
        data: { displayName: name.slice(0, 30) },
      });
    },
  },
  ```

### 2. `.env.example`

Add after `ALLOWED_EMAIL_DOMAINS` (keeping auth vars grouped):

```
# Optional: "Sign in with Microsoft" OAuth (Auth.js Microsoft Entra ID
# provider). Leave both unset to hide the button entirely — no code changes
# needed either way. Get these from an Azure Portal app registration.
AUTH_MICROSOFT_ENTRA_ID_ID=""
AUTH_MICROSOFT_ENTRA_ID_SECRET=""
# Optional: only set if you DON'T want the default multi-tenant + personal
# accounts endpoint (https://login.microsoftonline.com/common/v2.0).
# AUTH_MICROSOFT_ENTRA_ID_ISSUER=""
```

### 3. `src/app/login/page.tsx`

- Import `microsoftEntraIdEnabled` alongside `signIn` (line 1):
  `import { signIn, microsoftEntraIdEnabled } from "@/lib/auth";`
- Add a second server action near `login()`:
  ```ts
  async function loginWithMicrosoft() {
    "use server";
    await signIn("microsoft-entra-id", { redirectTo: "/" });
  }
  ```
- After the "No password needed..." paragraph (line 99) and before the
  poster footer (line 101), conditionally render an "Or" divider + ghost
  button — using only existing tokens already used elsewhere in this file
  (`border-hairline`, `text-ink-faint`, `text-navy`,
  `rgba(22,36,76,...)`), text-only per `DESIGN.md` (no Microsoft brand
  colors/logo):
  ```tsx
  {microsoftEntraIdEnabled ? (
    <>
      <div className="mt-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-hairline" />
        <span className="text-xs font-bold uppercase tracking-[0.15em] text-ink-faint">
          Or
        </span>
        <div className="h-px flex-1 bg-hairline" />
      </div>

      <form action={loginWithMicrosoft} className="mt-4">
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[rgba(22,36,76,0.2)] bg-transparent px-5 py-3 font-display text-[17px] font-bold uppercase tracking-wide text-navy transition-colors hover:bg-[rgba(22,36,76,0.05)]"
        >
          Continue with Microsoft
        </button>
      </form>
    </>
  ) : null}
  ```
- No changes to `ERROR_MESSAGES` — `AccessDenied`/`Verification`/`default`
  already apply uniformly across providers via the shared `signIn` callback.

---

## External setup (user does this in Azure Portal — not a code change)

1. **portal.azure.com → App registrations → New registration**
   - Name: e.g. `FIFA 2026 League`
   - Supported account types: **"Accounts in any organizational directory
     (Any Microsoft Entra ID tenant - Multitenant) and personal Microsoft
     accounts"** (matches the `/common/` default — no `_ISSUER` needed)
   - Platform: **Web**, Redirect URI:
     `https://fifa-2026-orcin.vercel.app/api/auth/callback/microsoft-entra-id`
   - After registering, add a second redirect URI for local dev:
     `http://localhost:3000/api/auth/callback/microsoft-entra-id`
2. **Overview page** → copy "Application (client) ID" → `AUTH_MICROSOFT_ENTRA_ID_ID`
3. **Certificates & secrets → New client secret** → copy the secret **value**
   (shown once) → `AUTH_MICROSOFT_ENTRA_ID_SECRET`. Note the expiry (12/24mo)
   as a future renewal reminder.
4. Set both vars in **Vercel** (Production env vars) and in **`.env.local`**
   for local dev. Leave `AUTH_MICROSOFT_ENTRA_ID_ISSUER` unset in both.
5. Redeploy (Vercel) / restart `npm run dev` — the button then appears
   automatically since it's gated on `microsoftEntraIdEnabled`.

---

## Verification

1. `npx tsc --noEmit` — confirms `MicrosoftEntraID({})` typing and new exports/imports.
2. `npx vitest run` — existing 38 tests (8 files) stay green.
3. **Without Azure credentials** (current/default state): `npm run dev`,
   visit `/login` → confirm it renders exactly as today, no "Or" divider or
   Microsoft button (gating is a true no-op).
4. **With Azure credentials** (after external setup, in `.env.local`):
   restart `npm run dev`, visit `/login` → "Continue with Microsoft" appears
   → click → redirects to `login.microsoftonline.com/common/...` → sign in
   with a personal Microsoft account and/or `@cardiff.ac.uk` account →
   redirected to `/` (not `/onboarding`, confirming the `createUser` hook
   set `displayName` from the profile `name`) → confirm an `Account` row
   exists with `provider = "microsoft-entra-id"`.
5. If `ALLOWED_EMAIL_DOMAINS` is set, confirm a Microsoft account outside the
   allowlist hits `/login?error=AccessDenied` with the existing styled banner.
6. **Prod**: after Vercel env vars are set + redeployed, repeat the OAuth
   round trip on `https://fifa-2026-orcin.vercel.app/login`.
