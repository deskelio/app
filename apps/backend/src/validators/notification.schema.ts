import z from 'zod'

export const createNotificationSchema = z.strictObject({
    title: z.string().trim().min(1).max(120),
    message: z.string().trim().min(1).max(4000),
    level: z.enum(['info', 'warning']).default('info'),
    showModal: z.boolean().default(false),
    expiresAt: z.iso.datetime().nullable().default(null).refine((value) => value === null || Date.parse(value) > Date.now())
});

export const notificationQuerySchema = z.strictObject({
    page: z.coerce.number().int().min(1).max(1000000).default(1),
    unread: z.enum(['true', 'false']).default('false').transform((value) => value === 'true')
});

export type NotificationQuery = z.infer<typeof notificationQuerySchema>;
export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
