import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AuthAPI } from '@/api/AuthAPI'
import { Button, TextInput } from '@deskelio/ui'
import PasswordInput from '@/components/PasswordInput'
import { getApiErrorCode } from '@/utils/api-error'
import { translateError } from '@/i18n'

export default function AccountTokenPage() {
    const location = useLocation();
    const { t } = useTranslation();

    const [pending, setPending] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const mode = location.pathname.endsWith('/reset') ? 'reset' : location.pathname.endsWith('/verify') ? 'verify' : 'forgot';
    const token = new URLSearchParams(location.search).get('token') ?? '';
    const invalidLink = mode !== 'forgot' && !/^[a-f0-9]{64}$/.test(token);

    return (
        <main key={location.key} className='flex h-full w-full items-center justify-center p-6 text-theme-text'>
            <section className='w-full max-w-md space-y-6 border border-theme-border/30 bg-theme-background p-6'>
                <h1 className='text-xl'>{t(`accountLinks.${mode === 'forgot' ? 'sendReset' : mode}`)}</h1>
                {invalidLink ? (
                    <p role='alert'>{t('accountLinks.invalid')}</p>
                ) : done ? (mode !== 'forgot' && (
                    <p role='status'>{t(`accountLinks.${mode === 'reset' ? 'resetDone' : 'verifyDone'}`)}</p>
                )) : (
                    <form className='space-y-5' onSubmit={async (event) => {
                        event.preventDefault();
                        if (pending) return;

                        const data = new FormData(event.currentTarget);

                        setPending(true);
                        setError(null);

                        try {
                            if (mode === 'forgot') {
                                await AuthAPI.forgotPassword(String(data.get('email')));
                            } else if (mode === 'verify') {
                                await AuthAPI.verifyEmail(token);
                            } else {
                                await AuthAPI.resetPassword(token, String(data.get('password')), String(data.get('password_confirmation')));
                            }

                            setDone(true);
                        } catch (failure) {
                            const code = getApiErrorCode(failure);
                            setError(code === 'ACCOUNT_LINK_INVALID' ? t('accountLinks.invalid') : translateError(code));
                        } finally {
                            setPending(false);
                        }
                    }}>
                        {mode === 'forgot' && (
                            <TextInput
                                name='email'
                                label={t('common.email')}
                                type='email'
                                autoComplete='email'
                                maxLength={254}
                                required
                            />)}
                        {mode === 'reset' && (
                            <>
                                <PasswordInput
                                    name='password'
                                    label={t('common.password')}
                                    autoComplete='new-password'
                                    minLength={import.meta.env.DEV ? 1 : 8}
                                    maxLength={72}
                                    required
                                />

                                <PasswordInput
                                    name='password_confirmation'
                                    label={t('auth.confirmPassword')}
                                    autoComplete='new-password'
                                    minLength={import.meta.env.DEV ? 1 : 8}
                                    maxLength={72}
                                    required
                                />
                            </>
                        )}

                        {error && (
                            <p role='alert' className='text-sm text-red-400'>{error}</p>
                        )}

                        <Button type='submit' disabled={pending}>{t(pending ? 'common.loading' : `accountLinks.${mode === 'forgot' ? 'sendReset' : mode}`)}</Button>
                    </form>
                )}
                
                <Link to='/' className='block text-sm text-theme-highlight'>{t('accountLinks.back')}</Link>
            </section>
        </main>
    );

}