import { describe, expect, it } from 'vitest'
import { UserFlags } from '@deskelio/shared'

import type { User } from '../src/entities/user.entity'
import { TodoPolicy } from '../src/policies/todo.policy'
import { AdminPolicy } from '../src/policies/admin.policy'

const actor = (flags = 0) => {
    return { id: 'owner', flags } as User;
}

describe('permissions', () => {
    it('prevents admins from disabling themselves or removing their own admin role', () => {
        expect(AdminPolicy.updateUser('owner', 'owner', 0)).toBe(false);
        expect(AdminPolicy.updateUser('owner', 'owner', UserFlags.ADMIN | UserFlags.DISABLED)).toBe(false);
        expect(AdminPolicy.updateUser('owner', 'owner', UserFlags.DISABLED)).toBe(false);
    });

    it('allows safe self edits and flag changes on other users', () => {
        expect(AdminPolicy.updateUser('owner', 'owner')).toBe(true);
        expect(AdminPolicy.updateUser('owner', 'owner', UserFlags.ADMIN)).toBe(true);
        expect(AdminPolicy.updateUser('owner', 'another-user', 0)).toBe(true);
        expect(AdminPolicy.updateUser('owner', 'another-user', UserFlags.DISABLED)).toBe(true);
    });

    it.each(['list', 'create', 'update', 'delete'] as const)('allows %s only on the owner tasks', (op) => {
        expect(TodoPolicy[op](actor(), 'owner')).toBe(true);
        expect(TodoPolicy[op](actor(), 'another-user')).toBe(false);
        expect(TodoPolicy[op](actor(UserFlags.ADMIN), 'another-user')).toBe(false);
    });

    it('denies administration to ordinary users and unrelated flags', () => {
        expect(AdminPolicy.manageUsers(actor())).toBe(false);
        expect(AdminPolicy.manageUsers(actor(2))).toBe(false);
    });
    
    it('allows administration when the admin flag is present among other flags', () => {
        expect(AdminPolicy.manageUsers(actor(UserFlags.ADMIN))).toBe(true);
        expect(AdminPolicy.manageUsers(actor(UserFlags.ADMIN | 2))).toBe(true);
    });
});
