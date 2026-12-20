import z from 'zod'
import { emailSchema, newPasswordSchema } from './user.schema'

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const verifyEmailSchema = z.object({
    token: z.string({ error: 'ACCOUNT_LINK_INVALID' }).regex(/^[a-f0-9]{64}$/, { error: 'ACCOUNT_LINK_INVALID' })
});

export const resetPasswordSchema = verifyEmailSchema.extend({
    password: newPasswordSchema,
    password_confirmation: newPasswordSchema
}).refine((data) => data.password === data.password_confirmation, {
    path: ['password_confirmation'],
    error: 'PASSWORD_MISMATCH'
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
