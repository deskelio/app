import { lazy, Suspense, useSyncExternalStore, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useGateway } from '@/hooks/useGateway'
import { useNotifications } from '@/contexts/NotificationsContext'

const NotificationDialog = lazy(() => import('@/components/NotificationDialog'));

const getDialogAvailability = () => {
    return !document.querySelector('dialog[open]');
}

const subscribeToDialogAvailability = (callback: () => void) => {
    const observer = new MutationObserver(callback);

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['open']
    });

    return () => observer.disconnect();
};

export default function NotificationLayout({ children }: { children: ReactNode }) {
    const { pathname } = useLocation();
    const { modal } = useNotifications();
    const connected = useGateway((state) => state.status === 'ready' && !!state.user);
    const inApplication = pathname === '/' || pathname.startsWith('/apps/');
    
    const noDialogOpen = useSyncExternalStore(subscribeToDialogAvailability, getDialogAvailability, () => true);

    return (
        <>
            {children}
            {connected && inApplication && modal && noDialogOpen && (
                <Suspense fallback={null}>
                    <NotificationDialog notification={modal} onClose={() => { }} />
                </Suspense>
            )}
        </>
    );
}
