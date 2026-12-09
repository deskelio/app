import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LuChevronDown, LuMegaphone, LuMessageSquare, LuSend, LuTrash2 } from 'react-icons/lu'
import type { NotificationLevel, UserNotification } from '@deskelio/shared'
import { NotificationAPI } from '@/api/NotificationAPI'
import { useNotifications } from '@/contexts/NotificationsContext'
import { useNotificationFeed } from '@/hooks/useNotificationFeed'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import Button from '@/components/common/Button'
import Checkbox from '@/components/common/Checkbox'
import TextInput from '@/components/common/TextInput'
import TextArea from '@/components/common/TextArea'
import Select from '@/components/common/Select'
import SettingsForm from '@/components/forms/SettingsForm'
import Dialog from '@/components/Dialog'
import { getApiErrorCode } from '@/utils/api-error'
import { translateError } from '@/i18n'

export default function NotificationPublisher() {
    const { t, i18n } = useTranslation(['admin', 'site', 'translation']);
    const { refresh } = useNotifications();
    const feed = useNotificationFeed(false, true);
    const [title, setTitle] = useState('');
    const [message, setMessage] = useState('');
    const [level, setLevel] = useState<NotificationLevel>('info');
    const [showModal, setShowModal] = useState(false);
    const [expiration, setExpiration] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [invalidExpiry, setInvalidExpiry] = useState(false);
    const [removeTarget, setRemoveTarget] = useState<UserNotification | null>(null);
    const dirty = !!(title || message || expiration || showModal || level !== 'info');
    useUnsavedChanges(dirty);
    const reset = () => { setTitle(''); setMessage(''); setLevel('info'); setShowModal(false); setExpiration(''); setError(null); setInvalidExpiry(false); };
    const publish = async (event: FormEvent) => {
        event.preventDefault();
        if (pending || !title.trim() || !message.trim()) return;
        const date = expiration ? new Date(expiration) : null;
        if (date && (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now())) { setInvalidExpiry(true); return; }
        setPending(true); setError(null); setInvalidExpiry(false);
        try {
            await NotificationAPI.publish({ title: title.trim(), message: message.trim(), level, showModal, expiresAt: date?.toISOString() ?? null });
            reset(); refresh();
        } catch (failure) { setError(getApiErrorCode(failure)); }
        finally { setPending(false); }
    };
    const remove = async () => {
        if (pending || !removeTarget) return;
        setPending(true); setError(null);
        try { await NotificationAPI.remove(removeTarget.id); setRemoveTarget(null); refresh(); }
        catch (failure) { setError(getApiErrorCode(failure)); }
        finally { setPending(false); }
    };
    return <section className='min-w-0 space-y-4 border border-theme-border/20 bg-theme-surface/25 p-4'>
        <header className='flex items-center gap-2'><LuMegaphone aria-hidden size={16} className='text-theme-muted' /><h2 className='text-sm font-semibold'>{t('admin.notifications')}</h2></header>
        <SettingsForm isPending={pending} onSubmit={publish}>
            <div className='space-y-4'>
                <TextInput id='notification-title' label={t('admin.notificationTitle')} value={title} onChange={event => setTitle(event.target.value)} maxLength={120} required className='min-h-10 px-3 py-2' />
                <TextArea id='notification-message' label={t('admin.notificationMessage')} rows={3} value={message} onChange={event => setMessage(event.target.value)} maxLength={4000} required />
                <div className='grid gap-3 sm:grid-cols-2'>
                    <Select label={t('site:level')} value={level} onChange={event => setLevel(event.target.value as NotificationLevel)}><option value='info'>{t('site:info')}</option><option value='warning'>{t('site:warning')}</option></Select>
                    <TextInput label={t('site:expiresAt')} type='datetime-local' value={expiration} onChange={event => { setExpiration(event.target.value); setInvalidExpiry(false); }}
                        error={invalidExpiry ? t('site:invalidExpiry') : null} className='min-h-10 px-3 py-2' />
                </div>
                <Checkbox label={t('admin.notificationModal')} checked={showModal} onChange={event => setShowModal(event.target.checked)} />
                {error && !removeTarget && <p role='alert' className='text-xs text-red-400'>{translateError(error)}</p>}
                <div className='flex gap-2'>
                    <Button type='submit' loading={pending} disabled={!title.trim() || !message.trim()} className='min-h-10 w-auto border border-theme-accent/40 bg-theme-accent/10 px-3 py-2 text-xs text-theme-highlight'><LuSend aria-hidden size={14} />{t('admin.publishNotification')}</Button>
                    {dirty && <Button type='button' disabled={pending} onClick={reset} className='min-h-10 w-auto border border-theme-border/25 px-3 py-2 text-xs'>{t('translation:common.cancel')}</Button>}
                </div>
            </div>
        </SettingsForm>
        {feed.error && <p role='alert' className='text-xs text-red-400'>{translateError(feed.error)}</p>}
        {!!feed.items.length && <ul className='divide-y divide-theme-border/15 border-t border-theme-border/20'>
            {feed.items.map(item => <li key={item.id} className='flex items-center gap-3 py-3'>
                <div className='min-w-0 flex-1'><p className='truncate text-xs font-semibold' title={item.message}>{item.title}</p>
                    <p className='mt-1 text-[10px] text-theme-dim'>{new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' }).format(new Date(item.createdAt))}</p></div>
                {item.showModal && <span title={t('admin.notificationModal')} className='inline-flex text-theme-dim'>
                    <LuMessageSquare role='img' aria-label={t('admin.notificationModal')} size={14} />
                </span>}
                <Button type='button' disabled={pending} onClick={() => { setError(null); setRemoveTarget(item); }} title={t('site:remove')} aria-label={t('site:remove')}
                    className='size-8 w-8 border border-theme-border/20 bg-transparent p-0 text-theme-muted hover:text-red-400'><LuTrash2 aria-hidden size={14} /></Button>
            </li>)}
        </ul>}
        {feed.hasMore && <Button type='button' disabled={feed.refreshing} onClick={feed.loadMore} aria-label={t('admin.next')}
            className='mx-auto size-9 w-9 border border-theme-border/25 bg-transparent p-0'><LuChevronDown aria-hidden size={16} /></Button>}
        {removeTarget && <Dialog title={t('admin.removeNotification')} isPending={pending} onClose={() => setRemoveTarget(null)}>
            <div className='space-y-4 p-5'><p className='break-words text-sm'>{removeTarget.title}</p>
                {error && <p role='alert' className='text-xs text-red-400'>{translateError(error)}</p>}
                <div className='flex gap-2'><Button type='button' disabled={pending} onClick={() => setRemoveTarget(null)} className='w-auto border border-theme-border/25 text-xs'>{t('translation:common.cancel')}</Button>
                    <Button type='button' loading={pending} onClick={() => { void remove(); }} className='w-auto border border-red-400/40 text-xs text-red-400'>{t('translation:common.delete')}</Button></div>
            </div>
        </Dialog>}
    </section>;
}
