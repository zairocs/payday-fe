import { z } from 'zod';

/**
 * Single source of truth for all enums in Payday Buckets.
 * Pure TypeScript + Zod — reusable in React Native and NestJS (Phase 2).
 */

export const RoleKey = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  USER: 'USER',
} as const;
export type RoleKey = (typeof RoleKey)[keyof typeof RoleKey];
export const RoleKeySchema = z.enum([RoleKey.SUPER_ADMIN, RoleKey.USER]);

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  BLOCKED: 'BLOCKED',
  DELETED: 'DELETED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];
export const UserStatusSchema = z.enum([
  UserStatus.ACTIVE,
  UserStatus.BLOCKED,
  UserStatus.DELETED,
]);

export const BucketType = {
  LOCKED: 'LOCKED',
  SPEND: 'SPEND',
} as const;
export type BucketType = (typeof BucketType)[keyof typeof BucketType];
export const BucketTypeSchema = z.enum([BucketType.LOCKED, BucketType.SPEND]);

export const BucketHealth = {
  ON_TRACK: 'ON_TRACK',
  NEARLY_USED: 'NEARLY_USED',
  OVER: 'OVER',
} as const;
export type BucketHealth = (typeof BucketHealth)[keyof typeof BucketHealth];
export const BucketHealthSchema = z.enum([
  BucketHealth.ON_TRACK,
  BucketHealth.NEARLY_USED,
  BucketHealth.OVER,
]);

export const LoanDirection = {
  LENT: 'LENT',
  BORROWED: 'BORROWED',
} as const;
export type LoanDirection = (typeof LoanDirection)[keyof typeof LoanDirection];
export const LoanDirectionSchema = z.enum([LoanDirection.LENT, LoanDirection.BORROWED]);

export const LoanStatus = {
  OPEN: 'OPEN',
  SETTLED: 'SETTLED',
} as const;
export type LoanStatus = (typeof LoanStatus)[keyof typeof LoanStatus];
export const LoanStatusSchema = z.enum([LoanStatus.OPEN, LoanStatus.SETTLED]);

export const WaitItemStatus = {
  WAITING: 'WAITING',
  BOUGHT: 'BOUGHT',
  DROPPED: 'DROPPED',
} as const;
export type WaitItemStatus = (typeof WaitItemStatus)[keyof typeof WaitItemStatus];
export const WaitItemStatusSchema = z.enum([
  WaitItemStatus.WAITING,
  WaitItemStatus.BOUGHT,
  WaitItemStatus.DROPPED,
]);

export const AuditAction = {
  USER_LOGIN: 'USER_LOGIN',
  USER_LOGIN_FAILED: 'USER_LOGIN_FAILED',
  USER_LOGOUT: 'USER_LOGOUT',
  USER_CREATED: 'USER_CREATED',
  USER_UPDATED: 'USER_UPDATED',
  USER_ROLE_CHANGED: 'USER_ROLE_CHANGED',
  USER_BLOCKED: 'USER_BLOCKED',
  USER_UNBLOCKED: 'USER_UNBLOCKED',
  USER_SOFT_DELETED: 'USER_SOFT_DELETED',
  USER_RESTORED: 'USER_RESTORED',
  USER_PASSWORD_RESET_FORCED: 'USER_PASSWORD_RESET_FORCED',
  USER_SESSIONS_REVOKED: 'USER_SESSIONS_REVOKED',
  USER_PASSWORD_CHANGED: 'USER_PASSWORD_CHANGED',
  USER_SETTINGS_CHANGED: 'USER_SETTINGS_CHANGED',
  USER_DATA_EXPORTED: 'USER_DATA_EXPORTED',
  SUPPORT_ACCESS_STARTED: 'SUPPORT_ACCESS_STARTED',
  SUPPORT_ACCESS_ENDED: 'SUPPORT_ACCESS_ENDED',
  SALARY_RECEIVED: 'SALARY_RECEIVED',
  BUCKET_TRANSFER: 'BUCKET_TRANSFER',
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];
export const AuditActionSchema = z.enum([
  AuditAction.USER_LOGIN,
  AuditAction.USER_LOGIN_FAILED,
  AuditAction.USER_LOGOUT,
  AuditAction.USER_CREATED,
  AuditAction.USER_UPDATED,
  AuditAction.USER_ROLE_CHANGED,
  AuditAction.USER_BLOCKED,
  AuditAction.USER_UNBLOCKED,
  AuditAction.USER_SOFT_DELETED,
  AuditAction.USER_RESTORED,
  AuditAction.USER_PASSWORD_RESET_FORCED,
  AuditAction.USER_SESSIONS_REVOKED,
  AuditAction.USER_PASSWORD_CHANGED,
  AuditAction.USER_SETTINGS_CHANGED,
  AuditAction.USER_DATA_EXPORTED,
  AuditAction.SUPPORT_ACCESS_STARTED,
  AuditAction.SUPPORT_ACCESS_ENDED,
  AuditAction.SALARY_RECEIVED,
  AuditAction.BUCKET_TRANSFER,
]);

export const PermissionKey = {
  ADMIN_ACCESS: 'admin:access',
  USERS_READ: 'users:read',
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_ROLE_CHANGE: 'users:role_change',
  USERS_BLOCK: 'users:block',
  USERS_DELETE: 'users:delete',
  USERS_RESTORE: 'users:restore',
  USERS_FORCE_RESET: 'users:force_reset',
  USERS_REVOKE_SESSIONS: 'users:revoke_sessions',
  AUDIT_READ: 'audit:read',
  AUDIT_EXPORT: 'audit:export',
  SUPPORT_ACCESS_START: 'support_access:start',
  SELF_BUDGET_MANAGE: 'self:budget_manage',
  SELF_DATA_EXPORT: 'self:data_export',
  SELF_ACCOUNT_DELETE: 'self:account_delete',
} as const;
export type PermissionKey = (typeof PermissionKey)[keyof typeof PermissionKey];
export const PermissionKeySchema = z.enum([
  PermissionKey.ADMIN_ACCESS,
  PermissionKey.USERS_READ,
  PermissionKey.USERS_CREATE,
  PermissionKey.USERS_UPDATE,
  PermissionKey.USERS_ROLE_CHANGE,
  PermissionKey.USERS_BLOCK,
  PermissionKey.USERS_DELETE,
  PermissionKey.USERS_RESTORE,
  PermissionKey.USERS_FORCE_RESET,
  PermissionKey.USERS_REVOKE_SESSIONS,
  PermissionKey.AUDIT_READ,
  PermissionKey.AUDIT_EXPORT,
  PermissionKey.SUPPORT_ACCESS_START,
  PermissionKey.SELF_BUDGET_MANAGE,
  PermissionKey.SELF_DATA_EXPORT,
  PermissionKey.SELF_ACCOUNT_DELETE,
]);

export const ThemeMode = {
  LIGHT: 'light',
  DARK: 'dark',
  SYSTEM: 'system',
} as const;
export type ThemeMode = (typeof ThemeMode)[keyof typeof ThemeMode];
export const ThemeModeSchema = z.enum([ThemeMode.LIGHT, ThemeMode.DARK, ThemeMode.SYSTEM]);
