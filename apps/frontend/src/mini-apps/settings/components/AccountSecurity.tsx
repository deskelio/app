import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AuthAPI } from '@/api/AuthAPI'
import PasswordInput from '@/components/common/PasswordInput'
import Button from '@/components/common/Button'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'

const AccountSecurity = () => {
    const { t } = useTranslation(['settings', 'translation']);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const [pending, setPending] = useState(false);
    const [dirty, setDirty] = useState(false);
    useUnsavedChanges(dirty);

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const password = String(data.get('password') ?? '');
        const confirmation = String(data.get('password_confirmation') ?? '');
        setSaved(false);
        setError(null);
        if (password !== confirmation) {
            setError('PASSWORD_MISMATCH');
            return;
        }
        setPending(true);
        try {
            await AuthAPI.changePassword({
                currentPassword: String(data.get('currentPassword') ?? ''),
                password,
                password_confirmation: confirmation,
            });
            form.reset();
            setDirty(false);
            setSaved(true);
        } catch (failure) {
            setError(getApiErrorCode(failure));
        } finally {
            setPending(false);
        }
    };

    return (
        <section className='flex flex-col gap-5 border-t border-theme-border/20 pt-6'>
            <h2 className='text-lg font-bold'>{t('account.security')}</h2>
            {error && (
                <p role='alert' className='text-xs text-red-400'>
                    {translateError(error)}
                </p>
            )}
            {saved && (
                <p role='status' className='text-xs text-theme-accent'>
                    {t('account.passwordSaved')}
                </p>
            )}
            <form onSubmit={(event) => save(event)} className='flex flex-col gap-4'
                onChange={(event) => setDirty([...new FormData(event.currentTarget).values()].some((value) => typeof value === 'string' && value.length > 0))}>
                <fieldset disabled={pending} className='flex flex-col gap-4'>
                    <legend className='mb-4 text-sm font-semibold'>{t('account.changePassword')}</legend>
                    <PasswordInput
                        name='currentPassword'
                        label={t('account.currentPassword')}
                        autoComplete='current-password'
                        maxLength={1024}
                        required
                    />
                    <PasswordInput
                        name='password'
                        label={t('account.newPassword')}
                        autoComplete='new-password'
                        minLength={import.meta.env.DEV ? undefined : 8}
                        maxLength={1024}
                        required
                    />
                    <PasswordInput
                        name='password_confirmation'
                        label={t('account.confirmPassword')}
                        autoComplete='new-password'
                        minLength={import.meta.env.DEV ? undefined : 8}
                        maxLength={1024}
                        required
                    />
                    <Button
                        type='submit'
                        loading={pending}
                        className='border border-theme-accent/50 bg-theme-accent/10'
                    >
                        {t('translation:common.saveChanges')}
                    </Button>
                </fieldset>
            </form>
        </section>
    );
};

export default AccountSecurity;
