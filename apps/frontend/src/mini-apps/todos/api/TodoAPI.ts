import { api } from '@/utils/axios'
import type { ApiResponse } from '@/types/api'
import type { GatewayTodo as Todo } from '@deskelio/shared'

export interface TodoPage {
    data: Todo[];
    meta: { page: number; limit: number; total: number; totalPages: number };
}

export type TodoScope = { scope: 'all' } | { scope: 'date'; start: string; end: string };

export class TodoAPI {
    static get api() {
        return api;
    }

    static getList(signal?: AbortSignal, page = 1) {
        return api.get<TodoPage>('/users/@me/todos', { signal, params: { page, limit: 50 } });
    }

    static today(start: string, end: string, signal?: AbortSignal) {
        return api.get<ApiResponse<{ items: Todo[]; total: number; remaining: number }>>('/users/@me/todos/today', {
            params: { start, end }, signal
        });
    }

    static count(scope: TodoScope, signal?: AbortSignal) {
        return api.get<ApiResponse<{ count: number }>>('/users/@me/todos/count', { params: scope, signal });
    }

    static removeScope(scope: TodoScope) {
        return api.delete<ApiResponse<{ deleted: number }>>('/users/@me/todos', { data: scope });
    }

    static async create(payload: Partial<Todo>) {
        return await api.post<ApiResponse<Todo>>(`/users/@me/todos`, payload);
    }

    static async duplicateDate(payload: { sourceStart: string; sourceEnd: string; destination: string }) {
        return await api.post<ApiResponse<Todo[]>>(`/users/@me/todos/duplicate-date`, payload);
    }

    static async update(todoId: string, payload: Partial<Todo>) {
        return await api.patch<ApiResponse<Todo>>(`/users/@me/todos/${todoId}`, payload);
    }

    static reorder(id: string, targetId: string, placement: 'before' | 'after') {
        return api.patch<ApiResponse<Todo>>('/users/@me/todos/order', { id, targetId, placement });
    }

    static async delete(todoId: string) {
        return await api.delete<ApiResponse<Todo>>(`/users/@me/todos/${todoId}`);
    }
}
