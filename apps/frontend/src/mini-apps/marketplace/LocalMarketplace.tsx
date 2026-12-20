import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { Button } from '@deskelio/ui'
import { MiniAppIcon } from '@/components/MarketplaceIcon'
import { MiniAppFrame } from '@/components/InstalledMiniApp'
import LoadingState from '@/components/LoadingState'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { localMiniAppPath, readLocalMiniAppDirectory, readLocalMiniAppFolder, readLocalMiniAppPackage, selectLocalMiniAppDirectory, supportsLocalDirectory, type LocalMiniApp } from '@/utils/local-mini-app'

const buttonClass = 'w-auto border border-theme-border/40 bg-theme-hover hover:border-theme-accent';

export function LocalMarketplacePanel() {
    const { t } = useTranslation('marketplace');
    const { localPreview, setLocalPreview } = useMiniApp();
    const [importing, setImporting] = useState(false);
    const [importFailed, setImportFailed] = useState(false);

    const changePreview = async (read: () => Promise<LocalMiniApp | null | undefined>) => {
        setImporting(true);
        setImportFailed(false);
        try {
            const preview = await read();
            if (preview !== undefined) await setLocalPreview(preview);
        } catch {
            setImportFailed(true);
        } finally {
            setImporting(false);
        }
    };

    return (
        <section className='space-y-3 border border-theme-border/30 p-3'>
            <h2 className='font-medium'>{t('marketplace.localTitle')}</h2>
            <p id='marketplace-local-help' className='text-sm text-theme-muted'>{t('marketplace.localHelp')}</p>
            <div className='flex flex-wrap gap-2'>
                {supportsLocalDirectory() ? (
                    <Button className={buttonClass} type='button' disabled={importing} aria-describedby='marketplace-local-help'
                        onClick={() => void changePreview(selectLocalMiniAppDirectory)}>
                        {t('marketplace.localImportFolder')}
                    </Button>
                ) : <label className='inline-flex cursor-pointer border border-theme-border/40 bg-theme-hover px-4 py-2 text-sm focus-within:ring-2 focus-within:ring-theme-accent'>
                    {t('marketplace.localImportFolder')}
                    <input type='file' webkitdirectory='' className='sr-only' disabled={importing}
                        aria-describedby='marketplace-local-help'
                        onChange={(event) => {
                            const files = Array.from(event.currentTarget.files ?? []);
                            event.currentTarget.value = '';
                            if (files.length) void changePreview(() => readLocalMiniAppFolder(files));
                        }} />
                </label>}
                <label className='inline-flex cursor-pointer border border-theme-border/40 bg-theme-hover px-4 py-2 text-sm focus-within:ring-2 focus-within:ring-theme-accent'>
                    {t('marketplace.localImport')}
                    <input type='file' accept='.tgz,application/gzip' className='sr-only' disabled={importing}
                        aria-describedby='marketplace-local-help'
                        onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = '';
                            if (file) void changePreview(() => readLocalMiniAppPackage(file));
                        }} />
                </label>
            </div>
            {importing && <p role='status' className='text-sm text-theme-muted'>{t('marketplace.loading')}</p>}
            {importFailed && <p role='alert' className='text-sm text-red-400'>{t('marketplace.localError')}</p>}
            {localPreview && (
                <div className='flex flex-wrap items-center justify-between gap-3'>
                    <span className='flex items-center gap-2'>
                        <MiniAppIcon url={localPreview.iconUrl} size={24} aria-hidden />
                        {localPreview.name}
                    </span>
                    <div className='flex flex-wrap items-center gap-2'>
                        <Link to={localMiniAppPath} className='border border-theme-border/40 px-4 py-3 text-sm text-theme-highlight'>
                            {t('marketplace.open')}
                        </Link>
                        <Button className={buttonClass} type='button' disabled={importing}
                            onClick={() => void changePreview(async () => null)}>{t('marketplace.localRemove')}</Button>
                    </div>
                </div>
            )}
        </section>
    );
}

export function LocalMarketplaceLaunch() {
    const { developerMode, localPreview, localPreviewLoading } = useMiniApp();
    if (!developerMode) return <Navigate to='/apps/marketplace' replace />;
    if (localPreviewLoading) return <LoadingState />;
    if (!localPreview) return <Navigate to='/apps/marketplace' replace />;
    return <LocalMiniAppPreview app={localPreview} />;
}

function LocalMiniAppPreview({ app }: { app: LocalMiniApp }) {
    const { t } = useTranslation('marketplace', { useSuspense: true });
    const { setLocalPreview } = useMiniApp();
    const [frameVersion, setFrameVersion] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const [refreshFailed, setRefreshFailed] = useState(false);

    const reload = async () => {
        if (!app.directory) return;
        setRefreshing(true);
        setRefreshFailed(false);
        try {
            await setLocalPreview(await readLocalMiniAppDirectory(app.directory));
            setFrameVersion((version) => version + 1);
        } catch {
            setRefreshFailed(true);
        } finally {
            setRefreshing(false);
        }
    };

    return (
        <div className='flex h-full flex-col'>
            <div className='flex shrink-0 flex-wrap items-center gap-3 border-b border-theme-border/30 px-3 py-2'>
                <Link to='/apps/marketplace' className='border border-theme-border/40 px-3 py-1.5 text-sm text-theme-highlight'>
                    {t('marketplace.backToCatalog')}
                </Link>
                {app.directory && <Button className='w-auto border border-theme-border/40 px-3 py-1.5' type='button' loading={refreshing}
                    onClick={() => void reload()}>{t('marketplace.localReload')}</Button>}
                {refreshFailed && <p role='alert' className='text-sm text-red-400'>{t('marketplace.localReloadError')}</p>}
            </div>
            <div className='min-h-0 flex-1'><MiniAppFrame key={frameVersion} app={app} /></div>
        </div>
    );
}
