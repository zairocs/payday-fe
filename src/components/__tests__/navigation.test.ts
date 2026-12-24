import { describe, expect, it } from 'vitest';
import { createSeedDatabase } from '@/lib/api/mockDb';
import { getNavGroups } from '@/components/navigation';

const [user, admin] = createSeedDatabase().users;
const paths = (u: typeof user) => getNavGroups(u ?? null).flatMap((g) => g.items.map((i) => i.to));

describe('getNavGroups', () => {
  it('links to every section a user can open', () => {
    expect(paths(user)).toEqual([
      '/',
      '/expenses',
      '/recurring',
      '/reports',
      '/wait-queue',
      '/sinking-funds',
      '/loans',
      '/settings',
    ]);
  });

  it('adds the admin sections for admins only', () => {
    expect(paths(admin)).toEqual([...paths(user), '/admin/users', '/admin/audit']);
  });
});
