import z from 'zod'

const timestamp = z.iso.datetime().transform((value) => new Date(value));

export const createTodoSchema = z.object({
    title: z.string().trim().min(3).max(200),
    createdAt: timestamp.optional()
});

export const updateTodoSchema = z.object({
    isCompleted: z.boolean().optional(),
    title: z.string().trim().min(3).max(200).optional(),
    createdAt: timestamp.optional()
});

export const duplicateTodoDateSchema = z.object({
    sourceStart: timestamp,
    sourceEnd: timestamp,
    destination: timestamp
}).refine(({ sourceStart, sourceEnd }) => {
    const duration = sourceEnd.getTime() - sourceStart.getTime();
    return duration > 0 && duration <= 26 * 60 * 60 * 1000;
}, { path: ['sourceEnd'] });

export type DuplicateTodoDateInput = z.infer<typeof duplicateTodoDateSchema>
export type CreateTodoInput = z.infer<typeof createTodoSchema>;
export type UpdateTodoInput = z.infer<typeof updateTodoSchema>;
