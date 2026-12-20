import { lazy, Suspense } from 'react'
import ErrorBoundary from '@/components/ErrorBoundary'
import { Navigate, useParams } from 'react-router'
import { getAppDefinition, canAccessApp } from '@/utils/mini-apps'
import { useAuth } from '@/contexts/AuthContext'
import { useMiniApp } from '@/contexts/MiniAppContext'
import LoadingState from './LoadingState'

const InstalledMiniApp = lazy(() => import('./InstalledMiniApp'));

const AppLoader = () => {
    const { appId } = useParams();
    const { user } = useAuth();
    const { installedApps } = useMiniApp();
    const app = getAppDefinition(appId);
    const installedApp = app ? undefined : installedApps.find(({ id }) => id === appId);
    if ((!app && !installedApp) || !canAccessApp(app ?? {}, user)) {
        return <Navigate to='/' replace />;
    }

    const App = app?.Component;

    return (
        <ErrorBoundary key={appId}>
            <Suspense fallback={<LoadingState />}>
                {App && <App />}
                {installedApp && <InstalledMiniApp key={installedApp.revision} app={installedApp} />}
            </Suspense>
        </ErrorBoundary>
    );
};

export default AppLoader;
