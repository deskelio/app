import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
    LuLanguages,
    LuLogOut,
    LuMonitor,
    LuPalette,
    LuUser,
} from 'react-icons/lu'
import { AuthAPI } from '@/api/AuthAPI'
import Button from '@/components/common/Button'
import { useAuth } from '@/contexts/AuthContext'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { cn } from '@/utils/cn'
import { useUnsavedChangesGuard } from '@/contexts/UnsavedChangesContext'
import { useAppNavigation } from '@/contexts/AppNavigationContext'
import AppSidebar from '@/components/AppSidebar'

const CategoriesSection = ({ onNavigate }: { onNavigate: () => void }) => {
    const { t } = useTranslation(['settings', 'translation']);

    const categories = [
        { path: 'account', label: t('settings.accountCategory'), Icon: LuUser },
        { path: 'appearance', label: t('settings.appearance'), Icon: LuPalette },
        { path: 'language', label: t('translation:common.language'), Icon: LuLanguages },
        { path: 'devices', label: t('devices.title'), Icon: LuMonitor },
    ] as const;

    return (
        <nav aria-label={t('settings.categories')} className='flex flex-col gap-2'>
            {categories.map(({ path, label, Icon }) => (
                <NavLink
                    key={path}
                    to={`/apps/settings/${path}`}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                        cn(
                            'flex items-center justify-between gap-3 border p-4 focus-visible:outline-2 focus-visible:outline-theme-accent',
                            isActive
                                ? 'border-theme-accent bg-theme-border/10 text-theme-highlight'
                                : 'border-theme-border/20 bg-theme-surface/40 text-theme-muted hover:border-theme-border/60',
                        )
                    }
                >
                    <span className='flex min-w-0 items-center gap-3'>
                        <Icon aria-hidden size={19} className='mt-0.5 shrink-0' />
                        <span className='text-xs font-bold uppercase tracking-wider'>{label}</span>
                    </span>
                </NavLink>
            ))}
        </nav>
    );
};

interface LogoutSectionProps {
    isPending: boolean;
    isConfirming: boolean;
    onAsk: (isConfirming: boolean) => void;
    onConfirm: () => void;
}

const LogoutSection = ({ isPending, isConfirming, onAsk, onConfirm }: LogoutSectionProps) => {
    const { t } = useTranslation(['settings', 'translation']);

    return (
        <section className='flex flex-col gap-4 border-t border-theme-border/20 pt-5'>
            {isConfirming ? (
                <div role='alert' className='flex flex-col gap-4 border border-red-500/30 bg-red-950/10 p-4'>
                    <p className='text-xs leading-relaxed text-red-300'>
                        {t('account.confirmLogoutQuestion')}
                    </p>
                    <Button
                        type='button'
                        disabled={isPending}
                        onClick={onConfirm}
                        className='border border-red-500 bg-red-500 text-white hover:bg-red-600'
                    >
                        {t('account.confirmLogout')}
                    </Button>
                    <Button
                        type='button'
                        disabled={isPending}
                        onClick={() => onAsk(false)}
                        className='border border-theme-border/30 text-theme-muted'
                    >
                        {t('translation:common.cancel')}
                    </Button>
                </div>
            ) : (
                <div className='flex flex-col gap-2'>
                    <button
                        type='button'
                        disabled={isPending}
                        onClick={() => onAsk(true)}
                        className='flex cursor-pointer items-center gap-3 p-3 text-left text-xs text-theme-muted hover:bg-theme-border/10 disabled:opacity-50'
                    >
                        <LuLogOut aria-hidden size={17} />
                        {t('account.logout')}
                    </button>
                </div>
            )}
        </section>
    );
};

const SettingsPage = () => {
    const { t } = useTranslation('settings');
    const { logout } = useAuth();
    const { confirmDiscard, withoutPrompt } = useUnsavedChangesGuard();
    const { clearMiniApp } = useMiniApp();
    const navigate = useNavigate();

    const [isConfirmingLogout, setIsConfirmingLogout] = useState(false);
    const { close: closeNavigation } = useAppNavigation();
    const [isPending, setIsPending] = useState(false);

    const handleConfirm = async () => {
        if (!isConfirmingLogout || isPending || !confirmDiscard()) return;

        setIsPending(true);

        try {
            await AuthAPI.logout();
            withoutPrompt(() => {
                logout();
                clearMiniApp();
                navigate('/auth/login', { replace: true });
            });
        } catch (failure) {
            console.error('Failed to log out', failure);
        } finally {
            setIsPending(false);
        }
    };

    const handleNavigate = () => {
        setIsConfirmingLogout(false);
        closeNavigation();
    };

    return (
        <section className='h-full overflow-y-auto p-4 font-mono text-theme-text sm:p-6'>
            <div className='flex w-full flex-col gap-5'>
                <div className='grid items-start gap-4 md:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[230px_minmax(0,1fr)] lg:pl-12 xl:pl-20 2xl:pl-32'>
                    <AppSidebar label={t('settings.categories')} className='gap-5 md:sticky md:top-0'>
                        <CategoriesSection onNavigate={handleNavigate} />
                        <LogoutSection
                            isPending={isPending}
                            isConfirming={isConfirmingLogout}
                            onAsk={setIsConfirmingLogout}
                            onConfirm={handleConfirm}
                        />
                    </AppSidebar>

                    <div className='w-full min-w-0 max-w-5xl justify-self-start border border-theme-border/20 bg-theme-surface/40 p-4 sm:p-6'>
                        <Outlet />
                    </div>
                </div>
            </div>
        </section>
    );
};

export default SettingsPage;
