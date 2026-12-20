import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import ProfileImage from './ProfileImage'

export default function ProfileBanner({ color, source, children }: { color: string; source: string | null; children?: ReactNode }) {
    const { t } = useTranslation();
    return <div className='relative aspect-[5/2] w-full overflow-hidden' style={{ backgroundColor: color }}>
        {children ?? <ProfileImage source={source} alt={t('userProfile.banner')} className='block size-full object-cover' />}
    </div>;
}
