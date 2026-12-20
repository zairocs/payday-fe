import { PermissionKey, RoleKey, UserStatus } from './enums';
import { ROLE_IDS, User } from './types';

export const USER_PERMISSIONS: readonly PermissionKey[] = [
  PermissionKey.SELF_BUDGET_MANAGE,
  PermissionKey.SELF_DATA_EXPORT,
  PermissionKey.SELF_ACCOUNT_DELETE,
];

export const SUPER_ADMIN_PERMISSIONS: readonly PermissionKey[] = [
  ...USER_PERMISSIONS,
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
];

export function getPermissionsForRoleId(roleId: string): PermissionKey[] {
  if (roleId === ROLE_IDS.SUPER_ADMIN) {
    return [...SUPER_ADMIN_PERMISSIONS];
  }
  if (roleId === ROLE_IDS.USER) {
    return [...USER_PERMISSIONS];
  }
  return [];
}

export function getRoleKeyForRoleId(roleId: string): RoleKey {
  return roleId === ROLE_IDS.SUPER_ADMIN ? RoleKey.SUPER_ADMIN : RoleKey.USER;
}

/**
 * Primary RBAC check. UI components must always call can(user, permission),
 * never compare role names directly.
 */
export function can(
  user: Pick<User, 'roleId' | 'status' | 'permissions'> | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!user || user.status !== UserStatus.ACTIVE) {
    return false;
  }
  const perms = user.permissions ?? getPermissionsForRoleId(user.roleId);
  return perms.includes(permission);
}

/**
 * Admin safeguard: check whether the last remaining active super admin
 * would be removed by demotion, blocking, or soft deletion.
 */
export function isLastActiveSuperAdmin(
  allUsers: Pick<User, 'id' | 'roleId' | 'status' | 'deletedAt'>[],
  targetUserId: string,
): boolean {
  const activeSuperAdmins = allUsers.filter(
    (u) =>
      u.roleId === ROLE_IDS.SUPER_ADMIN &&
      u.status === UserStatus.ACTIVE &&
      u.deletedAt === null,
  );
  return activeSuperAdmins.length === 1 && activeSuperAdmins[0]?.id === targetUserId;
}

export interface SafeguardResult {
  allowed: boolean;
  reason?: string;
}

export function checkAdminActionSafeguards(params: {
  actorId: string;
  targetUserId: string;
  action: 'block' | 'delete' | 'demote';
  allUsers: Pick<User, 'id' | 'roleId' | 'status' | 'deletedAt'>[];
}): SafeguardResult {
  const { actorId, targetUserId, action, allUsers } = params;

  if ((action === 'block' || action === 'delete') && actorId === targetUserId) {
    return {
      allowed: false,
      reason: `You cannot ${action} your own account.`,
    };
  }

  if (isLastActiveSuperAdmin(allUsers, targetUserId)) {
    return {
      allowed: false,
      reason: `Cannot ${action} the last remaining active super admin.`,
    };
  }

  return { allowed: true };
}
