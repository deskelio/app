import type { ComponentProps } from 'react'
import { PasswordInput as UIPasswordInput } from '@deskelio/ui'
import { useTranslation } from 'react-i18next'

type Props = Omit<ComponentProps<typeof UIPasswordInput>, 'visibilityLabels'>;

export default function PasswordInput(props: Props) {
    const { t } = useTranslation();
    return <UIPasswordInput {...props} visibilityLabels={{ show: t('common.showPassword'), hide: t('common.hidePassword') }} />;
}
