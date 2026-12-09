import { useTranslation } from 'react-i18next'
import Dialog from './Dialog'
import LoadingState from './LoadingState'

export default function LoadingDialog({ onClose }: { onClose: () => void }) {
    const { t } = useTranslation();
    return <Dialog title={t('common.loading')} isPending={false} onClose={onClose}>
        <LoadingState />
    </Dialog>;
}
