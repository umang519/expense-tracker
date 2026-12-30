# CLAUDE.md

Project memory for Claude Code. Read this before making changes.

## What this is

A mobile-first expense tracker that replaces a manual spreadsheet. Multi-user: anyone can
sign up, and each user records daily expenses across their own custom categories, logs major
one-off transactions, and views monthly/yearly summaries. Currency defaults to INR.

## Stack

- **Next.js 16 (App Router) + React 19 + TypeScript** — UI and backend in one app.
- **Backend = Next.js Route Handlers** (`app/api/**/route.ts`), running on Node.js. Do NOT add a separate Express server.
- **MongoDB + Mongoose** for persistence. Production is Atlas (URI set only in Vercel); local dev is the
  Docker replica set in `docker-compose.yml`. Never point `.env` at production.
- **Auth:** email + password. bcrypt for hashing. Two cookies: a short-lived (1-day) access JWT
  (httpOnly) plus an optional 30-day "remember me" refresh token (httpOnly, opaque, hashed in the
  `RefreshToken` collection — see ROADMAP.md Phase 21). `proxy.ts` silently exchanges an expired
  access JWT for a new one via `POST /api/auth/refresh` when a refresh cookie is present, instead of
  redirecting to `/login`. Logout and account deletion must revoke the matching `RefreshToken` row,
  not just clear cookies. The JWT also carries a `role: "user" | "admin"` claim (ROADMAP.md Phase 26)
  — resolved via `lib/adminAccess.ts`'s `resolveRole()` at login/verify-email/refresh time (self-heals
  from the `ADMIN_EMAILS` env allowlist, no manual DB write needed) and re-signed into every new token.
  `/admin/:path*` is gated on this claim in `proxy.ts` (pages) and independently in
  `app/api/admin/stats/route.ts` (proxy's matcher doesn't cover `/api/**`).
- **Zod** for validation (shared client + server). **Tailwind CSS** for styling. **TanStack Query** for client data. Charts are hand-built components (`components/month/`, `components/reports/`), no chart library.

## Commands

```bash
npm run db:start # local MongoDB in Docker (port 27018) — start before dev; db:stop keeps the data
npm run dev      # local dev (port 3005)
npm run test     # Vitest unit + integration (tests/integration/ — real route handlers, in-memory Mongo)
npm run build    # production build
npm run lint     # eslint
npm run start    # run production build
```

## Folder structure

```
app/
  (auth)/login/        register/        # auth pages
  (app)/                                # protected pages: dashboard, month, reports, categories, transactions, settings
  api/
    auth/{register,login,logout,me,refresh}/route.ts
    categories/route.ts        categories/[id]/route.ts
    expenses/route.ts          expenses/[id]/route.ts
    summary/{monthly,yearly}/route.ts
    transactions/route.ts      transactions/[id]/route.ts
lib/
  db.ts            # cached Mongoose connection (reuse across hot reloads)
  today.ts         # "today" in India — use this, not `new Date()`, for calendar days on the server (it runs in UTC)
  auth.ts          # hash/verify password, sign/verify JWT, getUserFromRequest
  validation.ts    # Zod schemas
models/            # Mongoose models: User, Category, Expense, Transaction, RefreshToken, ...
components/        # UI components
proxy.ts           # protects (app) routes, redirects unauthenticated users to /login
```

## Data models

Summaries are **computed via MongoDB aggregation at query time** — never stored.
Expenses are the single source of truth.

- **User**: `email` (unique, lowercased), `passwordHash`, `name?`, `currency` (default `"INR"`).
  `currency` is a **display symbol only** — changing it re-labels amounts via `Intl.NumberFormat`
  (see `lib/format.ts`), it does **not** convert stored numbers. All current users are Indian, so
  real FX conversion is deliberately out of scope; don't add it without a product decision, since
  converting at today's rate would make past months' totals drift as rates change (summaries are
  aggregated live from stored numbers, so historical accuracy would break — see rule 5 below).
- **Category** (per user): `userId`, `name`, `color`, `sortOrder`, `isArchived`. Seed 4 defaults on signup: Food, Travel, Investments, Extras.
- **Expense** (one doc per expense, NOT per day): `userId`, `date`, `categoryId`, `amount` (>0), `note?`. Index `{ userId: 1, date: -1 }`. `clientId?` is set on expenses
  added offline (unique per user), so sending one again after a lost reply can't save it twice.
