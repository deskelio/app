import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Checkbox } from '@deskelio/ui'
import { useMiniApp } from '@/contexts/MiniAppContext'

export default function DeveloperPage() {
    const { t } = useTranslation('settings');
    const { developerMode, setDeveloperMode } = useMiniApp();
    const [saveFailed, setSaveFailed] = useState(false);

    return (
        <section className='space-y-4'>
            <h1 className='text-lg font-semibold'>{t('developer.title')}</h1>
            <Checkbox label={t('developer.enable')} checked={developerMode}
                aria-describedby='developer-mode-help' onChange={(event) => {
                    try {
                        setDeveloperMode(event.currentTarget.checked);
                        setSaveFailed(false);
                    } catch {
                        setSaveFailed(true);
                    }
                }} />
            <p id='developer-mode-help' className='text-sm text-theme-muted'>{t('developer.help')}</p>
            {saveFailed && <p role='alert' className='text-sm text-red-400'>{t('developer.saveError')}</p>}
        </section>
    );
}
