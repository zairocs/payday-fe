# Payday Buckets — Phase 2 Backend Contract (NestJS + PostgreSQL + Prisma)

This document defines the REST API contract (`/api/v1`) and database schema of the NestJS backend in the `payday-be` repo. The frontend calls it through `src/lib/api/client.ts`.

## Security & Architecture Requirements

- Password hashing: `argon2id`
- Auth: Short-lived JWT access token (returned in response body, held in memory on the client) + rotating refresh token in `httpOnly; Secure; SameSite=Strict` cookie.
- RBAC: Checked server-side on every endpoint via Guards using the permission key. Never trust a role sent from the client.
- Public registration (`POST /api/v1/auth/register`) creates `USER` accounts only.
- First `SUPER_ADMIN` is created via a server-side seed script.
- Errors follow **RFC 7807 Problem Details** (`application/problem+json`).
- Money-affecting writes (`POST /expenses`, `POST /budget-months/salary`, `POST /transfers`, `POST /recurring/:id/pay`, `POST /sinking-funds/:id/contributions`, `POST /loans`, `POST /loans/:id/repayments`) require an `Idempotency-Key` header.
- Soft delete on every entity (`deleted_at`, `deleted_by`). Queries exclude deleted rows by default.
- Scheduled cron jobs:
  1. 30-day permanent purge of soft-deleted users, plus expired sessions, reset links and idempotency keys.
  2. Recurring expense auto-logging: not built. People pay each bill themselves with the Pay button.

## REST API Endpoints (`/api/v1`)

| Method | Path | Permission | Notes |
|--------|------|------------|-------|
| POST | `/auth/login` | Public | Returns access token + sets refresh cookie |
| POST | `/auth/register` | Public | Creates `USER` role only |
| POST | `/auth/refresh` | Cookie | Rotates refresh token. `401` once the session has gone unused for `IDLE_TIMEOUT_MINUTES` (30) plus the 15 minutes an access token lasts |
| POST | `/auth/logout` | Cookie | Revokes session & clears cookie |
| POST | `/auth/forgot-password` | Public | Emails a 6-digit code (10 minutes, 5 tries, 5 codes an hour). `404` when no account uses the email, `403` when blocked, `503` when the email didn't go out |
| POST | `/auth/verify-reset-code` | Public | Email and code; returns a reset token that lasts 15 minutes |
| POST | `/auth/reset-password` | Public | Consumes reset token |
| GET | `/me` | Authenticated | Current user + resolved permissions |
| PATCH | `/me` | Authenticated | Profile, currency, locale, timezone, threshold |
| GET | `/me/sessions` | Authenticated | Signed-in devices |
| POST | `/me/sessions/revoke-others` | Authenticated | Signs out every device but this one; returns `revoked` |
| POST | `/me/password` | Authenticated | `currentPassword` and `password`; `403` when the current one is wrong. Signs out other devices and cancels unused reset codes |
| GET | `/me/export` | `self:data_export` | Everything the account holds |
| GET | `/dashboard` | `self:budget_manage` | Active month, buckets, allocations, that month’s expenses |
| GET | `/reports` | `self:budget_manage` | All months, allocations, expenses, funds and loans |
| GET | `/buckets` | `self:budget_manage` | Active buckets for user |
| PUT | `/buckets` | `self:budget_manage` | Full list. Validates total percentage === 100% and at least one SPEND bucket. `moves` maps each removed bucket to the one taking over its money and records; `400` if it is needed and missing. Also updates the active month. Percentages have at most two decimals. `amountMinor` on every bucket saves this month's amounts exactly; they must add up to the salary |
| POST | `/budget-months/salary` | `self:budget_manage` | `Idempotency-Key`; starts new budget month. Optional `carryOverTo` (LOCKED bucket) gets what was left to spend, worked out on the server |
| GET | `/budget-months` | `self:budget_manage` | Paginated history |
| PATCH | `/budget-months/active/allocations/:bucketId` | `self:budget_manage` | `transferred` true or false; LOCKED buckets only |
| GET | `/expenses` | `self:budget_manage` | Paginated, filterable by month/bucket |
| POST | `/expenses` | `self:budget_manage` | `Idempotency-Key`; supports negative credits |
| PATCH | `/expenses/:id` | `self:budget_manage` | Bucket, amount, note. `409` for loan and sinking fund entries |
| DELETE | `/expenses/:id` | `self:budget_manage` | Undoes the bill payment, purchase or fund contribution that logged it. `409` for loan entries |
| POST | `/transfers` | `self:budget_manage` | `Idempotency-Key`; SPEND buckets only. `400` above what the bucket has left |
| GET/POST/PATCH/DELETE | `/recurring` | `self:budget_manage` | Recurring expenses (day 1–28) |
| POST | `/recurring/:id/pay` | `self:budget_manage` | `Idempotency-Key`; once a month in the user’s time zone, `409` if already paid |
| GET/POST/PATCH | `/wait-queue` | `self:budget_manage` | 7-day wait items (`WAITING`/`BOUGHT`/`DROPPED`). `409` when buying before `wait_until`; buying needs an active month |
| GET/POST/PATCH/DELETE | `/sinking-funds` | `self:budget_manage` | Target, saved, and either `dueMonth` or `contributionMinor` with `everyMonths` (1 or 12). `PATCH` takes the whole fund; without `savedMinor`, what is saved stays as it is |
| POST | `/sinking-funds/:id/contributions` | `self:budget_manage` | `Idempotency-Key`; logs an expense against the fund's bucket, up to the target |
| GET/POST | `/loans` | `self:budget_manage` | `LENT` / `BORROWED` |
| POST | `/loans/:id/repayments` | `self:budget_manage` | `Idempotency-Key`; partial payments allowed, `400` above the remaining balance |
| GET | `/admin/users` | `users:read` | Search, sort, status/role filters, pagination. Leaves out the admin asking |
| GET | `/admin/users/:id` | `users:read` | Profile, sessions, activity log, counts, salary and per-bucket totals. No individual expenses |
| POST | `/admin/users` | `users:create` | Emails a link to choose a password. `emailSent` is false when the email failed; the account is kept |
| PATCH | `/admin/users/:id` | `users:update` | Name and email; logged as `USER_UPDATED`. Role change requires `users:role_change` + password confirm |
| POST | `/admin/users/:id/block` | `users:block` | Reason required; revokes sessions |
| POST | `/admin/users/:id/unblock` | `users:block` | Reason required |
| DELETE | `/admin/users/:id` | `users:delete` | Soft delete, 30-day grace period |
| POST | `/admin/users/:id/restore` | `users:restore` | Restore during grace period |
| POST | `/admin/users/:id/force-reset` | `users:force_reset` | Ends the old password and emails a link; returns `emailSent` |
| POST | `/admin/users/:id/revoke-sessions` | `users:revoke_sessions` | Signs out all sessions |
| GET | `/admin/audit-logs` | `audit:read` | Append-only, filterable |
| GET | `/admin/audit-logs/export` | `audit:export` | CSV export |
| POST | `/admin/support-access` | `support_access:start` | Re-auth + reason; 30-min expiry. Recorded only: it opens no individual entries |
| POST | `/admin/support-access/:id/end` | `support_access:start` | Ends it early |

