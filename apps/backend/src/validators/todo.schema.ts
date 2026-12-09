import z from 'zod'

const timestamp = z.iso.datetime().transform((value) => new Date(value));

const queryInteger = (max: number) => z.union([z.string(), z.number()])
    .transform((value) => Number(value)).pipe(z.number().int().min(1).max(max));

export const listTodoQuerySchema = z.strictObject({
    page: queryInteger(1_000_000).default(1),
    limit: queryInteger(100).default(50)
});

export type ListTodoQuery = z.infer<typeof listTodoQuerySchema>;

export const todoScopeSchema = z.discriminatedUnion('scope', [
    z.strictObject({ scope: z.literal('all') }),
    z.strictObject({ scope: z.literal('date'), start: timestamp, end: timestamp })
        .refine(({ start, end }) => {
            const duration = end.getTime() - start.getTime();
            return duration > 0 && duration <= 26 * 60 * 60 * 1000;
        }, { path: ['end'] })
]);

export type TodoScopeInput = z.infer<typeof todoScopeSchema>;

export const todayTodoQuerySchema = z.strictObject({ start: timestamp, end: timestamp })
    .refine(({ start, end }) => {
        const duration = end.getTime() - start.getTime();
        return duration > 0 && duration <= 26 * 60 * 60 * 1000;
    }, { path: ['end'] });

export const createTodoSchema = z.object({
    title: z.string().trim().min(3).max(200),
    createdAt: timestamp.optional()
});

export const updateTodoSchema = z.object({
    isCompleted: z.boolean().optional(),
    title: z.string().trim().min(3).max(200).optional(),
    createdAt: timestamp.optional()
});

export const reorderTodoSchema = z.strictObject({
    id: z.uuid(),
    targetId: z.uuid(),
    placement: z.enum(['before', 'after'])
}).refine(({ id, targetId }) => id !== targetId, { path: ['targetId'] });

export type ReorderTodoInput = z.infer<typeof reorderTodoSchema>;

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
