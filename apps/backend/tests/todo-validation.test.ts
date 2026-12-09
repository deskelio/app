import { describe, expect, it } from 'vitest'
import { createTodoSchema, updateTodoSchema, duplicateTodoDateSchema } from '../src/validators/todo.schema'

const start = '2026-01-15T00:00:00.000Z';
const destination = '2026-02-01T00:00:00.000Z';

describe('todo validation', () => {
    it('trims titles and converts timestamps to Date values', () => {
        expect(createTodoSchema.parse({
            title: '  Plan tests  ',
            createdAt: start
        })).toEqual({
            title: 'Plan tests',
            createdAt: new Date(start)
        });
    });

    it.each(['', '  a ', 'x'.repeat(201)])('rejects an invalid title: %j', (title) => {
        expect(createTodoSchema.safeParse({ title }).success).toBe(false);
    });

    it('accepts title length boundaries and an omitted creation date', () => {
        for (const title of ['abc', 'x'.repeat(200)]) {
            expect(createTodoSchema.parse({ title })).toEqual({ title });
        }
    });
    
    it.each(['not-a-date', '2026-02-30T00:00:00Z'])('rejects invalid creation dates: %s', (createdAt) => {
        expect(createTodoSchema.safeParse({ title: 'Valid title', createdAt }).success).toBe(false);
    });
    
    it('accepts a completion-only update and rejects string booleans', () => {
        expect(updateTodoSchema.parse({ isCompleted: true })).toEqual({ isCompleted: true });
        expect(updateTodoSchema.safeParse({ isCompleted: 'true' }).success).toBe(false);
    });
    
    it.each([1, 24 * 60 * 60 * 1000, 26 * 60 * 60 * 1000])('accepts a duplication interval of %i ms', (duration) => {
        const sourceEnd = new Date(Date.parse(start) + duration).toISOString();
        const parsed = duplicateTodoDateSchema.parse({ sourceStart: start, sourceEnd, destination });

        expect(parsed.destination).toEqual(new Date(destination));
    });
    
    it.each([0, -1, 26 * 60 * 60 * 1000 + 1])('rejects a duplication interval of %i ms', (duration) => {
        const sourceEnd = new Date(Date.parse(start) + duration).toISOString();
        const result = duplicateTodoDateSchema.safeParse({ sourceStart: start, sourceEnd, destination });
        
        expect(result.success).toBe(false);
        
        if (!result.success) {
            expect(result.error.issues[0].path).toEqual(['sourceEnd']);
        }
    });
});
