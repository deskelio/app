import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import LoadingState from './components/LoadingState'
import GuestLayout from './layouts/GuestLayout'

import SessionLayout from './layouts/SessionLayout'
import UnsavedChangesGuard from './components/UnsavedChangesGuard'

import { ErrorScreen } from './components/ErrorBoundary'

const AuthLayout = lazy(() => import('./layouts/AuthLayout'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const AccountTokenPage = lazy(() => import('./pages/AccountTokenPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const AppLoader = lazy(() => import('./components/AppLoader'));

const router = createBrowserRouter([
    {
        element: <UnsavedChangesGuard><SessionLayout /></UnsavedChangesGuard>,
        errorElement: <ErrorScreen />,
        children: [
            { path: '/account/forgot', element: <Suspense fallback={<LoadingState />}><AccountTokenPage key='forgot' /></Suspense> },
            { path: '/account/reset', element: <Suspense fallback={<LoadingState />}><AccountTokenPage key='reset' /></Suspense> },
            { path: '/account/verify', element: <Suspense fallback={<LoadingState />}><AccountTokenPage key='verify' /></Suspense> },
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
                        element: <Suspense fallback={<LoadingState />}><AuthPage /></Suspense>
                    },
                    {
                        path: 'register',
                        element: <Suspense fallback={<LoadingState />}><AuthPage /></Suspense>
                    }
                ]
            },
            {
                path: '/',
                element: <Suspense fallback={<LoadingState />}><AuthLayout /></Suspense>,
                children: [
                    {
                        path: '/',
                        element: <Suspense fallback={<LoadingState />}><HomePage /></Suspense>
                    },
                    {
                        path: 'apps/:appId/*',
                        element: <Suspense fallback={<LoadingState />}><AppLoader /></Suspense>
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
