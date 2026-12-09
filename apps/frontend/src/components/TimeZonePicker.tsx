import { useId, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { isTimeZone } from '@deskelio/shared'
import TextInput from '@/components/common/TextInput'

export default function TimeZonePicker({ value, onChange, disabled }: {
    value?: string;
    onChange: (value: string | undefined) => void;
    disabled: boolean;
}) {
    const { t } = useTranslation();
    const id = useId();
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zones = useMemo(() => {
        const supported = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [
            'Europe/Paris', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney'
        ];
        return [...new Set(['UTC', localZone, ...supported])].sort();
    }, [localZone]);

    return <div className='space-y-2'>
        <TextInput id={id} label={t('home.widgetTimeZone')} list={`${id}-zones`}
            value={value ?? ''} placeholder={localZone} autoComplete='off' maxLength={100}
            disabled={disabled} onChange={(event) => onChange(event.target.value || undefined)}
            error={value && !isTimeZone(value) ? t('home.widgetInvalidTimeZone') : null} />
        <datalist id={`${id}-zones`}>
            {zones.map((zone) => <option key={zone} value={zone} />)}
        </datalist>
        <p className='text-xs text-theme-muted'>{t('home.widgetLocalTimeZone', { zone: localZone })}</p>
    </div>;
}
