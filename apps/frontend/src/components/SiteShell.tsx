import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import type { UserNotification } from '@deskelio/shared'
import { useGateway } from '@/hooks/useGateway'
import { useNotifications } from '@/contexts/NotificationsContext'
const NotificationDialog = lazy(() => import('./NotificationDialog'));

function PendingNotification({ notification }: { notification: UserNotification }) {
    const [ready, setReady] = useState(() => !document.querySelector('dialog[open]'));
    useEffect(() => {
        if (ready) return;
        const check = () => {
            if (!document.querySelector('dialog[open]')) {
                setReady(true);
            }
        };
        const observer = new MutationObserver(check);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
        check();
        return () => observer.disconnect();
    }, [ready]);
    return ready ? <Suspense fallback={null}><NotificationDialog notification={notification} onClose={() => {}} /></Suspense> : null;
}

export default function SiteShell({ children }: { children: ReactNode }) {
    const { pathname } = useLocation();
    const { modal } = useNotifications();
    const ready = useGateway((state) => state.status === 'ready' && !!state.user);
    const inApplication = pathname === '/' || pathname.startsWith('/apps/');
    return <>{children}{ready && inApplication && modal && <PendingNotification key={modal.id} notification={modal} />}</>;
}
