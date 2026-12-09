import z from 'zod'

export const siteStatusUpdateSchema = z.strictObject({
    maintenance: z.strictObject({
        enabled: z.boolean(),
        message: z.string().trim().max(1000)
    })
});
