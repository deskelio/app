import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnnouncementLevel, SiteStatus, SiteStatusUpdate } from '@deskelio/shared'
import { useGateway } from '@/hooks/useGateway'
import Button from '@/components/common/Button'
import { AdminAPI } from '../api/AdminAPI'

const inputClass = 'w-full border border-theme-border/30 bg-theme-surface px-3 py-2 text-sm text-theme-text outline-none focus:border-theme-accent disabled:opacity-50';
const buttonClass = 'border border-theme-border/40 bg-theme-surface hover:border-theme-accent focus-visible:outline-2 focus-visible:outline-theme-accent';

type FormProps = {
    site: SiteStatus;
    pending: boolean;
    save: (patch: SiteStatusUpdate) => Promise<void>
};

function MaintenanceForm({ site, pending, save }: FormProps) {
    const { t } = useTranslation('site');
    const [enabled, setEnabled] = useState(site.maintenance.enabled);
    const [message, setMessage] = useState(site.maintenance.message);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        save({ maintenance: { enabled, message: message.trim() } });
    };

    return (
        <form onSubmit={submit} className='flex flex-col gap-4 border border-theme-border/30 p-4'>
            <h3 className='text-sm font-bold uppercase tracking-widest'>{t('maintenance')}</h3>
            <p className='text-xs leading-relaxed text-theme-muted'>{t('maintenanceHelp')}</p>
            <label className='flex cursor-pointer items-center gap-3 text-sm'>
                <input type='checkbox' checked={enabled} onChange={(event) => setEnabled(event.target.checked)} disabled={pending} className='size-4 accent-theme-accent' />
                {t('enableMaintenance')}
            </label>
            <label htmlFor='maintenance-message' className='text-xs text-theme-muted'>{t('maintenanceMessage')}</label>
            <textarea id='maintenance-message' rows={3} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} disabled={pending} placeholder={t('maintenanceDefault')} className={inputClass} />
            <Button type='submit' disabled={pending} className={buttonClass}>{t('saveMaintenance')}</Button>
        </form>
    );
}

const localDateValue = (value: string | null | undefined) => {
    if (!value) return '';
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function AnnouncementForm({ site, pending, save }: FormProps) {
    const { t } = useTranslation('site');
    const [message, setMessage] = useState(site.announcement?.message ?? '');
    const [level, setLevel] = useState<AnnouncementLevel>(site.announcement?.level ?? 'info');
    const [expiration, setExpiration] = useState(() => localDateValue(site.announcement?.expiresAt));
    const [error, setError] = useState(false);

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const date = expiration ? new Date(expiration) : null;
        if (date && (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now())) {
            return setError(true);
        }

        setError(false);
        save({
            announcement: {
                message: message.trim(),
                level,
                expiresAt: date?.toISOString() ?? null
            }
        });
    };

    return (
        <form onSubmit={submit} className='flex flex-col gap-4 border border-theme-border/30 p-4'>
            <h3 className='text-sm font-bold uppercase tracking-widest'>{t('announcement')}</h3>
            <p className='text-xs leading-relaxed text-theme-muted'>{t('announcementHelp')}</p>
            <label htmlFor='announcement-message' className='text-xs text-theme-muted'>{t('announcementMessage')}</label>
            <textarea id='announcement-message' rows={3} maxLength={500} required value={message} onChange={(event) => setMessage(event.target.value)} disabled={pending} className={inputClass} />
            <label htmlFor='announcement-level' className='text-xs text-theme-muted'>{t('level')}</label>

            <select id='announcement-level' value={level} onChange={(event) => setLevel(event.target.value as AnnouncementLevel)} disabled={pending} className={inputClass}>
                <option value='info'>{t('info')}</option>
                <option value='warning'>{t('warning')}</option>
            </select>

            <label htmlFor='announcement-expiration' className='text-xs text-theme-muted'>{t('expiresAt')}</label>
            <input id='announcement-expiration' type='datetime-local' value={expiration} onChange={(event) => { setExpiration(event.target.value); setError(false); }} disabled={pending} className={inputClass} />
            <p className='text-xs text-theme-muted'>{t('expiryHelp')}</p>

            {error && (
                <p role='alert' className='text-xs text-red-400'>{t('invalidExpiry')}</p>
            )}

            <Button type='submit' disabled={pending || !message.trim()} className={buttonClass}>{t('publish')}</Button>
            <Button type='button' disabled={pending || !site.announcement} onClick={() => { void save({ announcement: null }); }} className={buttonClass}>{t('remove')}</Button>
        </form>
    );
}

export default function SiteControls() {
    const { t } = useTranslation('site');
    const site = useGateway((state) => state.siteStatus);
    const [pending, setPending] = useState(false);
    const [feedback, setFeedback] = useState<'saved' | 'error' | null>(null);

    const save = async (patch: SiteStatusUpdate) => {
        if (pending) return;

        setPending(true);
        setFeedback(null);

        try {
            await AdminAPI.updateSite(patch);
            setFeedback('saved');
        } catch {
            setFeedback('error');
        } finally {
            setPending(false);
        }
    };

    return (
        <section aria-labelledby='site-controls-title' aria-busy={pending} className='flex flex-col gap-4 border border-theme-accent/30 bg-theme-surface/50 p-4'>
            <h2 id='site-controls-title' className='text-base font-bold uppercase tracking-widest text-theme-accent'>{t('title')}</h2>
            {feedback && (
                <p
                    role={feedback === 'error' ? 'alert' : 'status'}
                    className={feedback === 'error' ? 'text-sm text-red-400' : 'text-sm text-theme-accent'}
                >{t(feedback)}</p>
            )}
            <div className='grid gap-4 lg:grid-cols-2'>
                <MaintenanceForm key={`maintenance-${site.updatedAt}`} site={site} pending={pending} save={save} />
                <AnnouncementForm key={`announcement-${site.updatedAt}-${!!site.announcement}`} site={site} pending={pending} save={save} />
            </div>
        </section>
    );
}
