import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Checkbox from '@/components/common/Checkbox'
import Dialog from '@/components/Dialog'
import TermsContent from '@/components/TermsContent'

type Props = { checked: boolean; onChange: (checked: boolean) => void };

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
                    <TermsContent />
                </Dialog>
            )}
        </>
    );
};

export default TermsAcceptance;
