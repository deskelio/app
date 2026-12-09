import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UserNotification } from '@deskelio/shared'
import Dialog from '@/components/Dialog'
import Button from '@/components/common/Button'
import { useNotifications } from '@/contexts/NotificationsContext'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { cn } from '@/utils/cn'

export default function NotificationDialog({ notification, onClose }: { notification: UserNotification; onClose: () => void }) {
    const { t } = useTranslation();
    const { markRead } = useNotifications();
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const close = async () => {
        if (pending) return;
        setPending(true);
        setError(null);
        try {
            if (!notification.readAt) {
                await markRead(notification.id);
            }
            onClose();
        } catch (failure) { setError(translateError(getApiErrorCode(failure))); }
        finally { setPending(false); }
    };
    return <Dialog title={notification.title} onClose={() => { void close(); }} isPending={pending}>
        <div className='space-y-5 p-5'>
            <p className={cn('whitespace-pre-wrap break-words border-l-2 border-theme-accent/50 pl-4 text-sm leading-relaxed', notification.level === 'warning' && 'border-amber-400/60 text-amber-200')}>{notification.message}</p>
            {error && <p role='alert' className='text-xs text-red-400'>{error}</p>}
            <Button type='button' loading={pending} onClick={() => { void close(); }} className='w-auto border border-theme-border/30 px-4 text-xs'>{t('common.close')}</Button>
        </div>
    </Dialog>;
}
