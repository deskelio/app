import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LuShieldAlert } from 'react-icons/lu'

export default function VerifiedImagesNotice() {
    const { t } = useTranslation();
    return <div className='flex items-start gap-3 border border-yellow-400/30 bg-yellow-400/5 p-4'>
        <LuShieldAlert aria-hidden size={20} className='shrink-0 text-yellow-400' />
        <div className='space-y-2'>
            <p className='text-xs leading-relaxed text-theme-muted'>{t('accountLinks.imagesRestricted')}</p>
            <Link to='/apps/settings/account' className='text-xs font-semibold text-yellow-400 underline'>{t('accountLinks.verify')}</Link>
        </div>
    </div>;
}
