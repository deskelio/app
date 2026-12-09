import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LuBell, LuCheckCheck, LuChevronDown, LuTriangleAlert } from 'react-icons/lu'
import type { UserNotification } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { useNotifications } from '@/contexts/NotificationsContext'
import { useNotificationFeed } from '@/hooks/useNotificationFeed'
import Button from '@/components/common/Button'
import ProgressBar from '@/components/common/ProgresBar'
import NotificationDialog from '@/components/NotificationDialog'
import { cn } from '@/utils/cn'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'

function NotificationList() {
    const { t, i18n } = useTranslation(['notifications', 'translation']);
    const [unread, setUnread] = useState(false);
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 30000);
        return () => window.clearInterval(timer);
    }, []);
    const { unreadCount, markRead } = useNotifications();
    const allFeed = useNotificationFeed();
    const unreadFeed = useNotificationFeed(true, false, unreadCount > 0);
    const activeUnread = unread && unreadCount > 0;
    const feed = activeUnread ? unreadFeed : allFeed;
    const [selected, setSelected] = useState<UserNotification | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const readAll = async () => {
        if (pending) return;
        setPending(true);
        setError(null);
        try { await markRead(); } catch (failure) { setError(getApiErrorCode(failure)); }
        finally { setPending(false); }
    };
    return <section className='h-full overflow-y-auto p-4 font-mono text-theme-text sm:p-6'>
        <div className='mx-auto flex max-w-3xl flex-col gap-5'>
            <header className='flex items-center gap-3'>
                <LuBell aria-hidden size={21} className='text-theme-accent' /><h1 className='flex-1 text-xl font-semibold'>{t('title')}</h1>
                {unreadCount > 0 && <span className='text-xs tabular-nums text-theme-highlight'>{unreadCount}</span>}
                <Button type='button' disabled={pending || !unreadCount} onClick={() => { void readAll(); }} aria-label={t('readAll')} title={t('readAll')}
                    className='size-10 w-10 border border-theme-border/25 bg-transparent p-0 text-theme-muted'><LuCheckCheck aria-hidden size={18} /></Button>
            </header>
            {unreadCount > 0 && <div className='flex gap-2'>
                {[false, true].map((value) => <Button key={String(value)} type='button' aria-pressed={activeUnread === value} disabled={value ? unreadFeed.loading : allFeed.loading} onClick={() => setUnread(value)}
                    className={cn('min-h-9 w-auto border px-3 py-2 text-xs', activeUnread === value ? 'border-theme-accent/50 bg-theme-accent/10 text-theme-highlight' : 'border-theme-border/20 bg-transparent text-theme-muted')}>{t(value ? 'unread' : 'all')}</Button>)}
            </div>}
            {(error || feed.error) && <div role='alert' className='flex items-center gap-3 text-xs text-red-400'>
                <p className='flex-1'>{translateError(error ?? feed.error!)}</p><Button type='button' onClick={() => { setError(null); feed.retry(); }} className='w-auto border border-theme-border/25 px-3 text-xs'>{t('retry')}</Button>
            </div>}
            {feed.loading ? <ProgressBar infinite label={t('translation:common.loading')} /> : !feed.items.length ? <p className='py-14 text-center text-xs text-theme-dim'>{t('empty')}</p> :
                <ul className='divide-y divide-theme-border/15 border border-theme-border/20'>
                    {feed.items.map((item) => {
                        const expired = !!item.expiresAt && Date.parse(item.expiresAt) <= now;
                        const isUnread = !item.readAt && !expired;
                        const Icon = item.level === 'warning' ? LuTriangleAlert : LuBell;
                        return <li key={item.id}><button type='button' onClick={() => setSelected(item)}
                            className={cn('flex w-full cursor-pointer items-start gap-3 p-4 text-left outline-none hover:bg-theme-border/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-accent', isUnread && 'bg-theme-accent/5')}>
                            <Icon aria-hidden size={17} className={cn('mt-0.5 shrink-0', item.level === 'warning' ? 'text-amber-400' : 'text-theme-muted')} />
                            <div className='min-w-0 flex-1'>
                                <h2 className={cn('break-words text-sm', isUnread ? 'font-semibold text-theme-text' : 'text-theme-muted')}>{item.title}</h2>
                                <p className='mt-1 truncate text-xs text-theme-dim'>{item.message}</p>
                                <p className='mt-2 text-[10px] text-theme-dim'>{new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' }).format(new Date(item.createdAt))}{expired ? ` · ${t('expired')}` : ''}</p>
                            </div>
                            {isUnread && <span aria-label={t('unread')} className='mt-2 size-1.5 shrink-0 bg-theme-accent' />}
                        </button></li>;
                    })}
                </ul>}
            {feed.hasMore && <Button type='button' disabled={feed.refreshing} onClick={feed.loadMore} className='mx-auto size-10 w-10 border border-theme-border/25 bg-transparent p-0'
                aria-label={t('loadMore')} title={t('loadMore')}><LuChevronDown aria-hidden size={18} /></Button>}
        </div>
        {selected && <NotificationDialog key={selected.id} notification={selected} onClose={() => setSelected(null)} />}
    </section>;
}

export default function NotificationsApp() {
    const { user } = useAuth();
    return user ? <NotificationList key={user.id} /> : null;
}
