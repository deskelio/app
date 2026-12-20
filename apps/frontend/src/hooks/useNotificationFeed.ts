import { useEffect, useRef, useState } from 'react'
import type { NotificationPage } from '@deskelio/shared'
import { NotificationAPI } from '@/api/NotificationAPI'
import { useNotifications } from '@/contexts/NotificationsContext'
import { useGateway } from '@/hooks/useGateway'
import { getApiErrorCode } from '@/utils/api-error'

export function useNotificationFeed(unread = false, admin = false, enabled = true) {
    const userId = useGateway((state) => state.user?.id);
    const { revision } = useNotifications();

    const [query, setQuery] = useState({ pages: 1, attempt: 0 });
    const identity = `${userId}:${unread}:${admin}:${revision}:${query.attempt}`;
    const key = `${identity}:${query.pages}`;

    const cache = useRef<{
        identity: string;
        pages: NotificationPage[];
    }>({ identity: '', pages: [] });

    const [result, setResult] = useState<{
        userId: string;
        unread: boolean;
        key: string;
        value: NotificationPage;
        pages: number;
        error: string | null;
    } | null>(null);

    useEffect(() => {
        if (!userId || !enabled) return;

        const controller = new AbortController();

        const load = async () => {
            const pages = cache.current.identity === identity ? [...cache.current.pages] : [];
            for (let page = pages.length + 1; page <= query.pages; page++) {
                if (pages.length && page > pages[pages.length - 1].meta.totalPages) break;

                const next = admin ? await NotificationAPI.adminList(page, controller.signal) : await NotificationAPI.list(page, unread, controller.signal);
                if (controller.signal.aborted) return;

                pages.push(next);
            }

            if (controller.signal.aborted) return;

            const last = pages[pages.length - 1];
            cache.current = { identity, pages };

            setResult({
                userId,
                unread,
                key,
                pages: pages.length,
                error: null,
                value: {
                    data: [...new Map(pages.flatMap((page) => page.data).map((item) => [item.id, item])).values()],
                    meta: last.meta
                }
            });
        };

        load().catch((failure) => {
            if (controller.signal.aborted) return;

            setResult((previous) => ({
                userId,
                unread,
                key,
                pages: previous?.userId === userId && previous.unread === unread ? previous.pages : 0,
                value: previous?.userId === userId && previous.unread === unread ? previous.value : { data: [], meta: { page: 1, total: 0, totalPages: 1 } },
                error: getApiErrorCode(failure)
            }));
        });

        return () => controller.abort();
    }, [userId, unread, admin, enabled, identity, key, query.pages]);

    const current = result?.userId === userId && result?.unread === unread ? result : null;
    const refreshing = enabled && current?.key !== key;

    return {
        items: current?.value.data ?? [],
        total: current?.value.meta.total ?? 0,
        loading: enabled && !current,
        refreshing,
        error: current?.error ?? null,
        hasMore: !!current && current.pages < current.value.meta.totalPages,
        loadMore: () => {
            if (refreshing || !current || current.pages >= current.value.meta.totalPages) return;
            setQuery((previous) => ({
                pages: current.pages + 1,
                attempt: previous.attempt + (previous.pages === current.pages + 1 ? 1 : 0)
            }));
        },
        retry: () => {
            return setQuery((previous) => ({ ...previous, attempt: previous.attempt + 1 }))
        }
    };
}
