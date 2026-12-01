import { describe, expect, it } from 'vitest';
import { UserFlags } from '@nodus/shared';
import type { User } from '../src/entities/user.entity';
import { TodoPolicy } from '../src/policies/todo.policy';
import { AdminPolicy } from '../src/policies/admin.policy';

function actor(flags = 0): User { return { id: 'owner', flags } as User; }

describe('permissions', () => {
    it.each(['list', 'create', 'update', 'delete'] as const)('allows %s only on the owner tasks', operation => {
        expect(TodoPolicy[operation](actor(), 'owner')).toBe(true);
        expect(TodoPolicy[operation](actor(), 'another-user')).toBe(false);
        expect(TodoPolicy[operation](actor(UserFlags.ADMIN), 'another-user')).toBe(false);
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
