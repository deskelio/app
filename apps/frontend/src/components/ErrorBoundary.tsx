import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Button from './common/Button';

export const ErrorScreen = () => {
    const { t } = useTranslation();
    return (
        <section role='alert' className='flex h-full min-h-64 flex-col items-center justify-center gap-4 p-6 text-center font-mono text-theme-text'>
            <h1 className='text-lg font-bold'>{t('appError.title')}</h1>
            <p className='max-w-md text-sm text-theme-muted'>{t('appError.description')}</p>
            <Button type='button' onClick={() => window.location.reload()} className='w-auto border border-theme-border/30 focus-visible:outline-2 focus-visible:outline-theme-accent'>{t('connection.reload')}</Button>
            <a href='/' className='text-sm underline focus-visible:outline-2 focus-visible:outline-theme-accent'>{t('common.backHome')}</a>
        </section>
    );
};

// React's native error-boundary API requires a class component.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Interface error:', error, info.componentStack);
    }

    render() {
        // Reload also clears React.lazy's cached rejection after a failed chunk download.
        return this.state.failed ? <ErrorScreen /> : this.props.children;
    }
}
