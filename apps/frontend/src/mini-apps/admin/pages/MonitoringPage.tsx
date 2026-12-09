import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuCpu, LuHardDrive, LuMemoryStick } from 'react-icons/lu'
import type { MonitoringMetrics } from '@deskelio/shared'
import { AdminAPI } from '../api/AdminAPI'
import { getApiErrorCode } from '@/utils/api-error'
import { translateError } from '@/i18n'
import ProgressBar from '@/components/common/ProgresBar'

const bytes = (value: number) => {
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
    const index = Math.min(units.length - 1, Math.floor(Math.log(Math.max(1, value)) / Math.log(1024)));
    return `${(value / 1024 ** index).toFixed(1)} ${units[index]}`;
};
const duration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    return `${Math.floor(hours / 24)}d ${hours % 24}h ${Math.floor(seconds / 60) % 60}m`;
};
function Usage({ label, percent }: { label: string; percent: number }) {
    return <div role='meter' aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className='h-1 w-full bg-theme-border/20'>
        <div className='h-full bg-theme-accent' style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>;
}

export default function MonitoringPage() {
    const { t } = useTranslation(['admin', 'translation']);
    const [metrics, setMetrics] = useState<MonitoringMetrics | null>(null);
    const [error, setError] = useState<string | null>(null);
    useEffect(() => {
        const controller = new AbortController();
        let pending = false;
        const load = async () => {
            if (pending || document.hidden) return;
            pending = true;
            try {
                const response = await AdminAPI.monitoring(controller.signal);
                if (!controller.signal.aborted) {
                    setMetrics(response.data);
                    setError(null);
                }
            } catch (failure) {
                if (!controller.signal.aborted) setError(getApiErrorCode(failure));
            } finally {
                pending = false;
            }
        };
        void load();
        const timer = window.setInterval(() => { void load(); }, 5000);
        document.addEventListener('visibilitychange', load);
        return () => {
            controller.abort();
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', load);
        };
    }, []);

    return <section aria-label={t('admin.monitoring.title')} className='h-full overflow-y-auto p-4 sm:p-5'>
        {error && <p role='alert' className='mb-4 text-xs text-red-400'>{translateError(error)}</p>}
        {!metrics && !error && <ProgressBar infinite label={t('translation:common.loading')} />}
        {metrics && <div className='flex flex-col gap-4'>
            {(['cpu', 'memory', 'disk'] as const).map((kind) => {
                const value = kind === 'cpu' ? null : metrics[kind];
                const percent = kind === 'cpu' ? metrics.cpu.usagePercent : value && value.total > 0 ? value.used / value.total * 100 : null;
                const Icon = kind === 'cpu' ? LuCpu : kind === 'memory' ? LuMemoryStick : LuHardDrive;
                return <div key={kind} className='flex gap-4 border border-theme-border/20 bg-theme-surface/25 p-4 sm:p-5'>
                    <div className='flex min-w-0 flex-1 flex-col gap-3'>
                        <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1'>
                            <h2 className='flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-theme-muted'>
                                <Icon aria-hidden size={18} className='shrink-0' />
                                <span>{t(`admin.monitoring.${kind}`)}</span>
                            </h2>
                            <span className='text-xl tabular-nums text-theme-text'>{percent === null ? '—' : `${percent.toFixed(1)} %`}</span>
                        </div>
                        {percent !== null && <Usage label={t(`admin.monitoring.${kind}`)} percent={percent} />}
                        <div className='flex flex-wrap justify-between gap-x-4 gap-y-1 text-[11px] tabular-nums text-theme-dim'>
                            {kind === 'cpu' ? <span>{t('admin.monitoring.cores', { count: metrics.cpu.cores })}</span> : value && <>
                                <span>{bytes(value.used)} / {bytes(value.total)}</span>
                                <span>{t('admin.monitoring.available', { value: bytes(value.available) })}</span>
                            </>}
                        </div>
                    </div>
                </div>;
            })}
            {metrics.gateway && <div className='flex flex-col gap-3 border border-theme-border/20 bg-theme-surface/25 p-4 sm:p-5'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                    <div className='flex flex-wrap items-center gap-2'>
                        <h2 className='text-xs font-semibold uppercase tracking-wider text-theme-muted'>{t('admin.monitoring.gateway')}</h2>
                        <span className={`border px-2 py-1 text-[10px] ${metrics.gateway.state === 'open' ? 'border-green-400/20 bg-green-400/5 text-green-400' : 'border-amber-400/20 bg-amber-400/5 text-amber-400'}`}>{t(`admin.monitoring.${metrics.gateway.state}`)}</span>
                    </div>
                    <span className='text-xl tabular-nums'>{metrics.gateway.sessions} / {metrics.gateway.ceiling}</span>
                </div>
                <Usage label={t('admin.monitoring.gateway')} percent={metrics.gateway.sessions / metrics.gateway.ceiling * 100} />
                <dl className='flex flex-col gap-2 text-[11px] text-theme-dim'>
                    <div className='flex flex-wrap justify-between gap-2'><dt>{t('admin.monitoring.pressure')}</dt><dd className='tabular-nums'>{metrics.gateway.cpuPercent.toFixed(1)} % / {metrics.gateway.memoryPercent.toFixed(1)} %</dd></div>
                    <div className='flex flex-wrap justify-between gap-2'><dt>{t('admin.monitoring.eventLoop')}</dt><dd className='tabular-nums'>{metrics.gateway.eventLoopDelayMs.toFixed(1)} ms</dd></div>
                </dl>
            </div>}
            <dl className='flex flex-wrap gap-4 text-xs'>
                <div className='flex min-w-0 flex-1 basis-48 flex-col gap-3 border border-theme-border/20 bg-theme-surface/25 p-4 sm:p-5'>
                    <dt className='text-theme-muted'>{t('admin.monitoring.uptime')}</dt>
                    <dd className='text-base tabular-nums'>{duration(metrics.uptimeSeconds)}</dd>
                </div>
                <div className='flex min-w-0 flex-1 basis-48 flex-col gap-3 border border-theme-border/20 bg-theme-surface/25 p-4 sm:p-5'>
                    <dt className='text-theme-muted'>{t('admin.monitoring.process')}</dt>
                    <dd className='text-base tabular-nums'>{duration(metrics.process.uptimeSeconds)} · {bytes(metrics.process.memoryBytes)}</dd>
                </div>
            </dl>
        </div>}
    </section>;
}
