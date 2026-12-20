import { describe, expect, it } from 'vitest'
import { adminUpdateUserSchema } from '../src/validators/admin.schema'

describe('admin profile moderation', () => {
    it('accepts clearing public profile fields and resetting the color', () => {
        const input = { avatar: null, banner: null, bio: null, pronouns: null, displayName: null, primaryColor: '#5865f2' };
        expect(adminUpdateUserSchema.parse(input)).toEqual(input);
    });

    it('accepts a temporary username', () => {
        expect(adminUpdateUserSchema.parse({ username: 'temp12457687864' }).username).toBe('temp12457687864');
    });

    it.each(['avatar', 'banner', 'bio', 'pronouns'])('only allows clearing %s', (field) => {
        expect(adminUpdateUserSchema.safeParse({ [field]: 'replacement' }).success).toBe(false);
    });

    it('rejects null for the non-nullable profile color', () => {
        expect(adminUpdateUserSchema.safeParse({ primaryColor: null }).success).toBe(false);
    });
});
