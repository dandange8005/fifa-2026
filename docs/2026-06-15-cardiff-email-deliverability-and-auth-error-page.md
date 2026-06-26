# Sign-in Reliability: Cardiff M365 Deliverability & Auth Error Page

**Date:** 15 June 2026
**Branch:** `feat/fifa-2026-design-system` → merged to `main` via [PR #4](https://github.com/dandange8005/fifa-2026/pull/4) (`6fc67bd`)
**Status:** ✅ Shipped to production and verified live

This session covered three linked sign-in issues reported after the [14 Jun
deploy](./2026-06-14-deployment-and-launch-status.md): a broken "Sign in" retry
link, expired/long-lived sessions, and — the headline finding — **every
`@cardiff.ac.uk` signup stalling** because Microsoft 365 quarantines mail from
our brand-new sending domain.

---

## 1. Session length (shipped earlier this session)

Auth.js's database-session default is a 30-day sliding window. Since signing
back in requires a magic-link email (which can land in spam with a delay on a
fresh domain), a 30-day expiry meant periodic re-auth friction for everyone.

**Fix:** new `SESSION_MAX_AGE_SECONDS = 365 * 24 * 60 * 60` in
`src/lib/config.ts`, wired into `src/lib/auth.ts`
(`session: { maxAge: SESSION_MAX_AGE_SECONDS }`) and `src/app/dev-login/page.tsx`
(replacing its hardcoded 30-day cookie expiry). Now only an explicit sign-out
or cookie loss sends someone back through the magic-link flow.

---

## 2. The "generic Error + hostname" page bug

### Symptom
Two different-looking error pages were reported for the same underlying cause:

1. Clicking an **expired/already-used magic link** → Auth.js's themed
   `Verification` error page: *"Unable to sign in — The sign in link is no
   longer valid"* with a "Sign in" button.
2. Clicking that **"Sign in" button** → a bare, unstyled **"Error"** heading
   with just the hostname `fifa-2026-orcin.vercel.app` as a link — Auth.js's
   generic `default` error theme.

### Root cause
A bug in `@auth/core`'s own error page
(`node_modules/@auth/core/src/lib/pages/error.tsx:25`):

```tsx
const signinPageUrl = `${url}/signin`
```

`url` is the *current* URL, which already includes `?error=Verification`.
Appending `/signin` produces:

```
https://fifa-2026-orcin.vercel.app/api/auth/error?error=Verification/signin
```

`/signin` lands **inside the query string**, not the path — so `error`
becomes the literal string `"Verification/signin"`, which matches none of the
`default` / `Configuration` / `AccessDenied` / `Verification` keys in the error
map and falls back to the bare `default` "Error" page. Confirmed by the exact
URL the user copied from the browser address bar.

### Fix
Added `error: "/login"` to `pages` in `src/lib/auth.ts`. All Auth.js errors
(`Verification`, `AccessDenied`, anything else) now redirect to our own
`/login?error=<Type>` instead of `@auth/core`'s unstyled pages — sidestepping
the broken link entirely and keeping users on-brand.

`src/app/login/page.tsx` now reads the `error` search param (Next.js 16:
`searchParams` is a `Promise`) and renders a red `⚠️` banner above the form for
known types:

| `error` value | Message shown |
|---|---|
| `Verification` | "That sign-in link has expired or was already used. Enter your email below for a fresh one." |
| `AccessDenied` | "That email isn't allowed to sign in to this league." |
| anything else | "Something went wrong signing you in. Please try again." |

Styled per `DESIGN.md`'s error spec (`text-red-700` / `bg-red/10` /
`ring-red-700/25` — all `@theme` tokens, no raw hex).

**Preview locally:** `npm run dev`, then visit
`/login?error=Verification`, `/login?error=AccessDenied`, or
`/login?error=Whatever` to see each banner state.

---

## 3. Cardiff (`@cardiff.ac.uk`) signups silently stalling — the big one

### Symptom
Admin panel showed several `@cardiff.ac.uk` signups stuck at **"(no name
yet)"** — i.e. they'd hit `/login`, the magic-link send appeared to succeed,
but they never received an email and never completed onboarding.

### Investigation
- **Resend API** (`GET /emails`) showed every send to these addresses as
  `last_event: "delivered"` — Resend's side is fine, multiple times over.
- **`dig +short MX cardiff.ac.uk`** → `cardiff-ac-uk.mail.protection.outlook.com`
  — Cardiff runs **Microsoft 365 / Exchange Online Protection (EOP)**.
