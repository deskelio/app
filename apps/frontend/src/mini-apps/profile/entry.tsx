import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { hasFlag, UserFlags, normalizeUsername, usernameMinLength, usernameMaxLength, usernamePattern } from '@deskelio/shared'
import { LuPencil, LuTrash2 } from 'react-icons/lu'
import { useAuth } from '@/contexts/AuthContext'
import { UserAPI } from '@/api/UserAPI'
import type { User } from '@/types/user'
import Button from '@/components/common/Button'
import UserBadges from '@/components/UserBadges'
import TextInput from '@/components/common/TextInput'
import DataColorPicker from '@/components/common/DataColorPicker'
import SettingsForm from '@/components/forms/SettingsForm'
import FormActionsSection from '@/components/forms/FormActionsSection'
import { getWallpaperUrl, maxWallpaperBytes } from '@/utils/wallpaper'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { useProfileImageColors } from './useProfileImageColors'
import { profilePalette } from '@/utils/profile'

function ProfileImage({ file, source, alt, className }: { file: File | null; source: string | null; alt: string; className: string }) {
    const image = useRef<HTMLImageElement>(null);
    useEffect(() => {
        const element = image.current;
        if (!element) return;
        const objectUrl = file ? URL.createObjectURL(file) : null;
        const url = objectUrl ?? source;
        if (url) element.src = url;
        else element.removeAttribute('src');
        return () => { element.removeAttribute('src'); if (objectUrl) URL.revokeObjectURL(objectUrl); };
    }, [file, source]);
    return <img ref={image} alt={alt} hidden={!file && !source} className={className} />;
}

const valuesOf = (user: User) => ({
    username: user.username, displayName: user.displayName ?? '', avatar: user.avatar,
    banner: user.banner ?? null, bio: user.bio ?? '', pronouns: user.pronouns ?? '', primaryColor: user.primaryColor ?? '#5865f2'
});

