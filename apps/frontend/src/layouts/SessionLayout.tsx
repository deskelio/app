import { useEffect, useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import i18n, { getGuestLanguage } from '@/i18n'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { api } from '@/utils/axios'
import { Gateway as gateway } from '@/utils/gateway'
import { useGateway } from '@/hooks/useGateway'
import { useMiniApp } from '@/contexts/MiniAppContext'
import MessageDialog from '@/components/MessageDialog'
import AuthPage from '@/pages/AuthPage'

const SessionLayout = () => {
    const { t } = useTranslation();
    const user = useGateway((state) => state.user);
    const status = useGateway((state) => state.status);
    const initialized = useGateway((state) => state.initialized);
    const issue = useGateway((state) => state.issue);
    const closeCode = useGateway((state) => state.closeCode);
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
        if (!connected) return;

        if (i18n.resolvedLanguage !== language) {
            i18n.changeLanguage(language);
        }
    }, [language, connected]);

    useEffect(() => {
        if (!user) {
            clearMiniApp();
        } else if (miniAppState && !apps.some((app) => app.path === miniAppState.path)) {
            clearMiniApp();
            navigate('/', { replace: true });
        }
    }, [user, apps, miniAppState, clearMiniApp, navigate]);

    useEffect(() => {
        const id = api.interceptors.response.use(undefined, (error) => {
            if (
                !['/auth/login', '/auth/register', '/users/@me'].includes(error.requestUrl)
                && (error.status === 401 || error.code === 'USER_DISABLED')
            ) gateway.reconnect();

            return Promise.reject(error);
        });

        return () => api.interceptors.response.eject(id);
    }, []);

    if (!connected && !user && !isAuthRoute) {
        return <AuthPage />
    }

    if (connected && issue) {
        return <MessageDialog
            title={t(issue === 'disabled' ? 'dialogs.disabledTitle' : 'dialogs.sessionExpiredTitle')}
            message={t(issue === 'disabled' ? 'dialogs.disabledMessage' : 'dialogs.sessionExpiredMessage')}
            action={t(issue === 'expired' ? 'dialogs.reconnect' : 'common.close')}
            onClose={() => {
                gateway.dismissIssue();
                clearMiniApp();
                navigate('/auth/login', { replace: true });
            }}
        />
    }

    if (initialized || (isAuthRoute && !user)) {
        return <>
            {!connected && user && (
                <aside role='status' aria-live='polite' className='fixed inset-x-4 top-4 z-[100] mx-auto flex max-w-2xl items-center gap-3 border border-theme-accent/40 bg-theme-panel p-3 font-mono text-xs text-theme-text shadow-lg'>
                    <p className='flex-1'>{t(status === 'fatal' ? 'connection.fatal' : status === 'connecting' ? 'connection.connecting' : 'connection.description', { code: closeCode })}</p>
                    {status === 'fatal' && (
                        <button type='button' onClick={() => window.location.reload()} className='min-h-10 cursor-pointer px-2 underline focus-visible:outline-2 focus-visible:outline-theme-accent'>
                            {t('connection.reload')}
                        </button>
                    )}
                </aside>
            )}
            <Outlet />
        </>
    }
};

export default SessionLayout;