- **Sender auth records all check out** — this is *not* an SPF/DKIM/DMARC
  problem:
  - DKIM: `resend._domainkey.contant.nanzhang.me` has a valid key, signs as
    `contant.nanzhang.me` (aligned with `EMAIL_FROM`) → **DMARC passes via
    DKIM**.
  - DMARC: inherited from parent `nanzhang.me` → `v=DMARC1; p=none`.
- **"Delivered" in Resend only means EOP accepted the message at the SMTP
  edge** — it says nothing about where EOP routed it afterwards.

### Cross-check: every Gmail/Outlook.com address completed; every Cardiff address didn't

| Recipient | Provider | Outcome |
|---|---|---|
| nelsonzhang80@gmail.com | Gmail | ✅ completed (admin) |
| jordlloyd@gmail.com | Gmail | ✅ completed (Jordan Lloyd) |
| iainjmossman@gmail.com | Gmail | delivered |
| nelson_zhang80@hotmail.com | Outlook.com | delivered |
| brownk19@cardiff.ac.uk | M365 | **stuck — "(no name yet)"** |
| stewarta12@cardiff.ac.uk | M365 | **stuck — "(no name yet)"** |
| lloydj38@cardiff.ac.uk | M365 | **stuck — "(no name yet)"** |
| somaratner@cardiff.ac.uk | M365 | **stuck — "(no name yet)"** |
| zhangn@cardiff.ac.uk | M365 | **stuck** (4 sends, all "delivered", none seen — even checked the Junk folder) |

### Root cause
This is **org-level EOP reputation quarantine**, not a Junk-folder issue and
not fixable via DNS. `contant.nanzhang.me` has zero sending history with
Cardiff's tenant, so EOP holds/drops the mail before it ever reaches a user's
mailbox (Junk or otherwise). The only durable fixes are (a) a Cardiff IT
allowlist for the domain, or (b) "Sign in with Microsoft" OAuth — neither of
which is a code change we can ship unilaterally today.

### Decision: steer users to a personal email instead
Given signup is open (`ALLOWED_EMAIL_DOMAINS` unset) and personal-email
addresses complete the flow without issue, the chosen fix is **UX, not
infrastructure**: tell people up front to use Gmail/Outlook/etc. rather than
their work `@cardiff.ac.uk` address.

**Shipped in `src/app/login/page.tsx`:**
- Field label `"Work email"` → **`"Email"`**
- Placeholder `you@company.com` → **`you@gmail.com`**
- New helper line under the field: *"Use a **personal email** (Gmail, Outlook,
  etc.) — some work email systems block our sign-in link."*
- Bumped this and the other small notices from `text-xs` → `text-sm`
  (`ink-faint` → `ink-muted`) for legibility.

### Action for the user (outside this codebase)
Message sent to the stuck colleagues, asking them to re-sign-in at
`/login` with a personal email — their existing `@cardiff.ac.uk` "(no name)"
rows are empty shells with no picks/data to migrate.

---

## 4. Verification

- `npx tsc --noEmit` → clean
- `npx vitest run` → 38/38 pass (8 files)
- Production checks post-deploy (`https://fifa-2026-orcin.vercel.app`):
  - `/login` shows `you@gmail.com` placeholder + "personal email" guidance ✅
  - `/login?error=Verification` shows the styled "expired or was already used"
    banner (not the bare Auth.js "Error" page) ✅

---

## 5. Git / deploy

| Commit | Summary |
|---|---|
| `292c76b` | `feat(auth): centralize and extend session max age` |
| `68212ad` | `feat(auth): style auth-error page and steer signups to personal email` |

Merged via [PR #4](https://github.com/dandange8005/fifa-2026/pull/4) →
`origin/main@6fc67bd` → Vercel auto-deploy (code-only, no DB migrations).
Live ~10s after merge.

---

## Outstanding items

- **4 empty `@cardiff.ac.uk` "(no name yet)" accounts**
  (`brownk19`, `stewarta12`, `lloydj38`, `somaratner`) — ghost rows in the
  prod DB with no display name / picks. Candidate for a one-off cleanup
  script once the user confirms they should be removed (admin panel has no
  delete UI).
- **Cardiff M365 allowlist / "Sign in with Microsoft" OAuth** — not pursued
  this session (UX workaround chosen instead). Worth revisiting if the
  personal-email ask causes friction at office-wide scale.
- From [14 Jun deployment doc](./2026-06-14-deployment-and-launch-status.md):
  cron job (cron-job.org), finish smoke test, launch email — bonus picks
  close **27 June**.
