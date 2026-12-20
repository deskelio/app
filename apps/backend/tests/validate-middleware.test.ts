import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Request, Response } from 'express'
import z from 'zod'
import { validateBody } from '../src/middlewares/validate.middleware'
import { createTodoSchema } from '../src/validators/todo.schema'

const context = (body: unknown) => {
    const req = { body } as Request;
    
    const res = {
        status: vi.fn(),
        json: vi.fn()
    };
    
    res.status.mockReturnValue(res);
    
    return { req, res, next: vi.fn() };
}

describe('request body validation', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('passes parsed input to the next middleware', () => {
        const { req, res, next } = context({
            title: '  Valid task  ',
            createdAt: '2026-01-15T00:00:00Z'
        });
    
        validateBody(createTodoSchema)(req, res as unknown as Response, next);
        
        expect(req.body).toEqual({ title: 'Valid task', createdAt: new Date('2026-01-15T00:00:00Z') });
        expect(next).toHaveBeenCalledExactlyOnceWith();
        expect(res.status).not.toHaveBeenCalled();
    });

    it('returns 400 for an input of the wrong type and stops the middleware chain', () => {
        const { req, res, next } = context({ title: 123 });

        validateBody(createTodoSchema)(req, res as unknown as Response, next);
        
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ errors: { title: 'INVALID_TYPE' } });
        expect(next).not.toHaveBeenCalled();
    });

    it('returns 422 for a title violating the business limits', () => {
        const { req, res, next } = context({ title: 'x' });
        
        validateBody(createTodoSchema)(req, res as unknown as Response, next);
        
        expect(res.status).toHaveBeenCalledWith(422);
        expect(res.json).toHaveBeenCalledWith({ errors: { title: 'TOO_SMALL' } });
        expect(next).not.toHaveBeenCalled();
    });

    it('preserves explicit password-mismatch validation messages', () => {
        const schema = z.object({ password: z.string().refine(() => false, 'PASSWORD_MISMATCH') });
        const { req, res, next } = context({ password: 'example' });
        
        validateBody(schema)(req, res as unknown as Response, next);
        
        expect(res.json).toHaveBeenCalledWith({ errors: { password: 'PASSWORD_MISMATCH' } });
        expect(next).not.toHaveBeenCalled();
    });

    it('forwards unexpected errors to the error handler', () => {
        const error = new Error('Unexpected failure');
        const schema = z.string().transform(() => { throw error; });
        
        const { req, res, next } = context('input');
        
        validateBody(schema)(req, res as unknown as Response, next);
        
        expect(next).toHaveBeenCalledExactlyOnceWith(error);
        expect(res.status).not.toHaveBeenCalled();
    });
});
