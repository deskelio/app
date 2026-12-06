import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { LuInfo, LuTriangleAlert } from 'react-icons/lu'
import { useGateway } from '@/hooks/useGateway'
import { cn } from '@/utils/cn'

export default function SiteShell({ children }: { children: ReactNode }) {
    const { t } = useTranslation('site');
    const site = useGateway((state) => state.siteStatus);
    const user = useGateway((state) => state.user);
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
    const Icon = announcement?.level === 'warning' ? LuTriangleAlert : LuInfo;

    return (
        <div className='fixed inset-0 flex flex-col overflow-hidden bg-theme-surface text-theme-text'>
            {announcement && (
                <aside role='status' aria-live='polite' className={cn(
                    'z-120 flex max-h-32 shrink-0 items-center justify-center gap-3 overflow-y-auto border-b px-4 py-3 font-mono text-sm',
                    announcement.level === 'warning' ? 'border-amber-400/40 bg-amber-950 text-amber-100' : 'border-theme-accent/40 bg-theme-panel text-theme-text'
                )}>
                    <Icon className='shrink-0' aria-hidden='true' />
                    <p className='whitespace-pre-wrap'>{announcement.message}</p>
                </aside>
            )}
            {adminMaintenance && (
                <aside role='status' className='shrink-0 border-b border-theme-accent/40 bg-theme-panel px-4 py-2 text-center font-mono text-xs text-theme-accent'>
                    {t('adminNotice')}
                </aside>
            )}

            <div className='relative min-h-0 flex-1 transform-[translateZ(0)]'>{children}</div>
        </div>
    );
}
