# Payday Buckets — Phase 2 Backend Contract (NestJS + PostgreSQL + Prisma)

This document defines the REST API contract (`/api/v1`) and database schema that the Phase 2 NestJS backend must implement so the Phase 1 frontend can switch from mock mode to HTTP mode without rewriting the UI.

## Security & Architecture Requirements

- Password hashing: `argon2id`
- Auth: Short-lived JWT access token (returned in response body, held in memory on the client) + rotating refresh token in `httpOnly; Secure; SameSite=Strict` cookie.
- RBAC: Checked server-side on every endpoint via Guards using the permission key. Never trust a role sent from the client.
- Public registration (`POST /api/v1/auth/register`) creates `USER` accounts only.
- First `SUPER_ADMIN` is created via a server-side seed script.
- Errors follow **RFC 7807 Problem Details** (`application/problem+json`).
- Money-affecting writes (`POST /expenses`, `POST /budget-months/salary`, `POST /loans/:id/repayments`, `POST /transfers`) require an `Idempotency-Key` header.
- Soft delete on every entity (`deleted_at`, `deleted_by`). Queries exclude deleted rows by default.
- Scheduled cron jobs:
  1. Recurring expense auto-logging (daily check).
  2. 30-day permanent purge of soft-deleted users.

## REST API Endpoints (`/api/v1`)

| Method | Path | Permission | Notes |
|--------|------|------------|-------|
| POST | `/auth/login` | Public | Returns access token + sets refresh cookie |
| POST | `/auth/register` | Public | Creates `USER` role only |
| POST | `/auth/refresh` | Cookie | Rotates refresh token |
| POST | `/auth/logout` | Authenticated | Revokes session & clears cookie |
| POST | `/auth/forgot-password` | Public | Sends reset link |
| POST | `/auth/reset-password` | Public | Consumes reset token |
| GET | `/me` | Authenticated | Current user + resolved permissions |
| PATCH | `/me` | Authenticated | Profile, currency, locale, timezone, threshold |
| GET | `/buckets` | `self:budget_manage` | Active buckets for user |
| PUT | `/buckets` | `self:budget_manage` | Validates total percentage === 100% |
| POST | `/budget-months/salary` | `self:budget_manage` | `Idempotency-Key`; starts new budget month |
| GET | `/budget-months` | `self:budget_manage` | Paginated history |
| GET | `/expenses` | `self:budget_manage` | Paginated, filterable by month/bucket |
| POST | `/expenses` | `self:budget_manage` | `Idempotency-Key`; supports negative credits |
| POST | `/transfers` | `self:budget_manage` | `Idempotency-Key`; SPEND buckets only |
| GET/POST/PATCH/DELETE | `/recurring` | `self:budget_manage` | Recurring expenses (day 1–28) |
| GET/POST/PATCH | `/wait-queue` | `self:budget_manage` | 7-day wait items (`WAITING`/`BOUGHT`/`DROPPED`) |
| GET/POST/PATCH/DELETE | `/sinking-funds` | `self:budget_manage` | Target, saved, dueMonth |
| GET/POST | `/loans` | `self:budget_manage` | `LENT` / `BORROWED` |
| POST | `/loans/:id/repayments` | `self:budget_manage` | `Idempotency-Key`; partial payments allowed |
| GET | `/admin/overview` | `admin:access` | Counts & time-series charts only |
| GET | `/admin/users` | `users:read` | Search, sort, status/role filters, pagination |
| GET | `/admin/users/:id` | `users:read` | Profile, sessions, activity log, counts only |
| POST | `/admin/users` | `users:create` | Invite / temporary password flow |
| PATCH | `/admin/users/:id` | `users:update` | Role change requires `users:role_change` + password confirm |
| POST | `/admin/users/:id/block` | `users:block` | Reason required; revokes sessions |
| POST | `/admin/users/:id/unblock` | `users:block` | Reason required |
| DELETE | `/admin/users/:id` | `users:delete` | Soft delete, 30-day grace period |
| POST | `/admin/users/:id/restore` | `users:restore` | Restore during grace period |
| POST | `/admin/users/:id/force-reset` | `users:force_reset` | Triggers password reset |
| POST | `/admin/users/:id/revoke-sessions` | `users:revoke_sessions` | Signs out all sessions |
| GET | `/admin/audit-logs` | `audit:read` | Append-only, filterable |
| GET | `/admin/audit-logs/export` | `audit:export` | CSV export |
| POST | `/admin/support-access` | `support_access:start` | Re-auth + reason; read-only, 30-min expiry |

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
- `users` (`id`, `email` partial unique where `deleted_at IS NULL`, `password_hash`, `name`, `role_id` FK, `status`, `currency`, `locale`, `timezone`, `wait_threshold_minor`, `last_login_at`, `blocked_reason`, `deleted_reason`)
- `buckets` (`id`, `user_id` FK, `name`, `percentage`, `type`, `color`, `sort_order`)
- `budget_months` (`id`, `user_id` FK, `label`, `started_at`, `ended_at`, `income_minor`, `currency`, `is_active`)
- `bucket_allocations` (`id`, `user_id`, `budget_month_id` FK, `bucket_id` FK, `allocated_minor`, `currency`, `transferred`, `transferred_at`)
- `expenses` (`id`, `user_id` FK, `budget_month_id` FK, `bucket_id` FK, `amount_minor`, `currency`, `note`, `occurred_at`, `is_credit`, `related_loan_id`, `related_recurring_id`, `related_wait_item_id`)
- `recurring_expenses` (`id`, `user_id` FK, `name`, `amount_minor`, `currency`, `day_of_month`, `bucket_id` FK, `last_logged_month_key`, `is_active`)
- `wait_items` (`id`, `user_id` FK, `name`, `price_minor`, `currency`, `expected_uses`, `bucket_id` FK, `status`, `wait_until`, `resolved_at`)
- `sinking_funds` (`id`, `user_id` FK, `name`, `target_minor`, `saved_minor`, `currency`, `due_month`, `bucket_id` FK)
- `loans` (`id`, `user_id` FK, `direction`, `person`, `principal_minor`, `repaid_minor`, `currency`, `bucket_id` FK, `note`, `status`, `settled_at`)
- `loan_repayments` (`id`, `user_id` FK, `loan_id` FK, `budget_month_id` FK, `bucket_id` FK, `amount_minor`, `currency`, `note`, `repaid_at`)
- `bucket_transfers` (`id`, `user_id` FK, `budget_month_id` FK, `from_bucket_id` FK, `to_bucket_id` FK, `amount_minor`, `currency`, `reason`, `transferred_at`)
- `user_sessions` (`id`, `user_id` FK, `refresh_token_hash`, `device`, `ip_address`, `user_agent`, `last_active_at`, `expires_at`, `revoked_at`)
- `audit_logs` (**append-only**, no `UPDATE`/`DELETE` grants) (`id`, `actor_id`, `actor_email`, `action`, `target_user_id`, `target_email`, `reason`, `ip_address`, `device`, `metadata JSONB`, `created_at`)
- `support_access_grants` (`id`, `admin_id` FK, `target_user_id` FK, `reason`, `started_at`, `expires_at`, `ended_at`)
- `idempotency_keys` (`key` PK, `user_id` FK, `endpoint`, `response_status`, `response_body JSONB`, `created_at`)
