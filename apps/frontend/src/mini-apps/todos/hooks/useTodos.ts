import { useEffect, useRef, useState } from 'react'
import { TodoAPI, type TodoPage, type TodoScope } from '../api/TodoAPI'
import { useGateway } from '@/hooks/useGateway'
import { Gateway } from '@/utils/gateway'
import { getApiErrorCode } from '@/utils/api-error'
import type { GatewayTodo as Todo } from '@deskelio/shared'

const emptyPage = (page: number): TodoPage => ({
    data: [], meta: { page, limit: 50, total: 0, totalPages: 1 }
});

export const useTodos = () => {
    const userId = useGateway((state) => state.user?.id);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const unsubscribe = Gateway.onDispatch((packet) => {
            if (packet.t === 'TODO_LIST_INVALIDATED' || packet.t === 'READY') {
                setRevision((value) => value + 1);
            }
        });
        const unsubscribeTopic = Gateway.subscribeTopic('todo-changes');
        return () => { unsubscribe(); unsubscribeTopic(); };
    }, []);
    const [query, setQuery] = useState({ page: 1, attempt: 0 });
    const { page, attempt } = query;
    const key = `${userId}:${page}:${revision}:${attempt}`;
    const [result, setResult] = useState<{
        userId: string;
        key: string;
        value: TodoPage;
        error: string | null;
    } | null>(null);
    const [mutationError, setMutationError] = useState<string | null>(null);
    const mounted = useRef(true);
    const request = useRef<AbortController | null>(null);
    const busy = useRef(new Set<string>());
    const [pendingIds, setPendingIds] = useState(new Set<string>());
    const creating = useRef(false);
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        if (!userId) return;
        const controller = new AbortController();
        request.current = controller;
        TodoAPI.getList(controller.signal, page).then((value) => {
            if (controller.signal.aborted) return;
            if (page > value.meta.totalPages) {
                setQuery((current) => ({ ...current, page: Math.max(1, value.meta.totalPages) }));
                return;
            }
            setResult({ userId, key, value, error: null });
        }).catch((failure) => {
            if (controller.signal.aborted) return;
            setResult((previous) => ({
                userId,
                key,
                value: previous?.userId === userId ? {
                    data: previous.value.meta.page === page ? previous.value.data : [],
                    meta: { ...previous.value.meta, page }
                } : emptyPage(page),
                error: getApiErrorCode(failure)
            }));
        });
        return () => controller.abort();
    }, [userId, page, revision, attempt]);

    const current = result && result.userId === userId && result.value.meta.page === page ? result : null;
    const lastPage = result && result.userId === userId ? result.value.meta : emptyPage(page).meta;
    const refresh = () => setQuery((current) => ({ ...current, attempt: current.attempt + 1 }));
    const dismissError = () => {
        setMutationError(null);
        setResult((current) => current && { ...current, error: null });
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
                    setResult((current) => current && current.userId === userId ? {
                        ...current,
                        value: {
                            ...current.value,
                            data: acknowledgement === null
                                ? current.value.data.filter((todo) => todo.id !== id)
                                : current.value.data.map((todo) => todo.id === id ? acknowledgement : todo)
                        }
                    } : current);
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
            if (mounted.current) {
                request.current?.abort();
                setQuery((current) => ({ page: 1, attempt: current.attempt + 1 }));
            }
            return true;
        } catch (failure) {
            if (mounted.current) setMutationError(getApiErrorCode(failure));
            return false;
        } finally {
            creating.current = false;
            if (mounted.current) setIsCreating(false);
        }
    };

    return {
        todos: current?.value.data ?? [],
        page,
        total: lastPage.total,
        totalPages: lastPage.totalPages,
        loading: !current,
        refreshing: current?.key !== key,
        error: mutationError ?? current?.error ?? null,
        pendingIds,
        isCreating,
        dismissError,
        retry: () => { dismissError(); refresh(); },
        setPage: (next: number) => {
            dismissError();
            setQuery((current) => ({ ...current, page: Math.max(1, Math.min(next, lastPage.totalPages)) }));
        },
        create: (title: string, createdAt?: string) => insert(() => TodoAPI.create({ title, createdAt })),
        duplicateDate: (payload: Parameters<typeof TodoAPI.duplicateDate>[0]) => insert(() => TodoAPI.duplicateDate(payload)),
        update: (id: string, payload: Pick<Partial<Todo>, 'title' | 'isCompleted' | 'createdAt'>) => mutate(id, async () => (await TodoAPI.update(id, payload)).data),
        remove: (id: string) => mutate(id, async () => { await TodoAPI.delete(id); return null; }),
        removeScope: (scope: TodoScope) => mutate('*', async () => { await TodoAPI.removeScope(scope); })
    };
};
