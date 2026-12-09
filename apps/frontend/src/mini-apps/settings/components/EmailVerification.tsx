import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { LuShieldAlert, LuShieldCheck } from 'react-icons/lu'
import { useAuth } from '@/contexts/AuthContext'
import { AuthAPI } from '@/api/AuthAPI'
import Button from '@/components/common/Button'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'

export function EmailVerificationBadge() {
    const { user } = useAuth();
    const { t } = useTranslation();
    if (!user) {
        return null;
    }
    const verified = hasFlag(user.flags, UserFlags.VERIFIED);
    const Icon = verified ? LuShieldCheck : LuShieldAlert;
    const label = t(verified ? 'accountLinks.verified' : 'accountLinks.unverified');
    return <span title={label} role='img' aria-label={label} className={verified ? 'text-theme-accent' : 'text-yellow-400'}>
        <Icon aria-hidden size={16} />
    </span>;
}

export default function EmailVerification() {
    const { user } = useAuth();
    const { t } = useTranslation();
    const [pending, setPending] = useState(false);
    const [message, setMessage] = useState('');
    if (!user) {
        return null;
    }

    if (hasFlag(user.flags, UserFlags.VERIFIED)) {
        return null;
    }

    return (
        <section aria-labelledby='email-verification-title' className='border-l-2 border-yellow-400/40 pl-3'>
            <div className='min-w-0 space-y-2'>
                <h2 id='email-verification-title' className='text-xs font-semibold text-yellow-400'>
                    {t('accountLinks.unverified')}
                </h2>
                <p className='text-xs leading-relaxed text-theme-muted'>
                    {t(user.email ? 'accountLinks.verificationRequired' : 'accountLinks.addEmail')}
                </p>
                <Button
                    type='button'
                    className='w-auto border border-yellow-400/40 text-yellow-400 hover:border-yellow-400'
                    disabled={pending || !user.email}
                    onClick={async () => {
                        if (pending) return;
                        setPending(true);
                        setMessage('');
                        try {
                            await AuthAPI.requestVerification();
                        } catch (failure) {
                            setMessage(translateError(getApiErrorCode(failure)));
                        } finally {
                            setPending(false);
                        }
                    }}
                >
                    {t(pending ? 'common.loading' : 'accountLinks.verify')}
                </Button>
                {message && <p role='status' className='text-xs text-theme-text'>{message}</p>}
            </div>
        </section>
    );
}
