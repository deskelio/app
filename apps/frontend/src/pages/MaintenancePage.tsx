import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LuWrench } from 'react-icons/lu'
import { useAuth } from '@/contexts/AuthContext'
import { useGateway } from '@/hooks/useGateway'
import { AuthAPI } from '@/api/AuthAPI'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import ScrambleText from '@/components/ScrambleText'
import Button from '@/components/common/Button'

export default function MaintenancePage() {
    const { t } = useTranslation('site');
    const site = useGateway((state) => state.siteStatus);
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const switchAccount = async () => {
        setPending(true);
        setError(null);
        try {
            await AuthAPI.logout();
            logout();
            navigate('/auth/login');
        } catch (failure) {
            setError(translateError(getApiErrorCode(failure)));
        } finally {
            setPending(false);
        }
    };

    return (
        <main className='flex h-full items-center justify-center overflow-y-auto p-5 font-mono text-theme-text'>
            <section className='relative w-full max-w-xl overflow-hidden border border-theme-border/40 bg-theme-panel/90 p-8 shadow-2xl sm:p-12'>
                <div className='pointer-events-none absolute inset-x-0 top-0 h-px bg-theme-accent' />
                <div className='mb-8 flex items-center justify-between gap-4 text-xs uppercase tracking-[0.2em] text-theme-muted'>
                    <span>Deskelio</span>
                    <span className='flex items-center gap-2 text-theme-accent'><LuWrench aria-hidden='true' />{t('maintenanceLabel')}</span>
                </div>
                <ScrambleText as='h1' text={t('maintenanceTitle')} className='text-2xl font-bold tracking-tight sm:text-3xl' />
                <p className='mt-3 text-sm text-theme-muted'>{t('maintenanceSubtitle')}</p>
                <p role='status' className='mt-8 whitespace-pre-wrap border-l-2 border-theme-accent/60 pl-4 text-sm leading-relaxed'>
                    {site.maintenance.message || t('maintenanceDefault')}
                </p>
                <p className='mt-8 text-xs leading-relaxed text-theme-muted'>{t('automaticReturn')}</p>
                <div className='mt-8 border-t border-theme-border/30 pt-6'>
                    {user ? (
                        <Button type='button' loading={pending} onClick={switchAccount} className='border border-theme-border/40 hover:border-theme-accent'>
                            {t('logout')}
                        </Button>
                    ) : (
                        <Link to='/auth/login' className='block border border-theme-border/40 px-4 py-3 text-center text-sm hover:border-theme-accent focus-visible:outline-2 focus-visible:outline-theme-accent'>
                            {t('adminLogin')}
                        </Link>
                    )}
                    {error && <p role='alert' className='mt-3 text-sm text-red-400'>{error}</p>}
                </div>
            </section>
        </main>
    );
}
