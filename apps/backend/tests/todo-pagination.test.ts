import type { Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import { TodoController } from '../src/controllers/todo.controller'
import { TodoService } from '../src/services/todo.service'
import { listTodoQuerySchema, todoScopeSchema } from '../src/validators/todo.schema'

vi.mock('../src/services/todo.service', () => ({
    TodoService: {
        list: vi.fn(async () => []),
        listPage: vi.fn(async () => ({
            data: [],
            meta: { page: 1, limit: 50, total: 0, totalPages: 1 }
        }))
    }
}));

const list = async (query: unknown) => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
    await TodoController.list({ userId: 'owner', query } as unknown as Request, res as unknown as Response);
    return res;
};

describe('todo pagination', () => {
    it('requires an explicit, valid bulk scope and accepts a DST-short local day', () => {
        expect(todoScopeSchema.parse({ scope: 'all' })).toEqual({ scope: 'all' });
        const start = '2026-03-28T23:00:00Z';
        const end = '2026-03-29T22:00:00Z';
        expect(todoScopeSchema.parse({ scope: 'date', start, end })).toEqual({ scope: 'date', start: new Date(start), end: new Date(end) });
        for (const invalid of [{}, { scope: 'date', start }, { scope: 'all', start, end }, { scope: 'date', start: end, end: start }]) {
            expect(todoScopeSchema.safeParse(invalid).success).toBe(false);
        }
    });

    it('parses defaults and string query parameters', () => {
        expect(listTodoQuerySchema.parse({})).toEqual({ page: 1, limit: 50 });
        expect(listTodoQuerySchema.parse({ page: '2', limit: '25' })).toEqual({ page: 2, limit: 25 });
    });

    it.each([
        { page: '0' },
        { page: '-1' },
        { page: '1.5' },
        { page: '1000001' },
        { limit: '0' },
        { limit: '101' },
        { limit: 'all' },
        { limit: ['20'] },
        { page: true },
        { sort: 'arbitrary' }
    ])('rejects invalid pagination: %j', (query) => {
        expect(listTodoQuerySchema.safeParse(query).success).toBe(false);
    });

    it('keeps the existing unpaged HTTP contract when pagination is not requested', async () => {
        const response = await list({});

        expect(TodoService.list).toHaveBeenCalledWith('owner');
        expect(TodoService.listPage).not.toHaveBeenCalled();
        expect(response.json).toHaveBeenCalledWith({ data: [] });
    });

    it('opts into bounded reads when page or limit is supplied', async () => {
        const response = await list({ limit: '50' });

        expect(TodoService.list).not.toHaveBeenCalled();
        expect(TodoService.listPage).toHaveBeenCalledWith('owner', { page: 1, limit: 50 });
        expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ meta: expect.any(Object) }));
    });

    it('rejects invalid query parameters before calling the service', async () => {
        const response = await list({ limit: '1000' });
        
        expect(response.status).toHaveBeenCalledWith(422);
        expect(TodoService.list).not.toHaveBeenCalled();
        expect(TodoService.listPage).not.toHaveBeenCalled();
    });
});
