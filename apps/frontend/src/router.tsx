import { createBrowserRouter, Navigate, redirect } from 'react-router'
import { isMiniAppId } from '@deskelio/shared'
import LoadingState from './components/LoadingState'
import GuestLayout from './layouts/GuestLayout'
import SessionLayout from './layouts/SessionLayout'
import UnsavedChangesGuard from './components/UnsavedChangesGuard'
import { ErrorScreen } from './components/ErrorBoundary'

const loadAuthPage = async () => ({ Component: (await import('./pages/AuthPage')).default });
const loadAccountPage = (key: string) => async () => {
    const { default: AccountTokenPage } = await import('./pages/AccountTokenPage');
    return { Component: () => <AccountTokenPage key={key} /> };
};

const router = createBrowserRouter([
    {
        element: <UnsavedChangesGuard><SessionLayout /></UnsavedChangesGuard>,
        errorElement: <ErrorScreen />,
        HydrateFallback: LoadingState,
        children: [
            { path: '/account/forgot', lazy: loadAccountPage('forgot') },
            { path: '/account/reset', lazy: loadAccountPage('reset') },
            { path: '/account/verify', lazy: loadAccountPage('verify') },
            {
                path: '/auth',
                element: <GuestLayout />,
                children: [
                    {
                        index: true,
                        element: <Navigate to='/auth/login' replace />
                    },
                    {
                        path: 'login',
                        lazy: loadAuthPage
                    },
                    {
                        path: 'register',
                        lazy: loadAuthPage
                    }
                ]
            },
            {
                path: '/',
                lazy: async () => ({ Component: (await import('./layouts/AuthLayout')).default }),
                children: [
                    {
                        path: '/',
                        lazy: async () => ({ Component: (await import('./pages/HomePage')).default })
                    },
                    {
                        path: 'apps/:appId/*',
                        lazy: async () => ({ Component: (await import('./components/AppLoader')).default })
                    },
                    {
                        path: 'marketplace/:appId?',
                        loader: ({ params }) => redirect(isMiniAppId(params.appId) ? '/apps/' + params.appId : '/apps/marketplace')
                    }
                ]
            },
            {
                path: '*',
                element: <Navigate to='/' replace />
            }
        ]
    }
]);

export default router;
