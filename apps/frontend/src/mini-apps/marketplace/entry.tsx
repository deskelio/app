import { lazy, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router'
import { Button } from '@deskelio/ui'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { MarketplaceIcon } from '@/components/MarketplaceIcon'
import { loadMarketplace, loadMarketplaceDocument, type MarketplaceApp } from '@/utils/marketplace'

const buttonClass = 'w-auto border border-theme-border/40 bg-theme-hover hover:border-theme-accent';

const LocalMarketplacePanel = import.meta.env.DEV
    ? lazy(() => import('./LocalMarketplace').then(({ LocalMarketplacePanel }) => ({ default: LocalMarketplacePanel })))
    : null;
const LocalMarketplaceLaunch = import.meta.env.DEV
    ? lazy(() => import('./LocalMarketplace').then(({ LocalMarketplaceLaunch }) => ({ default: LocalMarketplaceLaunch })))
    : null;

export default function Marketplace() {
    const { '*': section } = useParams();
    if (section) {
        return section === 'local-preview' && LocalMarketplaceLaunch
            ? <LocalMarketplaceLaunch />
            : <Navigate to='/apps/marketplace' replace />;
    }

    return <MarketplaceCatalog />;
}

function MarketplaceCatalog() {
    const { t } = useTranslation('marketplace');
    const { installedApps: installed, updateInstalledApp, developerMode } = useMiniApp();
    const [catalog, setCatalog] = useState<MarketplaceApp[] | null>(null);
    const [catalogFailed, setCatalogFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const [pending, setPending] = useState<string | null>(null);
    const [changeFailed, setChangeFailed] = useState(false);

    useEffect(() => {
        let active = true;
        loadMarketplace().then(
            (apps) => { if (active) setCatalog(apps); },
            () => { if (active) setCatalogFailed(true); }
        );
        return () => { active = false; };
    }, [retry]);

    const changeInstallation = async (app: MarketplaceApp, remove: boolean) => {
        setPending(app.id);
        setChangeFailed(false);
        try {
            if (!remove) await loadMarketplaceDocument(app);
            await updateInstalledApp(app, remove);
        } catch {
            setChangeFailed(true);
        } finally {
            setPending(null);
        }
    };

    const available = catalog?.filter((app) => !installed.some(({ id }) => id === app.id)) ?? [];

    return (
        <section aria-label={t('marketplace.title')} className='mx-auto flex h-full w-full max-w-3xl flex-col gap-6 overflow-y-auto p-4 text-theme-text sm:p-8'>
            {LocalMarketplacePanel && developerMode && <LocalMarketplacePanel />}
            {installed.length > 0 && (
                <section className='space-y-3'>
                    <h2 className='text-sm text-theme-muted'>{t('marketplace.installed')}</h2>
                    <ul className='space-y-2'>
                        {installed.map((app) => (
                            <li key={app.id} className='flex flex-wrap items-center justify-between gap-3 border border-theme-border/30 p-3'>
                                <span className='flex items-center gap-2 font-medium'>
                                    <MarketplaceIcon app={app} size={24} aria-hidden />
                                    {app.name}
                                </span>
                                <div className='flex flex-wrap items-center gap-2'>
                                    <Link to={'/apps/' + app.id} className='border border-theme-border/40 px-4 py-3 text-sm text-theme-highlight'>
                                        {t('marketplace.open')}
                                    </Link>
                                    <Button className={buttonClass} type='button' disabled={pending !== null}
                                        onClick={() => void changeInstallation(app, true)}>{t('marketplace.remove')}</Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {changeFailed && <p role='alert' className='text-red-400'>{t('marketplace.installError')}</p>}
            {catalogFailed ? (
                <div className='space-y-2'>
                    <p role='alert'>{t('marketplace.catalogError')}</p>
                    <Button className={buttonClass} type='button' onClick={() => {
                        setCatalogFailed(false);
                        setRetry((value) => value + 1);
                    }}>{t('marketplace.retry')}</Button>
                </div>
            ) : !catalog ? <p role='status'>{t('marketplace.loading')}</p>
                : available.length === 0 ? <p className='text-sm text-theme-muted'>{t('marketplace.empty')}</p>
                    : (
                        <ul className='space-y-2'>
                            {available.map((app) => (
                                <li key={app.id} className='flex flex-wrap items-center justify-between gap-3 border border-theme-border/30 p-3'>
                                    <div className='min-w-0'>
                                        <h2 className='flex items-center gap-2 font-medium'>
                                            <MarketplaceIcon app={app} size={24} aria-hidden />
                                            {app.name}
                                        </h2>
                                        {app.description && <p className='break-words text-sm text-theme-muted'>{app.description}</p>}
                                    </div>
                                    <Button className={buttonClass} type='button' loading={pending === app.id}
                                        disabled={pending !== null} onClick={() => void changeInstallation(app, false)}>
                                        {t('marketplace.install')}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
        </section>
    );
}