- **Transaction** (major one-offs): `userId`, `date`, `amount`, `type: "Dr" | "Cr"`, `description`.
- **AdminAuditLog**: append-only record of admin/system actions on accounts (never edited or
  deleted by the app). Action list in `lib/adminAuditActions.ts`.
- **Deleting an account** always goes through `deleteAccount()` (`lib/services/deleteAccount.ts`),
  which deletes everything in one transaction. Any new per-user collection must be added to its
  `OWNED_COLLECTIONS`. Admin features: see `docs/ADMIN_USERS_PLAN.md`.

## Non-negotiable rules

1. **Every** data query is scoped by `userId` taken from the verified JWT. A user must never be able to read or write another user's data. Never trust a `userId` from the request body or query string.
2. Validate every request body with Zod on the server before touching the DB.
3. JWT goes in an **httpOnly, Secure, SameSite** cookie. Never put tokens in localStorage. Never return `passwordHash` in any response.
4. Use the cached Mongoose connection in `lib/db.ts` — do not call `mongoose.connect` per request (breaks under serverless/hot reload).
5. Don't store computed totals/averages. Aggregate on read.
6. Don't delete a category that has expenses or recurring expenses — archive it (`isArchived: true`) to preserve history.
7. Money is stored as a plain `number`. Validate `amount > 0` for expenses.

## API conventions

- Route handlers return JSON with proper status codes (`200/201/400/401/404/500`).
- Auth check first in every protected handler: resolve user → `401` if missing. Use
  `getActiveUserFromRequest()` from `lib/session.ts` (not `lib/auth.ts`'s `getUserFromRequest`),
  so admin-disabled or deleted accounts are rejected immediately. Admin routes use
  `requireAdmin()` (`lib/adminGuard.ts`); admin actions use `adminUserActionRoute()`
  (`lib/adminActionRoute.ts`), which also enforces the 15-min password re-check.
- List endpoints accept query params (`?month=YYYY-MM`, `?year=YYYY`) and filter by them.
- Keep request/response shapes typed; reuse Zod-inferred types.

## Code style

- TypeScript strict mode on. No `any` unless unavoidable (comment why).
- Mobile-first Tailwind (design ~380px up). Amount inputs use `inputMode="decimal"`.
- User-app colours come from the `app-*` tokens in `app/globals.css` (e.g. `bg-app-surface`,
  `text-app-muted`), which handle dark mode themselves. Use them for new UI instead of
  `gray-*`/`violet-*` classes. App icons and iPhone launch screens
  (sizes in `lib/launchScreens.ts`) are drawn by `scripts/generate-icons.mjs`, not edited by hand.
  The shared-link picture (`app/opengraph-image.png`) is drawn by `scripts/generate-link-preview.mjs`.
- Fonts live in `app/fonts/` (`next/font/local`). ESLint blocks `next/font/google`: it downloads during the build, so a
  Google Fonts outage would fail CI and deploys.
- Prefer Server Components for reads; Client Components only where interactivity is needed.
- Small, focused components. Keep business logic in `lib/` and route handlers, not in JSX.

## Build order

Auth → Categories (+ seed) → Expenses CRUD + fast add UI → Dashboard/monthly view →
Reports/aggregation → Major transactions → polish/PWA → deploy. See ROADMAP.md for detail.

## Env vars (`.env`, never commit)

Real values go in `.env`. `.env.example` is the committed template: add new variables there too, without
values. Don't create `.env.local`; Next.js would let it override `.env`.

```
MONGODB_URI=             # local: mongodb://127.0.0.1:27018/expense_tracker_dev?replicaSet=rs0
JWT_SECRET=
SMTP_HOST= SMTP_PORT= SMTP_USERNAME= SMTP_PASSWORD=   # lib/email.ts (nodemailer, not Resend)
CLOUDINARY_CLOUD_NAME= CLOUDINARY_API_KEY= CLOUDINARY_API_SECRET=   # avatars
VAPID_PUBLIC_KEY= VAPID_PRIVATE_KEY= VAPID_EMAIL= CRON_SECRET=     # push reminders
ADMIN_EMAILS=            # comma-separated admin allowlist (see lib/adminAccess.ts)
SENTRY_DSN=              # error monitoring (server/edge) — unset locally is fine, SDK no-ops
NEXT_PUBLIC_SENTRY_DSN=  # error monitoring (client)
ANDROID_CERT_SHA256=     # Play Store app's signing fingerprint(s), comma-separated (android/README.md)
```
`.env.example` has the full annotated list.
