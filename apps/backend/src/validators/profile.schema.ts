import z from 'zod'
import { usernameSchema } from './user.schema'

export const imageCropSchema = z.strictObject({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().gt(0).max(1),
    height: z.number().gt(0).max(1)
}).refine((crop) => crop.x + crop.width <= 1 + 1e-8 && crop.y + crop.height <= 1 + 1e-8, { error: 'INVALID_PROFILE' });

export const updateProfileSchema = z.strictObject({
    username: usernameSchema.optional(),
    displayName: z.string().trim().min(2).max(22).nullable().optional(),
    primaryColor: z.string().regex(/^#[0-9a-f]{6}$/i).toLowerCase().optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    pronouns: z.string().trim().max(40).nullable().optional(),
    avatarCrop: imageCropSchema.optional(),
    bannerCrop: imageCropSchema.optional(),
    removeAvatar: z.boolean().optional(),
    removeBanner: z.boolean().optional()
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
