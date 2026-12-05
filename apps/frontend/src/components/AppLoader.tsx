import { Suspense } from 'react'
import ErrorBoundary from '@/components/ErrorBoundary'
import { Navigate, useParams } from 'react-router'
import { getAppDefinition, canAccessApp } from '@/utils/mini-apps'
import { useAuth } from '@/contexts/AuthContext'
import { useTranslation } from 'react-i18next'
import ProgressBar from '@/components/common/ProgresBar'

const AppLoading = () => {
    const { t } = useTranslation();

    return (
        <div className='flex h-full items-center justify-center p-6' aria-busy='true'>
            <div className='w-full max-w-sm' role='status' aria-live='polite'>
                <ProgressBar infinite label={t('common.loading')} />
            </div>
        </div>
    );
};

const AppLoader = () => {
    const { appId } = useParams();
    const { user } = useAuth();
    const app = getAppDefinition(appId);

    if (!app || !canAccessApp(app, user)) return <Navigate to='/' replace />;

    const App = app.Component;

    return (
        <ErrorBoundary key={appId}>
            <Suspense fallback={<AppLoading />}>
                <App />
            </Suspense>
        </ErrorBoundary>
    );
};

export default AppLoader;
