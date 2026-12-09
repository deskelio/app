import { useEffect, useRef, useState } from 'react'
import { TodoAPI, type TodoPage, type TodoScope } from '../api/TodoAPI'
import { useGateway } from '@/hooks/useGateway'
import { Gateway } from '@/utils/gateway'
import { getApiErrorCode } from '@/utils/api-error'
import type { GatewayTodo as Todo } from '@deskelio/shared'

const emptyPage = (): TodoPage => ({ data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 1 } });
type Result = { userId: string; key: string; value: TodoPage; loadedPages: number; error: string | null };

export const useTodos = () => {
    const userId = useGateway(state => state.user?.id);
    const [revision, setRevision] = useState(0);
    const [query, setQuery] = useState({ pages: 1, attempt: 0 });
    const [result, setResult] = useState<Result | null>(null);
    const [mutationError, setMutationError] = useState<string | null>(null);
    const cache = useRef<{ identity: string; pages: TodoPage[] }>({ identity: '', pages: [] });
    const request = useRef<AbortController | null>(null);
    const mounted = useRef(true);
    const busy = useRef(new Set<string>());
    const [pendingIds, setPendingIds] = useState(new Set<string>());
    const creating = useRef(false);
    const [isCreating, setIsCreating] = useState(false);
    const identity = `${userId}:${revision}:${query.attempt}`;
    const key = `${identity}:${query.pages}`;

    useEffect(() => {
        const unsubscribe = Gateway.onDispatch(packet => {
            if (packet.t === 'TODO_LIST_INVALIDATED' || packet.t === 'READY') setRevision(value => value + 1);
        });
        const unsubscribeTopic = Gateway.subscribeTopic('todo-changes');
        return () => { unsubscribe(); unsubscribeTopic(); };
    }, []);

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        if (!userId) return;
        const controller = new AbortController();
        request.current = controller;
        const load = async () => {
            // Appending fetches only the next page. Invalidation refreshes the loaded window.
            const pages = cache.current.identity === identity ? cache.current.pages.slice(0, query.pages) : [];
            for (let page = pages.length + 1; page <= query.pages; page++) {
                if (pages.length && page > pages[pages.length - 1].meta.totalPages) break;
                const next = await TodoAPI.getList(controller.signal, page);
                if (controller.signal.aborted) return;
                pages.push(next);
            }
            if (controller.signal.aborted) return;
            const last = pages[pages.length - 1] ?? emptyPage();
            // Deduplicate if another client inserts/removes an item between offset pages.
            const todos = new Map(pages.flatMap(page => page.data).map(todo => [todo.id, todo]));
            cache.current = { identity, pages };
            setResult({ userId, key, value: { data: [...todos.values()], meta: last.meta }, loadedPages: pages.length, error: null });
        };
        void load().catch(failure => {
            if (controller.signal.aborted) return;
            setResult(previous => ({
                userId, key, value: previous?.userId === userId ? previous.value : emptyPage(),
                loadedPages: previous?.userId === userId ? previous.loadedPages : 0,
                error: getApiErrorCode(failure)
            }));
        });
        return () => controller.abort();
    }, [userId, identity, key, query.pages]);

    const current = result?.userId === userId ? result : null;
    const refreshing = current?.key !== key;
    const loadedPages = current?.loadedPages ?? 0;
    const totalPages = current?.value.meta.totalPages ?? 1;
    const loading = !current;
    const refresh = () => setQuery(previous => ({ ...previous, attempt: previous.attempt + 1 }));
    const dismissError = () => {
        setMutationError(null);
        setResult(previous => previous && { ...previous, error: null });
    };

    const mutate = async (id: string, operation: () => Promise<Todo | null | void>) => {
        if (creating.current || busy.current.has(id) || busy.current.has('*') || id === '*' && busy.current.size > 0) return false;
        busy.current.add(id);
        setPendingIds(new Set(busy.current));
        dismissError();
        try {
            const acknowledgement = await operation();
            if (mounted.current) {
                request.current?.abort();
                if (acknowledgement !== undefined) {
                    setResult(previous => previous && previous.userId === userId ? {
                        ...previous,
                        value: {
                            ...previous.value,
                            data: acknowledgement === null
                                ? previous.value.data.filter(todo => todo.id !== id)
                                : previous.value.data.map(todo => todo.id === id ? acknowledgement : todo)
                        }
                    } : previous);
                }
                refresh();
            }
            return true;
        } catch (failure) {
            if (mounted.current) setMutationError(getApiErrorCode(failure));
            return false;
        } finally {
            busy.current.delete(id);
            if (mounted.current) setPendingIds(new Set(busy.current));
        }
    };

    const insert = async (operation: () => Promise<unknown>) => {
        if (creating.current || busy.current.size) return false;
        creating.current = true;
        setIsCreating(true);
        dismissError();
        try {
            await operation();
            if (mounted.current) { request.current?.abort(); refresh(); }
            return true;
        } catch (failure) {
            if (mounted.current) setMutationError(getApiErrorCode(failure));
            return false;
        } finally {
            creating.current = false;
            if (mounted.current) setIsCreating(false);
        }
    };

    const reorder = (id: string, targetId: string, placement: 'before' | 'after') => mutate('*', async () => {
        const previous = current;
        setResult(value => {
            if (!value || value.userId !== userId) return value;
            const moving = value.value.data.find(todo => todo.id === id);
            const data = value.value.data.filter(todo => todo.id !== id);
            const target = data.findIndex(todo => todo.id === targetId);
            if (!moving || target < 0) return value;
            data.splice(target + (placement === 'after' ? 1 : 0), 0, moving);
            return { ...value, value: { ...value.value, data } };
        });
        try { await TodoAPI.reorder(id, targetId, placement); }
        catch (failure) {
            if (mounted.current) { setResult(previous); refresh(); }
            throw failure;
        }
    });

    const loadMore = () => {
        if (loading || refreshing || current?.error || creating.current || busy.current.size || loadedPages >= totalPages) return;
        setQuery(previous => ({ pages: loadedPages + 1, attempt: previous.attempt + (previous.pages === loadedPages + 1 ? 1 : 0) }));
    };

    return {
        todos: current?.value.data ?? [], total: current?.value.meta.total ?? 0,
        loading, refreshing, loadingMore: refreshing && !!current && query.pages > loadedPages,
        hasMore: !loading && loadedPages < totalPages,
        error: mutationError ?? current?.error ?? null, pendingIds, isCreating,
        dismissError, loadMore, reorder,
        retry: () => { dismissError(); refresh(); },
        // Loaded-window controls, retained for consumers outside the scrolling workspace.
        page: loadedPages || 1, totalPages,
        setPage: (pages: number) => setQuery(previous => ({ ...previous, pages: Math.max(1, Math.min(pages, totalPages)) })),
        create: (title: string, createdAt?: string) => insert(() => TodoAPI.create({ title, createdAt })),
        duplicateDate: (payload: Parameters<typeof TodoAPI.duplicateDate>[0]) => insert(() => TodoAPI.duplicateDate(payload)),
        update: (id: string, payload: Pick<Partial<Todo>, 'title' | 'isCompleted' | 'createdAt'>) => mutate(id, async () => (await TodoAPI.update(id, payload)).data),
        remove: (id: string) => mutate(id, async () => { await TodoAPI.delete(id); return null; }),
        removeScope: (scope: TodoScope) => mutate('*', async () => { await TodoAPI.removeScope(scope); })
    };
};
