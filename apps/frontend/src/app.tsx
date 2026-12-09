import './i18n'
import ErrorBoundary from './components/ErrorBoundary'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import router from './router'
import './index.css'
import { AuthProvider } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { MiniAppProvider } from './contexts/MiniAppProvider'
import { UnsavedChangesProvider } from './contexts/UnsavedChangesContext'
import { NotificationsProvider } from './contexts/NotificationsContext'

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <ErrorBoundary>
            <AuthProvider>
                <ThemeProvider>
                    <UnsavedChangesProvider>
                        <NotificationsProvider>
                            <MiniAppProvider>
                                <RouterProvider router={router} />
                            </MiniAppProvider>
                        </NotificationsProvider>
                    </UnsavedChangesProvider>
                </ThemeProvider>
            </AuthProvider>
        </ErrorBoundary>
    </StrictMode>
);
