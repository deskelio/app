import z from 'zod'
import { usernameMaxLength, usernameMinLength } from '@deskelio/shared'
import { passwordSchema } from './user.schema'

export const loginSchema = z.object({
    username: z.string()
        .regex(/^(?!.*\.\.)(?!.*\.$)[^\W][\w.]*$/, { error: 'INVALID_USERNAME' })
        .min(usernameMinLength)
        .max(usernameMaxLength),
    password: passwordSchema
});

export type LoginInput = z.infer<typeof loginSchema>;
