import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { hasFlag, UserFlags, type NotificationSummary } from '@deskelio/shared'
import { NotificationAPI } from '@/api/NotificationAPI'
import { Gateway } from '@/utils/gateway'
import { useGateway } from '@/hooks/useGateway'

interface NotificationsContextValue extends NotificationSummary {
    revision: number;
    refresh: () => void;
    markRead: (id?: string) => Promise<void>;
}
const empty: NotificationSummary = { unreadCount: 0, modal: null };
const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
    const user = useGateway((state) => state.user);
    const status = useGateway((state) => state.status);
    const maintenance = useGateway((state) => state.maintenanceState.maintenance.enabled);
    const userId = user?.id;
    const enabled = !!userId && status === 'ready' && (!maintenance || hasFlag(user!.flags, UserFlags.ADMIN));
    const [revision, setRevision] = useState(0);
    const activation = useMemo(() => Symbol('notifications-session'), [enabled, userId]);
    const [result, setResult] = useState<{ userId: string; activation: symbol; value: NotificationSummary } | null>(null);
    const request = useRef<AbortController | null>(null);
    const refresh = useCallback(() => setRevision((value) => value + 1), []);

    useEffect(() => {
        if (!enabled) return;
        const unsubscribe = Gateway.onDispatch((packet) => {
            if (packet.t === 'NOTIFICATIONS_INVALIDATED' || packet.t === 'READY') {
                refresh();
            }
        });
        const unsubscribeTopic = Gateway.subscribeTopic('notifications');
        const timer = window.setInterval(refresh, 60000);
        window.addEventListener('focus', refresh);
        return () => { unsubscribe(); unsubscribeTopic(); clearInterval(timer); window.removeEventListener('focus', refresh); };
    }, [enabled, refresh]);
    useEffect(() => {
        if (!enabled || !userId) return;
        const controller = new AbortController();
        request.current = controller;
        NotificationAPI.summary(controller.signal).then((response) => {
            if (!controller.signal.aborted) {
                setResult({ userId, activation, value: response.data });
            }
        }).catch(() => {   });
        return () => controller.abort();
    }, [enabled, userId, revision, activation]);

    const markRead = useCallback(async (id?: string) => {
        if (!enabled || !userId) return;
        const response = id ? await NotificationAPI.read(id) : await NotificationAPI.readAll();
        if (Gateway.getSnapshot().user?.id !== userId) return;
        request.current?.abort();
        setResult({ userId, activation, value: response.data });
        refresh();
    }, [enabled, userId, refresh, activation]);
    const summary = enabled && result?.userId === userId && result.activation === activation ? result.value : empty;
    const value = useMemo(() => ({ ...summary, revision, refresh, markRead }), [summary, revision, refresh, markRead]);
    return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
    const context = useContext(NotificationsContext);
    if (!context) {
        throw new Error('NotificationsProvider is missing');
    }
    return context;
}