## Database Schema (PostgreSQL)

Every entity table includes:
- `id UUID PRIMARY KEY` (UUID v7 recommended)
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `created_by UUID NULL`
- `updated_by UUID NULL`
- `deleted_at TIMESTAMPTZ NULL`
- `deleted_by UUID NULL`
- `version INT NOT NULL DEFAULT 1`

Core tables:
- `roles` (`id`, `key` unique, `name`, `description`)
- `permissions` (`id`, `key` unique, `description`)
- `role_permissions` (`role_id`, `permission_id`, PK)
- `users` (`id`, `email` partial unique where `deleted_at IS NULL`, `password_hash`, `name`, `avatar_url`, `onboarding_completed`, `role_id` FK, `status`, `currency`, `locale`, `timezone`, `wait_threshold_minor`, `last_login_at`, `blocked_reason`, `deleted_reason`)
- `buckets` (`id`, `user_id` FK, `name`, `percentage`, `type`, `color`, `sort_order`, `is_default_sinking`)
- `budget_months` (`id`, `user_id` FK, `label`, `started_at`, `ended_at`, `income_minor`, `carried_over_minor`, `carried_over_to` FK, `currency`, `is_active`)
- `bucket_allocations` (`id`, `user_id`, `budget_month_id` FK, `bucket_id` FK, `bucket_name`, `bucket_type`, `percentage`, `allocated_minor`, `currency`, `transferred`, `transferred_at`)
- `expenses` (`id`, `user_id` FK, `budget_month_id` FK, `bucket_id` FK, `amount_minor`, `currency`, `note`, `occurred_at`, `is_credit`, `related_loan_id`, `related_recurring_id`, `related_wait_item_id`, `related_fund_id`)
- `recurring_expenses` (`id`, `user_id` FK, `name`, `amount_minor`, `currency`, `day_of_month`, `bucket_id` FK, `last_logged_month_key`, `is_active`)
- `wait_items` (`id`, `user_id` FK, `name`, `price_minor`, `currency`, `bucket_id` FK, `status`, `wait_until`, `resolved_at`)
- `sinking_funds` (`id`, `user_id` FK, `name`, `target_minor`, `saved_minor`, `currency`, `due_month` or `contribution_minor` + `every_months`, `contributed_month_key`, `contributed_minor`, `bucket_id` FK)
- `loans` (`id`, `user_id` FK, `direction`, `person`, `principal_minor`, `repaid_minor`, `currency`, `bucket_id` FK, `note`, `status`, `settled_at`)
- `loan_repayments` (`id`, `user_id` FK, `loan_id` FK, `budget_month_id` FK, `bucket_id` FK, `amount_minor`, `currency`, `note`, `repaid_at`)
- `bucket_transfers` (`id`, `user_id` FK, `budget_month_id` FK, `from_bucket_id` FK, `to_bucket_id` FK, `amount_minor`, `currency`, `reason`, `transferred_at`)
- `user_sessions` (`id`, `user_id` FK, `refresh_token_hash`, `previous_token_hash`, `rotated_at`, `device`, `ip_address`, `user_agent`, `last_active_at`, `expires_at`, `revoked_at`)
- `audit_logs` (**append-only**, no `UPDATE`/`DELETE` grants) (`id`, `actor_id`, `actor_email`, `action`, `target_user_id`, `target_email`, `reason`, `ip_address`, `device`, `metadata JSONB`, `created_at`)
- `support_access_grants` (`id`, `admin_id` FK, `target_user_id` FK, `reason`, `started_at`, `expires_at`, `ended_at`)
- `idempotency_keys` (`user_id` FK + `key` PK, `endpoint`, `response_status`, `response_body JSONB`, `created_at`)
- `password_reset_tokens` (`id`, `user_id` FK, `token_hash` unique, `code_attempts`, `expires_at`, `used_at`, `created_at`)
