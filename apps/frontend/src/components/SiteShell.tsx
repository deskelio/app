import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { hasFlag, UserFlags, type SiteStatus } from '@deskelio/shared'
import { useGateway } from '@/hooks/useGateway'
import { useMiniApp } from '@/contexts/MiniAppContext'
import Dialog from '@/components/Dialog'
import Button from '@/components/common/Button'
import { cn } from '@/utils/cn'

const dismissedBySession = new Map<string, string>();
const storagePrefix = 'deskelio:announcement:';

function AnnouncementPopup({ sessionId, contentKey, announcement, adminMaintenance }: {
    sessionId: string;
    contentKey: string;
    announcement: SiteStatus['announcement'];
    adminMaintenance: boolean;
}) {
    const { t } = useTranslation('site');
    const [dismissed, setDismissed] = useState(() => {
        if (dismissedBySession.get(sessionId) === contentKey) return true;

        try {
            return sessionStorage.getItem(`${storagePrefix}${sessionId}`) === contentKey;
        } catch {
            return false;
        }
    });

    const close = () => {
        dismissedBySession.set(sessionId, contentKey);
        sessionStorage.setItem(`${storagePrefix}${sessionId}`, contentKey);
        setDismissed(true);
    };

    if (dismissed) return null;

    return (
        <Dialog title={t(announcement ? 'announcement' : 'maintenanceLabel')} onClose={close} isPending={false}>
            <div className='space-y-4 p-5 sm:p-6'>
                {announcement && (
                    <p className={cn(
                        'whitespace-pre-wrap wrap-break-words border-l-2 border-theme-accent/50 pl-4 text-sm leading-relaxed',
                        announcement.level === 'warning' && 'border-red-400/60 text-red-300'
                    )}>
                        {announcement.message}
                    </p>
                )}
                {adminMaintenance && (
                    <p className='text-sm leading-relaxed text-theme-accent'>{t('adminNotice')}</p>
                )}
                <Button type='button' onClick={close} className='border border-theme-border/40 hover:border-theme-accent focus-visible:outline-2 focus-visible:outline-theme-accent'>
                    {t('close')}
                </Button>
            </div>
        </Dialog>
    );
}

export default function SiteShell({ children }: { children: ReactNode }) {
    const { pathname } = useLocation();
    const { miniAppState } = useMiniApp();
    const site = useGateway((state) => state.siteStatus);
    const user = useGateway((state) => state.user);
    const status = useGateway((state) => state.status);
    const sessionId = useGateway((state) => state.sessions.find((session) => session.isCurrent)?.id ?? null);
    const [expiredAt, setExpiredAt] = useState<string | null>(null);
    const expiresAt = site.announcement?.expiresAt;

    useEffect(() => {
        if (!expiresAt) return;
        let timer: ReturnType<typeof setTimeout>;

        const schedule = () => {
            const remaining = Date.parse(expiresAt) - Date.now();
            if (remaining <= 0) {
                setExpiredAt(expiresAt);
            }

            else timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
        };

        timer = setTimeout(schedule, Math.max(0, Math.min(Date.parse(expiresAt) - Date.now(), 2_147_483_647)));
        return () => clearTimeout(timer);
    }, [expiresAt]);

    const announcement = site.announcement && (!expiresAt || expiresAt !== expiredAt) ? site.announcement : null;
    const adminMaintenance = site.maintenance.enabled && !!user && hasFlag(user.flags, UserFlags.ADMIN);
    const canShow = pathname === '/' && !miniAppState && status === 'ready' && !!user && !!sessionId
        && (!site.maintenance.enabled || adminMaintenance) && (!!announcement || adminMaintenance);
    const contentKey = JSON.stringify({ announcement, adminMaintenance });

    return (
        <>
            {children}
            {canShow && sessionId && (
                <AnnouncementPopup
                    key={`${sessionId}:${contentKey}`}
                    sessionId={sessionId}
                    contentKey={contentKey}
                    announcement={announcement}
                    adminMaintenance={adminMaintenance}
                />
            )}
        </>
    );
}
