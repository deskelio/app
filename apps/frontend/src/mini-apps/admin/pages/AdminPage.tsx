import { useEffect } from 'react'
import { Navigate, NavLink, Outlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LuActivity, LuBell, LuUsers, LuWrench } from 'react-icons/lu'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { useGateway } from '@/hooks/useGateway'
import AppSidebar from '@/components/AppSidebar'
import { useAppNavigation } from '@/contexts/AppNavigationContext'
import { cn } from '@/utils/cn'

export default function AdminPage() {
    const { t } = useTranslation('admin');
    const { user } = useAuth();
    const { clearMiniApp } = useMiniApp();
    const maintenance = useGateway((state) => state.maintenanceState.maintenance.enabled);
    const { close: closeNavigation } = useAppNavigation();
    const allowed = !!user && !hasFlag(user.flags, UserFlags.DISABLED) && hasFlag(user.flags, UserFlags.ADMIN);
    useEffect(() => {
        if (!allowed) {
            clearMiniApp();
        }
    }, [allowed, clearMiniApp]);
    if (!allowed) {
        return <Navigate to='/' replace />;
    }

    return <section className='h-full overflow-hidden p-4 font-mono text-theme-text sm:p-5'>
        <div className='flex h-full w-full flex-col gap-5'>
            <div className='grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-18 md:grid-cols-[200px_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:grid-cols-[230px_minmax(0,1fr)] lg:px-12 xl:px-20 2xl:px-32'>
                <AppSidebar label={t('admin.sections')} className='row-start-1 overflow-y-auto md:col-start-1'>
                    <nav aria-label={t('admin.sections')} className='flex flex-col gap-2'>
                        {[
                            { path: 'users', label: t('admin.users'), Icon: LuUsers },
                            { path: 'notifications', label: t('admin.notificationCategory'), Icon: LuBell },
                            { path: 'maintenance', label: t('admin.maintenance'), Icon: LuWrench },
                            { path: 'monitoring', label: t('admin.monitoring.title'), Icon: LuActivity }
                        ].map(({ path, label, Icon }) => <NavLink key={path} to={`/apps/admin/${path}`}
                            onClick={closeNavigation}
                            className={({ isActive }) => cn('flex min-h-12 items-center gap-3 border p-4 text-xs font-semibold uppercase tracking-wider outline-none focus-visible:outline-2 focus-visible:outline-theme-accent',
                                isActive ? 'border-theme-accent bg-theme-border/10 text-theme-highlight' : 'border-theme-border/20 bg-theme-surface/40 text-theme-muted hover:border-theme-border/60')}>
                            <Icon aria-hidden size={18} className='shrink-0' /><span>{label}</span>
                            {path === 'maintenance' && maintenance && <span aria-label={t('admin.maintenanceActive')} title={t('admin.maintenanceActive')} className='ml-auto size-1.5 bg-amber-400' />}
                        </NavLink>)}
                    </nav>
                </AppSidebar>
                <div className='row-start-1 min-h-0 w-full min-w-0 justify-self-start overflow-hidden border border-theme-border/20 bg-theme-surface/40 md:col-start-2 md:row-start-1'><Outlet /></div>
            </div>
        </div>
    </section>;
}
