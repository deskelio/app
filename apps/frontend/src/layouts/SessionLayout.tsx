import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import i18n, { getGuestLanguage } from '@/i18n'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { api } from '@/utils/axios'
import { Gateway as gateway } from '@/utils/gateway'
import { useGateway } from '@/hooks/useGateway'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { hasFlag, UserFlags } from '@deskelio/shared'
import NotificationLayout from '@/layouts/NotificationLayout'
import LoadingState from '@/components/LoadingState'

const MessageDialog = lazy(() => import('@/components/MessageDialog'));
const AuthPage = lazy(() => import('@/pages/AuthPage'));
const MaintenancePage = lazy(() => import('@/pages/MaintenancePage'));

const SessionLayout = () => {
    const { t } = useTranslation();

    const user = useGateway((state) => state.user);
    const status = useGateway((state) => state.status);
    const issue = useGateway((state) => state.issue);
    const site = useGateway((state) => state.maintenanceState);

    const { apps, miniAppState, clearMiniApp } = useMiniApp();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const isAuthRoute = pathname === '/auth' || pathname.startsWith('/auth/');

    const language = user?.preferences.language ?? getGuestLanguage();
    const connected = status === 'ready';

    useEffect(() => {
        gateway.start();
        return () => gateway.stop();
    }, []);

    useLayoutEffect(() => {
        if (connected && i18n.resolvedLanguage !== language) {
            i18n.changeLanguage(language);
        }
    }, [language, connected]);

    useEffect(() => {
        if (!connected || !user) {
            clearMiniApp();
        } else if (miniAppState && !apps.some((app) => app.path === miniAppState.path)) {
            clearMiniApp();
            navigate('/', { replace: true });
        }
    }, [connected, user, apps, miniAppState, clearMiniApp, navigate]);

    useEffect(() => {
        const id = api.interceptors.response.use(undefined, (error) => {
            if (error.code === 'MAINTENANCE' && error.data) {
                gateway.applyMaintenance(error.data);
            }

            if (
                !['/auth/login', '/auth/register', '/users/@me'].includes(error.requestUrl)
                && (error.status === 401 || error.code === 'USER_DISABLED')
            ) {
                gateway.reconnect();
            }

            return Promise.reject(error);
        });

        return () => api.interceptors.response.eject(id);
    }, []);

    if (pathname.startsWith('/account/')) {
        return (
            <NotificationLayout>
                <Outlet />
            </NotificationLayout>
        );
    }

    const isAdmin = !!user && !hasFlag(user.flags, UserFlags.DISABLED) && hasFlag(user.flags, UserFlags.ADMIN);
    if (site.maintenance.enabled && !isAdmin && !isAuthRoute) {
        return (
            <NotificationLayout>
                <Suspense fallback={<LoadingState />}>
                    <MaintenancePage />
                </Suspense>
            </NotificationLayout>
        );
    }

    if (!connected) {
        return (
            <NotificationLayout>
                {!isAuthRoute && (
                    <Navigate to='/auth/login' replace />
                )}
                <Suspense fallback={<LoadingState />}>
                    <AuthPage />
                </Suspense>
            </NotificationLayout>
        );
    }

    if (connected && issue) {
        return (
            <Suspense fallback={<LoadingState />}>
                <MessageDialog
                    title={t(issue === 'disabled' ? 'dialogs.disabledTitle' : 'dialogs.sessionExpiredTitle')}
                    message={t(issue === 'disabled' ? 'dialogs.disabledMessage' : 'dialogs.sessionExpiredMessage')}
                    action={t(issue === 'expired' ? 'dialogs.reconnect' : 'common.close')}
                    onClose={() => {
                        gateway.dismissIssue();
                        clearMiniApp();
                        navigate('/auth/login', { replace: true });
                    }}
                />
            </Suspense>
        );
    }

    return (
        <NotificationLayout>
            <Outlet />
        </NotificationLayout>
    );
};

export default SessionLayout;