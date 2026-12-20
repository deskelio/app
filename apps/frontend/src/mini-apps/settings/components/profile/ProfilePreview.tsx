import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ImageCrop } from '@deskelio/shared'
import { LuPencil } from 'react-icons/lu'
import UserProfileCard, { type Profile } from '@/components/UserProfileCard'
import ProfileAvatar, { ProfileAvatarContent } from '@/components/profile/ProfileAvatar'
import ProfileBanner from '@/components/profile/ProfileBanner'
import ProfileImage from '@/components/profile/ProfileImage'
import { getWallpaperUrl } from '@/utils/wallpaper'
import ProfileImageMenu from './ProfileImageMenu'

interface ImageDraft {
    file: File | null;
    crop?: ImageCrop;
    onChoose: () => void;
    onRemove: () => void;
}

function EditableProfileImage({ kind, user, draft, verified, pending }: {
    kind: 'avatar' | 'banner'; user: Profile; draft: ImageDraft; verified: boolean; pending: boolean;
}) {
    const { t } = useTranslation('settings', { keyPrefix: 'profile' });
    const [menuAnchor, setMenuAnchor] = useState<DOMRect | null>(null);
    const closeMenu = useCallback(() => setMenuAnchor(null), []);
    const isBanner = kind === 'banner';
    const name = user.displayName || user.username;
    const source = getWallpaperUrl(user[kind] ?? null);
    const content = <>
        <button type='button' disabled={pending || (!verified && !draft.file && !source)} onClick={(event) => setMenuAnchor(event.currentTarget.getBoundingClientRect())}
            aria-haspopup='dialog' aria-expanded={!!menuAnchor} aria-label={t(isBanner ? 'chooseBanner' : 'chooseAvatar')}
            title={t(verified ? isBanner ? 'chooseBanner' : 'chooseAvatar' : 'verifiedImagesOnly')}
            className='group relative flex size-full cursor-pointer items-center justify-center overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-highlight disabled:cursor-not-allowed'>
            {isBanner ? <ProfileImage file={draft.file} crop={draft.crop} source={source} alt={t('banner')} className='size-full object-cover' />
                : <ProfileAvatarContent file={draft.file} crop={draft.crop} source={source} name={name} />}
            {(verified || draft.file || source) && <span className='absolute inset-0 flex items-center justify-center bg-black/30 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'>
                <LuPencil aria-hidden size={isBanner ? 22 : 20} />
            </span>}
        </button>
    </>;
    return <>
        {isBanner ? <ProfileBanner color={user.primaryColor ?? '#5865f2'} source={source}>{content}</ProfileBanner>
            : <ProfileAvatar name={name} source={source} isOnline={user.isOnline}>{content}</ProfileAvatar>}
        {menuAnchor && <ProfileImageMenu kind={kind} anchor={menuAnchor} canChange={verified && !pending}
            canRemove={!!(draft.file || source) && !pending} onChoose={draft.onChoose} onRemove={draft.onRemove} onClose={closeMenu} />}
    </>;
}

export default function ProfilePreview({ user, avatar, banner, verified, pending }: {
    user: Profile; avatar: ImageDraft; banner: ImageDraft; verified: boolean; pending: boolean;
}) {
    const { t } = useTranslation('settings', { keyPrefix: 'profile' });
    return <aside aria-label={t('preview')} className='order-first w-full min-w-0 max-w-[360px] space-y-3 xl:justify-self-center xl:sticky xl:top-0 xl:order-last'>
        <h2 className='text-xs font-semibold uppercase tracking-widest text-theme-muted'>{t('preview')}</h2>
        <UserProfileCard user={user} emptyBio={t('emptyBio')}
            banner={<EditableProfileImage kind='banner' user={user} draft={banner} verified={verified} pending={pending} />}
            avatar={<EditableProfileImage kind='avatar' user={user} draft={avatar} verified={verified} pending={pending} />} />
        <p className='text-xs text-theme-muted'>{t('avatarHelp')}</p>
        {!verified && <p className='text-xs text-theme-muted'>{t('bannerHelp')}</p>}
    </aside>;
}
