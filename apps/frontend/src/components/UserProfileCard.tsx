import { useTranslation } from 'react-i18next'
import type { User } from '@/types/user'
import UserBadges from '@/components/UserBadges'
import { getWallpaperUrl } from '@/utils/wallpaper'
import { profilePalette } from '@/utils/profile'

type Profile = Pick<User, 'username' | 'displayName' | 'avatar' | 'banner' | 'primaryColor' | 'bio' | 'pronouns' | 'flags' | 'createdAt'>;

export default function UserProfileCard({ user }: { user: Profile }) {
    const { t, i18n } = useTranslation();
    const name = user.displayName || user.username;
    const primaryColor = user.primaryColor ?? '#5865f2';
    const avatar = getWallpaperUrl(user.avatar);
    const banner = getWallpaperUrl(user.banner ?? null);
    const joined = new Date(user.createdAt);
    return <article className='overflow-hidden border border-theme-border/40 bg-theme-surface font-mono text-theme-text' style={profilePalette(primaryColor)}>
        <div className='h-32' style={{ backgroundColor: primaryColor }}>{banner && <img src={banner} alt={t('userProfile.banner')} className='size-full object-cover' />}</div>
        <div className='relative px-5 pb-5'>
            <div className='relative -mt-12 mb-3 flex size-24 items-center justify-center overflow-hidden border-[6px] border-theme-surface bg-theme-surface'>
                {avatar ? <img src={avatar} alt={name} className='size-full object-cover' /> : <span className='flex size-full items-center justify-center bg-theme-accent/15 text-3xl font-semibold text-theme-highlight'>{name.slice(0, 1).toUpperCase()}</span>}
            </div>
            <div className='space-y-1'>
                <h2 className='break-words text-xl font-bold'>{name}</h2>
                <p className='break-words text-sm text-theme-muted'>@{user.username}</p>
                <UserBadges flags={user.flags} />
                {user.pronouns && <p className='break-words text-xs text-theme-muted'>{user.pronouns}</p>}
            </div>
            <div className='mt-5 space-y-5 border border-theme-border/20 bg-theme-deep/60 p-4'>
                {user.bio && <section className='space-y-2'><h3 className='text-xs font-bold uppercase tracking-wider'>{t('userProfile.aboutMe')}</h3>
                    <p className='whitespace-pre-wrap break-words text-sm leading-relaxed text-theme-muted'>{user.bio}</p></section>}
                {Number.isFinite(joined.getTime()) && <section className={user.bio ? 'space-y-2 border-t border-theme-border/20 pt-4' : 'space-y-2'}>
                    <h3 className='text-xs font-bold uppercase tracking-wider'>{t('userProfile.memberSince')}</h3>
                    <p className='text-xs text-theme-muted'>{new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' }).format(joined)}</p>
                </section>}
            </div>
        </div>
    </article>;
}
