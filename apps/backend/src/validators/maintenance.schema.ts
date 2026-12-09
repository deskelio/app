import z from 'zod'

export const maintenanceUpdateSchema = z.strictObject({
    maintenance: z.strictObject({
        enabled: z.boolean(),
        message: z.string().trim().max(1000)
    })
});
