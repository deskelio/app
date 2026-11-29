import z from 'zod'
import { newPasswordSchema, createUserSchema } from './user.schema'

export const registerSchema = createUserSchema
    .extend({
        password: newPasswordSchema,
        password_confirmation: newPasswordSchema,
        acceptedTerms: z.literal(true, { error: 'TERMS_REQUIRED' })
    })
    .refine((data) => data.password === data.password_confirmation, {
        path: ['password_confirmation'],
        error: 'PASSWORD_MISMATCH'
    });

export const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1).max(1024),
        password: newPasswordSchema,
        password_confirmation: newPasswordSchema
    })
    .refine((data) => data.password === data.password_confirmation, {
        path: ['password_confirmation'],
        error: 'PASSWORD_MISMATCH'
    });
