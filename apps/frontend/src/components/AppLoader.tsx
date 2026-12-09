import { Suspense } from 'react'
import ErrorBoundary from '@/components/ErrorBoundary'
import { Navigate, useParams } from 'react-router'
import { getAppDefinition, canAccessApp } from '@/utils/mini-apps'
import { useAuth } from '@/contexts/AuthContext'
import LoadingState from './LoadingState'

const AppLoader = () => {
    const { appId } = useParams();
    const { user } = useAuth();
    const app = getAppDefinition(appId);

    if (!app || !canAccessApp(app, user)) {
        return <Navigate to='/' replace />;
    }

    const App = app.Component;

    return (
        <ErrorBoundary key={appId}>
            <Suspense fallback={<LoadingState />}>
                <App />
            </Suspense>
        </ErrorBoundary>
    );
};

export default AppLoader;
