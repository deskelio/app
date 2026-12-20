import type { ComponentProps } from 'react'
import { DataColorPicker as UIDataColorPicker } from '@deskelio/ui'
import { useTranslation } from 'react-i18next'

type Props = Omit<ComponentProps<typeof UIDataColorPicker>, 'labels'>;

export default function DataColorPicker(props: Props) {
    const { t } = useTranslation();
    return (
        <UIDataColorPicker {...props} labels={{
            saturationBrightness: t('colorPicker.saturationBrightness'),
            colorValue: (saturation, brightness) => t('colorPicker.colorValue', { saturation, brightness }),
            hue: t('colorPicker.hue'),
            choose: (color) => t('colorPicker.choose', { color }),
            hex: t('colorPicker.hex')
        }} />
    );
}
