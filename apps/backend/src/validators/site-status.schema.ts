import z from 'zod'

export const siteStatusUpdateSchema = z.object({
    maintenance: z.object({
        enabled: z.boolean(),
        message: z.string().trim().max(1000)
    }).strict().optional(),
    announcement: z.object({
        message: z.string().trim().min(1).max(500),
        level: z.enum(['info', 'warning']),
        expiresAt: z.iso.datetime().nullable().refine(
            (value) => value === null || Date.parse(value) > Date.now(),
            'Expiration must be in the future'
        )
    }).strict().nullable().optional()
}).strict().refine((value) => value.maintenance !== undefined || value.announcement !== undefined);
