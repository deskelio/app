import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LuTrash2 } from 'react-icons/lu'
import { UserAPI } from '@/api/UserAPI'
import Button from '@/components/common/Button'
import MaskedEmailInput from '@/components/common/MaskedEmailInput'
import SettingsForm from '@/components/forms/SettingsForm'
import FormActionsSection from '@/components/forms/FormActionsSection'
import { useAuth } from '@/contexts/AuthContext'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { Controller, useForm, type Control } from 'react-hook-form'
import type { User } from '@/types/user'
import AccountSecurity from '../components/AccountSecurity'
import EmailVerification, { EmailVerificationBadge } from '../components/EmailVerification'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { useUnsavedChangesGuard } from '@/contexts/UnsavedChangesContext'

interface AccountValues {
    email: string;
}

const getAccountValues = (user: User) => ({
    email: user.email ?? '',
});

const normalizeAccountValues = (values: AccountValues) => ({
    email: values.email.trim().toLowerCase(),
});

interface AccountIdentitySectionProps {
    control: Control<AccountValues>;
}

const AccountIdentitySection = ({ control }: AccountIdentitySectionProps) => {
    const { t } = useTranslation(['settings', 'translation']);

    return (
        <section className='flex flex-col gap-6'>
            <div className='space-y-3'>
                <Controller
                    control={control}
                    name='email'
                    render={({ field }) => (
                        <MaskedEmailInput
                            {...field}
                            id='account-email'
                            label={t('translation:common.email')}
                            labelSuffix={<EmailVerificationBadge />}
                            autoCapitalize='none'
                            spellCheck={false}
                            maxLength={254}
                            required
                        />
                    )}
                />
                <EmailVerification />
            </div>

        </section>
    );
};

const AccountForm = () => {
    const { user, getUser } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const {
        control,
        handleSubmit,
        reset,
        formState: { isDirty, isSubmitting },
    } = useForm<AccountValues>({
        defaultValues: getAccountValues(user!),
    });

    const saveAccount = async (values: AccountValues) => {
        setError(null);
        try {
            const { data } = await UserAPI.update('@me', normalizeAccountValues(values));
            if (getUser()?.id === user!.id) {
                reset(getAccountValues(data));
            }
        } catch (failure) {
            setError(translateError(getApiErrorCode(failure)));
        }
    };

    return (
        <SettingsForm onSubmit={handleSubmit(saveAccount)} isPending={isSubmitting}>
            <AccountIdentitySection control={control} />
            {error && <p role='alert' className='text-xs text-red-400'>{error}</p>}
            <FormActionsSection isPending={isSubmitting} isDirty={isDirty} onCancel={() => reset()} />
        </SettingsForm>
    );
};

const DeleteAccountSection = () => {
    const { t } = useTranslation(['settings', 'translation']);
    const { logout } = useAuth();
    const { confirmDiscard, withoutPrompt } = useUnsavedChangesGuard();
    const { clearMiniApp } = useMiniApp();
    const navigate = useNavigate();

    const [isConfirming, setIsConfirming] = useState(false);
    const [isPending, setIsPending] = useState(false);

    const deleteAccount = async () => {
        if (isPending || !confirmDiscard()) return;
        setIsPending(true);

        try {
            await UserAPI.deleteAccount();
            withoutPrompt(() => {
                logout();
                clearMiniApp();
                navigate('/auth/login', { replace: true });
            });
        } catch (failure) {
            console.error('Failed to delete account', failure);
        } finally {
            setIsPending(false);
        }
    };

    return (
        <section className='flex flex-col gap-4 border-t border-theme-border/20 pt-6'>
            {isConfirming ? (
                <div role='alert' className='flex flex-col gap-4 border border-red-500/30 bg-red-950/10 p-4'>
                    <p className='text-xs leading-relaxed text-red-300'>
                        {t('account.confirmDeletionQuestion')}
                    </p>
                    <div className='flex flex-wrap gap-3'>
                        <Button
                            type='button'
                            disabled={isPending}
                            onClick={deleteAccount}
                            className='w-auto border border-red-500 bg-red-500 text-white hover:bg-red-600'
                        >
                            {t('account.confirmDeletion')}
                        </Button>
                        <Button
                            type='button'
                            disabled={isPending}
                            onClick={() => setIsConfirming(false)}
                            className='w-auto border border-theme-border/30 text-theme-muted'
                        >
                            {t('translation:common.cancel')}
                        </Button>
                    </div>
                </div>
            ) : (
                <Button
                    type='button'
                    onClick={() => setIsConfirming(true)}
                    className='w-auto self-start border border-red-400/30 text-red-400 hover:border-red-400'
                >
                    <LuTrash2 aria-hidden size={17} />
                    {t('account.deleteAccount')}
                </Button>
            )}
        </section>
    );
};

const AccountPage = () => {
    const { t } = useTranslation(['settings', 'translation']);

    return (
        <div className='flex flex-col gap-6'>
            <h1 className='text-xl font-bold tracking-tight'>{t('account.information')}</h1>
            <AccountForm />
            <AccountSecurity />
            <DeleteAccountSection />
        </div>
    );
};

export default AccountPage;
