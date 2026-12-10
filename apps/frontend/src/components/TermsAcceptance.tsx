import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Checkbox from '@/components/common/Checkbox'
import Dialog from '@/components/Dialog'
import LoadingState from './LoadingState'

const TermsContent = lazy(() => import('./TermsContent'));

interface Props {
    checked: boolean;
    onChange: (checked: boolean) => void;
}

const TermsAcceptance = ({ checked, onChange }: Props) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);

    return (
        <>
            <div className='flex flex-wrap items-center gap-2 text-xs'>
                <Checkbox
                    name='acceptedTerms'
                    checked={checked}
                    required
                    onChange={(event) => onChange(event.target.checked)}
                    label={t('auth.acceptTerms')}
                />
                <button
                    type='button'
                    onClick={() => setOpen(true)}
                    className='text-theme-highlight underline focus-visible:outline-2 focus-visible:outline-theme-accent'
                >
                    {t('auth.terms')}
                </button>
            </div>
            {open && (
                <Dialog title={t('auth.terms')} isPending={false} onClose={() => setOpen(false)}>
                    <Suspense fallback={<LoadingState />}><TermsContent /></Suspense>
                </Dialog>
            )}
        </>
    );
};

export default TermsAcceptance;
