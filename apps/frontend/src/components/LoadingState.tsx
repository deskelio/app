import { useTranslation } from 'react-i18next'
import ProgressBar from './common/ProgresBar'

export default function LoadingState() {
    const { t } = useTranslation();
    return <div className='flex h-full min-h-24 items-center justify-center p-6' aria-busy='true'>
        <div className='w-full max-w-sm' role='status' aria-live='polite'>
            <ProgressBar infinite label={t('common.loading')} />
        </div>
    </div>;
}