function ProfileForm({ user }: { user: User }) {
    const { t, i18n } = useTranslation(['profile', 'translation']);
    const { getUser } = useAuth();
    const [baseline, setBaseline] = useState(() => valuesOf(user));
    const [username, setUsername] = useState(baseline.username);
    const [displayName, setDisplayName] = useState(baseline.displayName);
    const [bio, setBio] = useState(baseline.bio);
    const [pronouns, setPronouns] = useState(baseline.pronouns);
    const [primaryColor, setPrimaryColor] = useState(baseline.primaryColor);
    const [avatar, setAvatar] = useState<File | null>(null);
    const [banner, setBanner] = useState<File | null>(null);
    const [removeAvatar, setRemoveAvatar] = useState(false);
    const [removeBanner, setRemoveBanner] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const avatarInput = useRef<HTMLInputElement>(null);
    const bannerInput = useRef<HTMLInputElement>(null);
    const verified = hasFlag(user.flags, UserFlags.VERIFIED);
    const dirty = username.trim() !== baseline.username || displayName.trim() !== baseline.displayName ||
        bio.trim() !== baseline.bio || pronouns.trim() !== baseline.pronouns || primaryColor !== baseline.primaryColor || !!avatar || !!banner || removeAvatar || removeBanner;
    const name = displayName.trim() || username.trim() || user.username;
    const avatarSource = removeAvatar ? null : getWallpaperUrl(baseline.avatar);
    const bannerSource = removeBanner ? null : getWallpaperUrl(baseline.banner);
    const avatarColors = useProfileImageColors(avatar, avatarSource, 3);
    const bannerColors = useProfileImageColors(banner, bannerSource, 2);
    const cancel = () => {
        setUsername(baseline.username); setDisplayName(baseline.displayName); setBio(baseline.bio); setPronouns(baseline.pronouns);
        setPrimaryColor(baseline.primaryColor);
        setAvatar(null); setBanner(null); setRemoveAvatar(false); setRemoveBanner(false); setError(null); setSaved(false);
    };
    const chooseImage = (kind: 'avatar' | 'banner', file: File | undefined) => {
        if (!file || !verified) return;
        if (file.size > maxWallpaperBytes) { setError(translateError('WALLPAPER_TOO_LARGE')); return; }
        if (kind === 'avatar') { setAvatar(file); setRemoveAvatar(false); }
        else { setBanner(file); setRemoveBanner(false); }
        setError(null); setSaved(false);
    };
    const save = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending || !dirty) return;
        setPending(true); setError(null); setSaved(false);
        try {
            const { data } = await UserAPI.updateProfile({
                username: normalizeUsername(username.trim()), displayName: displayName.trim() || null,
                bio: bio.trim() || null, pronouns: pronouns.trim() || null, primaryColor, removeAvatar, removeBanner
            }, avatar ?? undefined, banner ?? undefined);
            if (getUser()?.id !== user.id) return;
            const next = valuesOf(data);
            setBaseline(next); setUsername(next.username); setDisplayName(next.displayName); setBio(next.bio); setPronouns(next.pronouns);
            setPrimaryColor(next.primaryColor);
            setAvatar(null); setBanner(null); setRemoveAvatar(false); setRemoveBanner(false); setSaved(true);
        } catch (failure) { setError(translateError(getApiErrorCode(failure))); }
        finally { setPending(false); }
    };

    return <div className='min-h-full text-theme-text'>
        <div className='mx-auto flex w-full max-w-5xl flex-col gap-6 p-5 sm:p-8'>
        <header><h1 className='text-xl font-semibold'>{t('title')}</h1></header>
        <SettingsForm onSubmit={save} isPending={pending}>
            <div className='grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]'>
                <div className='flex min-w-0 flex-col gap-6'>
                    <DataColorPicker id='profile-color' label={t('profileColor')} value={primaryColor} disabled={pending}
                        suggestions={[{ label: t('avatar'), colors: avatarColors }, { label: t('banner'), colors: bannerColors }]}
                        onChange={color => { setPrimaryColor(color); setSaved(false); }} />
                    {(['avatar', 'banner'] as const).map(kind => <input key={kind} ref={kind === 'avatar' ? avatarInput : bannerInput}
                        type='file' aria-label={t(kind === 'avatar' ? 'chooseAvatar' : 'chooseBanner')}
                        accept='image/jpeg,image/png,image/webp,image/gif' disabled={!verified || pending} className='hidden'
                        onChange={event => { chooseImage(kind, event.target.files?.[0]); event.target.value = ''; }} />)}
                    <TextInput id='profile-display-name' label={t('displayName')} value={displayName} autoComplete='nickname' minLength={2} maxLength={22}
                        onChange={event => { setDisplayName(event.target.value); setSaved(false); }} />
                    <TextInput id='profile-username' label={t('translation:common.username')} value={username} autoComplete='username'
                        autoCapitalize='none' autoCorrect='off' spellCheck={false} required pattern={usernamePattern}
                        minLength={usernameMinLength} maxLength={usernameMaxLength}
                        onChange={event => { setUsername(normalizeUsername(event.target.value)); setSaved(false); }} />
                    <TextInput id='profile-pronouns' label={t('pronouns')} value={pronouns} maxLength={40}
                        placeholder={t('pronounsPlaceholder')} onChange={event => { setPronouns(event.target.value); setSaved(false); }} />
                    <div className='space-y-2'>
                        <label htmlFor='profile-bio' className='text-xs font-semibold text-theme-highlight'>{t('bio')}</label>
                        <textarea id='profile-bio' value={bio} rows={5} maxLength={500} placeholder={t('bioPlaceholder')}
                            aria-describedby='profile-bio-count' onChange={event => { setBio(event.target.value); setSaved(false); }}
                            className='w-full resize-y border border-theme-border/30 bg-theme-surface px-4 py-3 text-sm text-theme-text outline-none focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30' />
                        <p id='profile-bio-count' className='text-right text-xs tabular-nums text-theme-muted'>{bio.length}/500</p>
                    </div>
                </div>
                <aside aria-label={t('preview')} className='order-first min-w-0 space-y-3 lg:sticky lg:top-0 lg:order-last'>
                    <h2 className='text-xs font-semibold uppercase tracking-widest text-theme-muted'>{t('preview')}</h2>
                    <article className='overflow-hidden border border-theme-border/40 bg-theme-surface text-theme-text shadow-lg' style={profilePalette(primaryColor)}>
                        <div className='relative h-32' style={{ backgroundColor: primaryColor }}>
                            <button type='button' disabled={!verified || pending} onClick={() => bannerInput.current?.click()}
                                aria-label={t('chooseBanner')} title={t(verified ? 'chooseBanner' : 'verifiedImagesOnly')}
                                className='group absolute inset-0 size-full cursor-pointer overflow-hidden text-white outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-highlight disabled:cursor-not-allowed'>
                                <ProfileImage file={banner} source={bannerSource} alt={t('banner')} className='size-full object-cover' />
                                {verified && <span className='absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'>
                                    <LuPencil aria-hidden size={22} />
                                </span>}
                            </button>
                            {(banner || (baseline.banner && !removeBanner)) && <Button type='button' disabled={pending}
                                aria-label={t('removeBanner')} title={t('removeBanner')}
                                onClick={() => { setBanner(null); setRemoveBanner(!!baseline.banner); setSaved(false); }}
                                className='absolute right-2 top-2 size-8 w-8 border border-white/20 bg-black/70 p-0 text-white hover:bg-black/90'><LuTrash2 aria-hidden size={14} /></Button>}
                        </div>
                        <div className='relative px-5 pb-5'>
                            <div className='relative -mt-12 mb-3 size-24 border-[6px] border-theme-surface bg-theme-surface'>
                                <button type='button' disabled={!verified || pending} onClick={() => avatarInput.current?.click()}
                                    aria-label={t('chooseAvatar')} title={t(verified ? 'chooseAvatar' : 'verifiedImagesOnly')}
                                    className='group relative flex size-full cursor-pointer items-center justify-center overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-theme-highlight disabled:cursor-not-allowed'>
                                    <ProfileImage file={avatar} source={avatarSource} alt={name} className='size-full object-cover' />
                                    {!avatar && !avatarSource && <span className='flex size-full items-center justify-center bg-theme-accent/15 text-3xl font-semibold text-theme-highlight'>{name.slice(0, 1).toUpperCase()}</span>}
                                    {verified && <span className='absolute inset-0 flex items-center justify-center bg-black/30 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'>
                                        <LuPencil aria-hidden size={20} />
                                    </span>}
                                </button>
                                {(avatar || (baseline.avatar && !removeAvatar)) && <Button type='button' disabled={pending}
                                    aria-label={t('removeAvatar')} title={t('removeAvatar')}
                                    onClick={() => { setAvatar(null); setRemoveAvatar(!!baseline.avatar); setSaved(false); }}
                                    className='absolute right-0 top-0 size-6 w-6 border border-white/20 bg-black/70 p-0 text-white hover:bg-black/90'><LuTrash2 aria-hidden size={12} /></Button>}
                            </div>
                            <div className='space-y-1'>
                                <h2 className='break-words text-xl font-bold'>{name}</h2>
                                <p className='break-words text-sm text-theme-muted'>@{username.trim() || user.username}</p>
                                <UserBadges flags={user.flags} />
                                {pronouns.trim() && <p className='break-words text-xs text-theme-muted'>{pronouns.trim()}</p>}
                            </div>
                            <div className='mt-5 space-y-5 border border-theme-border/20 bg-theme-deep/60 p-4'>
                                <section className='space-y-2'><h3 className='text-xs font-bold uppercase tracking-wider'>{t('aboutMe')}</h3>
                                    <p className='whitespace-pre-wrap break-words text-sm leading-relaxed text-theme-muted'>{bio.trim() || t('emptyBio')}</p></section>
                                <section className='space-y-2 border-t border-theme-border/20 pt-4'><h3 className='text-xs font-bold uppercase tracking-wider'>{t('memberSince')}</h3>
                                    <p className='text-xs text-theme-muted'>{new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'long' }).format(new Date(user.createdAt))}</p></section>
                            </div>
                        </div>
                    </article>
                    <p className='text-xs text-theme-muted'>{t('avatarHelp')}</p>
                    {!verified && <p className='text-xs text-theme-muted'>{t('bannerHelp')}</p>}
                </aside>
            </div>
            {error && <p role='alert' className='text-xs text-red-400'>{error}</p>}
            {saved && <p role='status' className='text-xs text-theme-accent'>{t('saved')}</p>}
            <FormActionsSection isPending={pending} isDirty={dirty} onCancel={cancel} />
        </SettingsForm>
        </div>
    </div>;
}

export default function ProfileApp() {
    const { user } = useAuth();
    return user ? <div className='h-full overflow-y-auto'><ProfileForm key={user.id} user={user} /></div> : null;
}
