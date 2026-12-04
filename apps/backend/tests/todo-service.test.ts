import { beforeEach, describe, expect, it, vi } from 'vitest';
import { todoRepository } from '../src/repositories/todo.repository'
import { TodoService } from '../src/services/todo.service'
import { eventBus } from '../src/bus'



vi.mock('../src/repositories/todo.repository', () => ({
    todoRepository: {
        findByUserId: vi.fn(),
        findPageByUserId: vi.fn(),
        findByDateRange: vi.fn(),
        create: vi.fn(),
        createMany: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        deleteScope: vi.fn(),
        count: vi.fn()
    }
}));

vi.mock('../src/bus', () => ({ eventBus: { publish: vi.fn() } }));

beforeEach(() => vi.resetAllMocks());

describe('TodoService repository boundary', () => {
    it('deletes the complete owner scope without reading the displayed page', async () => {
        vi.mocked(todoRepository.deleteScope).mockResolvedValue({ raw: [], affected: 120 });
        expect(await TodoService.removeScope('owner', { scope: 'all' })).toEqual({ deleted: 120 });
        expect(todoRepository.deleteScope).toHaveBeenCalledWith('owner', undefined);
        expect(todoRepository.findByUserId).not.toHaveBeenCalled();
        expect(eventBus.publish).toHaveBeenCalledExactlyOnceWith({ type: 'TODOS_CHANGED', userId: 'owner' });
    });

    it('uses the entire local-day range for date counts and deletion', async () => {
        const start = new Date('2026-03-29T00:00:00Z');
        const end = new Date('2026-03-30T00:00:00Z');
        vi.mocked(todoRepository.count).mockResolvedValue(60);
        vi.mocked(todoRepository.deleteScope).mockResolvedValue({ raw: [], affected: 60 });
        expect(await TodoService.count('owner', { scope: 'date', start, end })).toBe(60);
        await TodoService.removeScope('owner', { scope: 'date', start, end });
        expect(todoRepository.count).toHaveBeenCalledWith('owner', { start, end });
        expect(todoRepository.deleteScope).toHaveBeenCalledWith('owner', { start, end });
    });

    it('returns pagination metadata without loading all todos', async () => {
        vi.mocked(todoRepository.findPageByUserId).mockResolvedValue([[], 125]);
        
        expect(await TodoService.listPage('owner', { page: 2, limit: 50 })).toEqual({
            data: [], meta: { page: 2, limit: 50, total: 125, totalPages: 3 }
        });

        expect(todoRepository.findPageByUserId).toHaveBeenCalledWith('owner', 2, 50);
        expect(todoRepository.findByUserId).not.toHaveBeenCalled();
    });

    it('lists only the requested user todos', async () => {
        vi.mocked(todoRepository.findByUserId).mockResolvedValue([]);
        
        expect(await TodoService.list('owner')).toEqual([]);
        expect(todoRepository.findByUserId).toHaveBeenCalledWith('owner');
    });

    it('emits a change after persistence succeeds', async () => {
        vi.mocked(todoRepository.create).mockImplementation(async () => {
            expect(eventBus.publish).not.toHaveBeenCalled();

            return { id: 'todo-id', title: 'Task' } as never;
        });

        const todo = await TodoService.create('owner', { title: 'Task' });

        expect(todoRepository.create).toHaveBeenCalledWith('owner', { title: 'Task' });
        expect(todo.id).toBe('todo-id');
        expect(eventBus.publish).toHaveBeenCalledWith({ type: 'TODOS_CHANGED', userId: 'owner' });
    });

    it('does not emit when persistence fails', async () => {
        vi.mocked(todoRepository.create).mockRejectedValue(new Error('database unavailable'));
        await expect(TodoService.create('owner', { title: 'Task' })).rejects.toThrow('database unavailable');
        expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it('keeps the not-found decision in the service', async () => {
        vi.mocked(todoRepository.update).mockResolvedValue(null);
        await expect(TodoService.update('owner', 'missing', { title: 'Task' })).rejects.toThrow();
        expect(todoRepository.update).toHaveBeenCalledWith('owner', 'missing', { title: 'Task' });
        expect(eventBus.publish).not.toHaveBeenCalled();
    });

    it('duplicates titles as incomplete tasks for the same owner', async () => {
        const sourceStart = new Date('2026-01-01');
        const sourceEnd = new Date('2026-01-02');
        const destination = new Date('2026-01-03');

        vi.mocked(todoRepository.findByDateRange).mockResolvedValue([{ title: 'Task', isCompleted: true }] as never);
        vi.mocked(todoRepository.createMany).mockResolvedValue([]);

        await TodoService.duplicateDate('owner', { sourceStart, sourceEnd, destination });

        expect(todoRepository.findByDateRange).toHaveBeenCalledWith('owner', sourceStart, sourceEnd);
        expect(todoRepository.createMany).toHaveBeenCalledWith('owner', [{ title: 'Task', createdAt: destination, isCompleted: false }]);
    });

    it('does not persist or emit when the source date is empty', async () => {
        vi.mocked(todoRepository.findByDateRange).mockResolvedValue([]);
        
        const date = new Date();
        await expect(TodoService.duplicateDate('owner', { sourceStart: date, sourceEnd: date, destination: date })).rejects.toThrow();
        
        expect(todoRepository.createMany).not.toHaveBeenCalled();
        expect(eventBus.publish).not.toHaveBeenCalled();
    });
});
