import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Ban,
  ChevronDown,
  CircleCheck,
  Eye,
  KeyRound,
  LogOut,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { PermissionKey, UserStatus, can, type User } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MenuItem } from '@/components/shared/MenuItem';
import { EditUserDialog } from '@/features/admin/components/EditUserDialog';
import { refreshAdminData } from '@/features/admin/refresh';

interface UserActionsProps {
  user: User;
  /** Leaves out View, for use on the user's own page. */
  hideView?: boolean;
}

/** Everything an admin can do to one account. Nobody can block or delete themselves. */
export function UserActions({ user, hideView }: UserActionsProps) {
  const actor = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<'edit' | 'reset' | 'signOut' | 'block' | 'delete' | null>(
    null,
  );

  const mutation = useMutation({
    mutationFn: async (action: 'block' | 'unblock' | 'delete' | 'restore') => {
      if (action === 'delete') {
        await apiClient.softDeleteUser(user.id, 'Deleted by admin');
        return `${user.name} deleted. You can restore them for 30 days`;
      }
      if (action === 'restore') {
        await apiClient.restoreUser(user.id);
        return `${user.name} restored`;
      }
      const blocked = action === 'block';
      const reason = blocked ? 'Suspended by admin' : 'Unblocked by admin';
      await apiClient.setUserBlocked(user.id, blocked, reason);
      return `${user.name} ${action}ed`;
    },
    onSuccess: (message) => {
      refreshAdminData(queryClient);
      toast.success(message);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resetMutation = useMutation({
    mutationFn: () => apiClient.forcePasswordReset(user.id),
    onSuccess: ({ emailSent }) => {
      refreshAdminData(queryClient);
      if (emailSent) toast.success(`Reset email sent to ${user.email}`);
      else {
        toast.warning(
          'Their old password no longer works, but the email couldn’t be sent. Try again later.',
          { duration: 10_000 },
        );
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const signOutMutation = useMutation({
    mutationFn: () => apiClient.revokeUserSessions(user.id),
    onSuccess: () => {
      refreshAdminData(queryClient);
      toast.success(`${user.name} signed out everywhere`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const isSelf = user.id === actor?.id;
  const isDeleted = user.deletedAt !== null;
  const canEdit = !isDeleted && can(actor, PermissionKey.USERS_UPDATE);
  // A blocked account is already signed out, and can't use a reset link.
  const isActiveOther = !isDeleted && !isSelf && user.status === UserStatus.ACTIVE;
  const canReset = isActiveOther && can(actor, PermissionKey.USERS_FORCE_RESET);
  const canSignOut = isActiveOther && can(actor, PermissionKey.USERS_REVOKE_SESSIONS);
  const canBlock = !isDeleted && !isSelf && can(actor, PermissionKey.USERS_BLOCK);
  const canDelete = !isDeleted && !isSelf && can(actor, PermissionKey.USERS_DELETE);
  const canRestore = isDeleted && can(actor, PermissionKey.USERS_RESTORE);
  const canDoAnything = canEdit || canReset || canSignOut || canBlock || canDelete || canRestore;
  if (hideView && !canDoAnything) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" aria-label={`Actions for ${user.name}`}>
            Actions
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!hideView && (
            <MenuItem
              icon={Eye}
              label="View"
              onSelect={() => navigate(`/admin/users/${user.id}`)}
            />
          )}
          {canEdit && <MenuItem icon={Pencil} label="Edit" onSelect={() => setDialog('edit')} />}
          {canReset && (
            <MenuItem
              icon={KeyRound}
              label="Force password reset"
              onSelect={() => setDialog('reset')}
            />
          )}
          {canSignOut && (
            <MenuItem
              icon={LogOut}
              label="Sign out everywhere"
              onSelect={() => setDialog('signOut')}
            />
          )}
          {canBlock &&
            (user.status === UserStatus.BLOCKED ? (
              <MenuItem
                icon={CircleCheck}
                label="Unblock"
                onSelect={() => mutation.mutate('unblock')}
              />
            ) : (
              <MenuItem icon={Ban} label="Block" onSelect={() => setDialog('block')} />
            ))}
          {canRestore && (
            <MenuItem
              icon={RotateCcw}
              label="Restore"
              onSelect={() => mutation.mutate('restore')}
            />
          )}
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <MenuItem
                icon={Trash2}
                label="Delete"
                destructive
                onSelect={() => setDialog('delete')}
              />
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <EditUserDialog open={dialog === 'edit'} onClose={() => setDialog(null)} user={user} />
      <ConfirmDialog
        open={dialog === 'reset'}
        onClose={() => setDialog(null)}
        title={`Force a password reset for ${user.name}?`}
        description="Their password stops working now and they’re signed out. We’ll email them a link to choose a new one."
        confirmLabel="Force reset"
        destructive
        loadingText="Resetting…"
        onConfirm={() => resetMutation.mutateAsync()}
      />
      <ConfirmDialog
        open={dialog === 'signOut'}
        onClose={() => setDialog(null)}
        title={`Sign ${user.name} out everywhere?`}
        description="They’ll need to sign in again on every device. Their password stays the same."
        confirmLabel="Sign out"
        loadingText="Signing out…"
        onConfirm={() => signOutMutation.mutateAsync()}
      />
      <ConfirmDialog
        open={dialog === 'block'}
        onClose={() => setDialog(null)}
        title={`Block ${user.name}?`}
        description="They won’t be able to sign in until you unblock them. Their data is kept."
        confirmLabel="Block user"
        destructive
        loadingText="Blocking…"
        onConfirm={() => mutation.mutateAsync('block')}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title={`Delete ${user.name}?`}
        description="They won’t be able to sign in any more. You can restore the account for 30 days."
        confirmLabel="Delete user"
        destructive
        loadingText="Deleting…"
        onConfirm={() => mutation.mutateAsync('delete')}
      />
    </>
  );
}
