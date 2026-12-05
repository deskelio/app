import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TodoPage } from '../api/TodoAPI'

const fixture = vi.hoisted(() => {
    const initial = () => ({ user: { id: 'owner' }, latency: 0 });
    let snapshot = initial();
    const listeners = new Set<() => void>();
    const dispatchListeners = new Set<(packet: { t: string }) => void>();
    return {
        gateway: {
            onDispatch: (listener: (packet: { t: string }) => void) => { dispatchListeners.add(listener); return () => { dispatchListeners.delete(listener); }; },
            subscribeTopic: () => () => {},
            getSnapshot: () => snapshot,
            subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; }
        },
        update: (patch: Partial<ReturnType<typeof initial>>) => { snapshot = { ...snapshot, ...patch }; listeners.forEach((listener) => listener()); },
        invalidate: () => dispatchListeners.forEach((listener) => listener({ t: 'TODO_LIST_INVALIDATED' })),
        reset: () => { snapshot = initial(); listeners.clear(); dispatchListeners.clear(); },
        getList: vi.fn(), removeScope: vi.fn(), remove: vi.fn()
    };
});
vi.mock('@/utils/gateway', () => ({ Gateway: fixture.gateway }));
vi.mock('../api/TodoAPI', () => ({ TodoAPI: {
    getList: fixture.getList, removeScope: fixture.removeScope, delete: fixture.remove
} }));

import { useGateway } from '@/hooks/useGateway'
import { useTodos } from '../hooks/useTodos'

const pageData = (page: number, title = `Page ${page}`, total = 100): TodoPage => ({
    data: total ? [{ id: `todo-${page}`, title, isCompleted: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }] : [],
    meta: { page, limit: 50, total, totalPages: Math.max(1, Math.ceil(total / 50)) }
});

beforeEach(() => {
    fixture.reset();
    vi.resetAllMocks();
    fixture.getList.mockImplementation((_signal: AbortSignal, page: number) => Promise.resolve(pageData(page)));
    fixture.removeScope.mockResolvedValue({ data: { deleted: 100 } });
});

describe('targeted gateway subscriptions and paged todos', () => {
    it('does not rerender user subscribers for latency changes', () => {
        let renders = 0;
        renderHook(() => { renders++; return useGateway((state) => state.user); });
        const initial = renders;
        act(() => fixture.update({ latency: 20 }));
        expect(renders).toBe(initial);
        act(() => fixture.update({ user: { id: 'another-user' } }));
        expect(renders).toBeGreaterThan(initial);
    });

    it('loads the selected page and refreshes it after a WSS invalidation', async () => {
        const { result } = renderHook(useTodos);
        await waitFor(() => expect(result.current.todos[0]?.title).toBe('Page 1'));
        act(() => result.current.setPage(2));
        await waitFor(() => expect(result.current.todos[0]?.title).toBe('Page 2'));
        act(() => fixture.invalidate());
        await waitFor(() => expect(fixture.getList).toHaveBeenCalledTimes(3));
        expect(fixture.getList).toHaveBeenLastCalledWith(expect.any(AbortSignal), 2);
    });

    it('ignores a stale response after its request has been superseded', async () => {
        let resolveOld!: (page: TodoPage) => void;
        let resolveNew!: (page: TodoPage) => void;
        fixture.getList.mockReturnValueOnce(new Promise<TodoPage>((resolve) => { resolveOld = resolve; }))
            .mockReturnValueOnce(new Promise<TodoPage>((resolve) => { resolveNew = resolve; }));
        const { result } = renderHook(useTodos);
        act(() => fixture.invalidate());
        expect(fixture.getList.mock.calls[0][0].aborted).toBe(true);
        await act(async () => { resolveNew(pageData(1, 'Latest')); });
        await act(async () => { resolveOld(pageData(1, 'Stale')); });
        expect(result.current.todos[0]?.title).toBe('Latest');
    });

    it('returns to a valid page when the last page disappears', async () => {
        const { result } = renderHook(useTodos);
        await waitFor(() => expect(result.current.loading).toBe(false));
        act(() => result.current.setPage(2));
        await waitFor(() => expect(result.current.todos[0]?.title).toBe('Page 2'));
        fixture.getList.mockImplementation((_signal: AbortSignal, page: number) => Promise.resolve(pageData(page, 'Remaining task', 1)));
        act(() => fixture.invalidate());
        await waitFor(() => expect(result.current.page).toBe(1));
        await waitFor(() => expect(result.current.todos[0]?.title).toBe('Remaining task'));
    });

    it('deletes the server scope instead of iterating over visible tasks', async () => {
        const { result } = renderHook(useTodos);
        await waitFor(() => expect(result.current.loading).toBe(false));
        await act(async () => { await result.current.removeScope({ scope: 'all' }); });
        expect(fixture.removeScope).toHaveBeenCalledExactlyOnceWith({ scope: 'all' });
        expect(fixture.remove).not.toHaveBeenCalled();
    });
});
