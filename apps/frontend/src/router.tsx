import { createBrowserRouter, Navigate } from 'react-router'

import AuthLayout from './layouts/AuthLayout'
import GuestLayout from './layouts/GuestLayout'

import AuthPage from './pages/AuthPage'
import HomePage from './pages/HomePage'
import SessionLayout from './layouts/SessionLayout'

import AppLoader from './components/AppLoader'
import { appDefinitions } from './utils/mini-apps'
import { ErrorScreen } from './components/ErrorBoundary'

const router = createBrowserRouter([
    {
        element: <SessionLayout />,
        errorElement: <ErrorScreen />,
        children: [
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
                        element: <AuthPage />
                    },
                    {
                        path: 'register',
                        element: <AuthPage />
                    }
                ]
            },
            {
                path: '/',
                element: <AuthLayout />,
                children: [
                    {
                        path: '/',
                        element: <HomePage />
                    },
                    {
                        path: 'apps/:appId/*',
                        element: <AppLoader />
                    },
                    ...appDefinitions.flatMap((app) => {
                        return Object.entries(app.redirects ?? {}).map(([path, target]) => ({
                            path,
                            element: <Navigate to={`${app.path}/${target}`} replace />
                        }))
                    })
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
