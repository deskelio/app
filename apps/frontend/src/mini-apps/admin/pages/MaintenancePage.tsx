import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { MaintenanceState, MaintenanceUpdate } from '@deskelio/shared'
import { useGateway } from '@/hooks/useGateway'
import Checkbox from '@/components/common/Checkbox'
import TextArea from '@/components/common/TextArea'
import SettingsForm from '@/components/forms/SettingsForm'
import FormActionsSection from '@/components/forms/FormActionsSection'
import { AdminAPI } from '../api/AdminAPI'
import { cn } from '@/utils/cn'

interface FormProps {
    site: MaintenanceState;
    pending: boolean;
    save: (patch: MaintenanceUpdate) => Promise<void>;
}

const panelClass = 'min-w-0 space-y-4 border border-theme-border/20 bg-theme-surface/25 p-4';

function MaintenanceForm({ site, pending, save }: FormProps) {
    const { t } = useTranslation('site', { useSuspense: true });
    const [enabled, setEnabled] = useState(site.maintenance.enabled);
    const [message, setMessage] = useState(site.maintenance.message);
    const dirty = enabled !== site.maintenance.enabled || message.trim() !== site.maintenance.message;
    const reset = () => { setEnabled(site.maintenance.enabled); setMessage(site.maintenance.message); };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!pending && dirty) {
            void save({ maintenance: { enabled, message: message.trim() } });
        }
    };
    return <section aria-label={t('maintenance')} className={panelClass}>
        <SettingsForm isPending={pending} onSubmit={submit}>
            <div className='space-y-4'>
                <div className='flex flex-wrap items-center justify-between gap-3'>
                    <Checkbox label={t('enableMaintenance')} checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className='min-h-10' />
                    <span className={cn('border px-2 py-1 text-[10px]', site.maintenance.enabled ? 'border-amber-400/30 text-amber-400' : 'border-theme-border/25 text-theme-dim')}>{t(site.maintenance.enabled ? 'enabled' : 'disabled')}</span>
                </div>
                <TextArea id='maintenance-message' label={t('maintenanceMessage')} rows={3} maxLength={1000} value={message}
                    onChange={(event) => setMessage(event.target.value)} placeholder={t('maintenanceDefault')} />
                <FormActionsSection isPending={pending} isDirty={dirty} onCancel={reset} />
            </div>
        </SettingsForm>
    </section>;
}

export default function MaintenancePage() {
    const { t } = useTranslation('site', { useSuspense: true });
    const site = useGateway((state) => state.maintenanceState);
    const [pending, setPending] = useState(false);
    const [feedback, setFeedback] = useState<'saved' | 'error' | null>(null);
    const save = async (patch: MaintenanceUpdate) => {
        if (pending) return;
        setPending(true);
        setFeedback(null);
        try { await AdminAPI.updateMaintenance(patch); setFeedback('saved'); }
        catch { setFeedback('error'); }
        finally { setPending(false); }
    };
    return <section aria-label={t('maintenance')} aria-busy={pending} className='h-full overflow-y-auto p-4 sm:p-5'>
        <div className='flex w-full flex-col gap-4'>
            {feedback && <p role={feedback === 'error' ? 'alert' : 'status'} className={feedback === 'error' ? 'text-xs text-red-400' : 'text-xs text-theme-accent'}>{t(feedback)}</p>}
            <MaintenanceForm key={JSON.stringify(site.maintenance)} site={site} pending={pending} save={save} />
        </div>
    </section>;
}
