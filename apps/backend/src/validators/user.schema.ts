import z from 'zod'
import { usernameRegex, isReservedUsername } from '@deskelio/shared'
import { config } from '../config'

export const usernameSchema = z
    .string()
    .toLowerCase()
    .regex(usernameRegex, { error: 'INVALID_USERNAME' })
    .refine((username) => !isReservedUsername(username), { error: 'USERNAME_ALREADY_EXISTS' });

export const passwordSchema = z.string().max(1024);
export const newPasswordSchema = config.NODE_ENV === 'DEV' ? passwordSchema : passwordSchema.min(8);

export const createUserSchema = z.object({
    displayName: z.string().min(3).max(22).nullable().optional(),
    username: usernameSchema,
    password: newPasswordSchema,
});

export const updateUserSchema = z
    .object({
        displayName: z.string().min(2).nullable().optional(),
        username: usernameSchema.optional()
    })
    .refine((data) => Object.keys(data).length > 0, { error: 'ONE_FIELD_REQUIRED' });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
