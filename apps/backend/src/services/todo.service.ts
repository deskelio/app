import { todoRepository } from '../repositories/todo.repository'
import { HttpNotFoundError } from '../utils/http-errors'
import { CreateTodoInput, DuplicateTodoDateInput, ListTodoQuery, TodoScopeInput, UpdateTodoInput, ReorderTodoInput } from '../validators/todo.schema'
import { eventBus } from '../bus'

export class TodoService {
    static list(userId: string) {
        return todoRepository.findByUserId(userId);
    }

    static async listPage(userId: string, { page, limit }: ListTodoQuery) {
        const [data, total] = await todoRepository.findPageByUserId(userId, page, limit);
        return { data, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
    }

    static async today(userId: string, start: Date, end: Date) {
        const items = await todoRepository.findTodayByDateRange(userId, start, end);
        return { items, total: items.length, remaining: items.filter((item) => !item.isCompleted).length };
    }

    static async create(userId: string, data: CreateTodoInput) {
        const saved = await todoRepository.create(userId, data);

        eventBus.publish({ type: 'TODOS_CHANGED', userId });

        return saved;
    }

    static async duplicateDate(userId: string, { sourceStart, sourceEnd, destination }: DuplicateTodoDateInput) {
        const source = await todoRepository.findByDateRange(userId, sourceStart, sourceEnd);

        if (!source.length) {
            throw new HttpNotFoundError('TODO_NOT_FOUND');
        }

        const copies = await todoRepository.createMany(userId, source.map(({ title }) => ({
            title,
            createdAt: destination,
            isCompleted: false
        })));

        eventBus.publish({ type: 'TODOS_CHANGED', userId });
        
        return copies;
    }

    static async update(userId: string, id: string, data: UpdateTodoInput) {
        const todo = await todoRepository.update(userId, id, data);

        if (!todo) {
            throw new HttpNotFoundError('TODO_NOT_FOUND');
        }

        eventBus.publish({ type: 'TODOS_CHANGED', userId });

        return todo;
    }

    static async reorder(userId: string, input: ReorderTodoInput) {
        const todo = await todoRepository.reorder(userId, input);
        if (!todo) throw new HttpNotFoundError('TODO_NOT_FOUND');
        eventBus.publish({ type: 'TODOS_CHANGED', userId });
        return todo;
    }

    static count(userId: string, scope: TodoScopeInput) {
        return todoRepository.count(userId, scope.scope === 'date' ? { start: scope.start, end: scope.end } : undefined);
    }

    static async removeScope(userId: string, scope: TodoScopeInput) {
        const result = await todoRepository.deleteScope(userId, scope.scope === 'date' ? { start: scope.start, end: scope.end } : undefined);
        const deleted = result.affected ?? 0;
        if (deleted) eventBus.publish({ type: 'TODOS_CHANGED', userId });
        return { deleted };
    }

    static async remove(userId: string, id: string) {
        await todoRepository.delete(userId, id);

        eventBus.publish({ type: 'TODOS_CHANGED', userId });
    }
}
