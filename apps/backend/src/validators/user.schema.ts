import z from 'zod'
import { usernameRegex, isReservedUsername } from '@deskelio/shared'
import { config } from '../config'
import { BCRYPT_MAX_BYTES } from '../utils/password'

export const usernameSchema = z
    .string()
    .toLowerCase()
    .regex(usernameRegex, { error: 'INVALID_USERNAME' })
    .refine((username) => !isReservedUsername(username), { error: 'USERNAME_ALREADY_EXISTS' });

export const emailSchema = z.string().trim().toLowerCase().max(254).email({ error: 'INVALID_EMAIL' });

export const passwordSchema = z.string().max(1024);
export const newPasswordSchema = (config.NODE_ENV === 'DEV' ? passwordSchema : passwordSchema.min(8))
    .refine((password) => Buffer.byteLength(password, 'utf8') <= BCRYPT_MAX_BYTES, {
        error: 'Password must not exceed 72'
    });

export const createUserSchema = z.object({
    displayName: z.string().min(3).max(22).nullable().optional(),
    username: usernameSchema,
    email: emailSchema,
    password: newPasswordSchema
});

export const updateUserSchema = z
    .object({
        displayName: z.string().trim().min(2).max(22).nullable().optional(),
        username: usernameSchema.optional(),
        email: emailSchema.optional()
    })
    .refine((data) => Object.keys(data).length > 0, { error: 'ONE_FIELD_REQUIRED' });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
