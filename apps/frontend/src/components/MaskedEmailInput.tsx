import type { ComponentProps } from 'react'
import { MaskedEmailInput as UIMaskedEmailInput } from '@deskelio/ui'
import { useTranslation } from 'react-i18next'

type Props = Omit<ComponentProps<typeof UIMaskedEmailInput>, 'visibilityLabels'>;

export default function MaskedEmailInput(props: Props) {
    const { t } = useTranslation();
    return <UIMaskedEmailInput {...props} visibilityLabels={{ show: t('accountLinks.showEmail'), hide: t('accountLinks.hideEmail') }} />;
}
