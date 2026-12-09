import z from 'zod'
import { usernameSchema } from './user.schema'

export const updateProfileSchema = z.strictObject({
    username: usernameSchema.optional(),
    displayName: z.string().trim().min(2).max(22).nullable().optional(),
    primaryColor: z.string().regex(/^#[0-9a-f]{6}$/i).toLowerCase().optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    pronouns: z.string().trim().max(40).nullable().optional(),
    removeAvatar: z.boolean().optional(),
    removeBanner: z.boolean().optional()
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
