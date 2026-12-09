import { useRef, useState, type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { hasFlag, UserFlags, usernameMinLength, usernameMaxLength, usernamePattern } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { UserAPI } from '@/api/UserAPI'
import type { User } from '@/types/user'
import TextInput from '@/components/common/TextInput'
import DataColorPicker from '@/components/common/DataColorPicker'
import SettingsForm from '@/components/forms/SettingsForm'
import FormActionsSection from '@/components/forms/FormActionsSection'
import { getWallpaperUrl, maxWallpaperBytes } from '@/utils/wallpaper'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { useProfileImageColors } from './useProfileImageColors'
import { useGateway } from '@/hooks/useGateway'
import ProfilePreview from './ProfilePreview'

const valuesOf = (user: User) => ({
    username: user.username, displayName: user.displayName ?? '', avatar: user.avatar,
    banner: user.banner ?? null, bio: user.bio ?? '', pronouns: user.pronouns ?? '', primaryColor: user.primaryColor ?? '#5865f2'
});

function ProfileForm({ user }: { user: User }) {
    const { t } = useTranslation(['profile', 'translation']);
    const { getUser } = useAuth();
    const isOnline = useGateway((state) => state.status === 'ready' && state.user?.id === user.id);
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

        if (file.size > maxWallpaperBytes) {
            setError(translateError('WALLPAPER_TOO_LARGE'));
            return;
        }

        if (kind === 'avatar') {
            setAvatar(file);
            setRemoveAvatar(false);
        }
        else {
            setBanner(file);
            setRemoveBanner(false);
        }
        setError(null);
        setSaved(false);
    };
    const save = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending || !dirty) return;
        setPending(true);
        setError(null);
        setSaved(false);
        try {
            const { data } = await UserAPI.updateProfile({
                username: username.trim().toLowerCase(), displayName: displayName.trim() || null,
                bio: bio.trim() || null, pronouns: pronouns.trim() || null, primaryColor, removeAvatar, removeBanner
            }, avatar ?? undefined, banner ?? undefined);
            if (getUser()?.id !== user.id) return;
            const next = valuesOf(data);
            setBaseline(next);
            setUsername(next.username);
            setDisplayName(next.displayName);
            setBio(next.bio);
            setPronouns(next.pronouns);
            setPrimaryColor(next.primaryColor);
            setAvatar(null);
            setBanner(null);
            setRemoveAvatar(false);
            setRemoveBanner(false);
            setSaved(true);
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
                        onChange={(color) => { setPrimaryColor(color); setSaved(false); }} />
                    {(['avatar', 'banner'] as const).map((kind) => <input key={kind} ref={kind === 'avatar' ? avatarInput : bannerInput}
                        type='file' aria-label={t(kind === 'avatar' ? 'chooseAvatar' : 'chooseBanner')}
                        accept='image/jpeg,image/png,image/webp,image/gif' disabled={!verified || pending} className='hidden'
                        onChange={(event) => { chooseImage(kind, event.target.files?.[0]); event.target.value = ''; }} />)}
                    <TextInput id='profile-display-name' label={t('displayName')} value={displayName} autoComplete='nickname' minLength={2} maxLength={22}
                        onChange={(event) => { setDisplayName(event.target.value); setSaved(false); }} />
                    <TextInput id='profile-username' label={t('translation:common.username')} value={username} autoComplete='username'
                        autoCapitalize='none' autoCorrect='off' spellCheck={false} required pattern={usernamePattern}
                        minLength={usernameMinLength} maxLength={usernameMaxLength}
                        onChange={(event) => { setUsername(event.target.value.toLowerCase()); setSaved(false); }} />
                    <TextInput id='profile-pronouns' label={t('pronouns')} value={pronouns} maxLength={40}
                        placeholder={t('pronounsPlaceholder')} onChange={(event) => { setPronouns(event.target.value); setSaved(false); }} />
                    <div className='space-y-2'>
                        <label htmlFor='profile-bio' className='text-xs font-semibold text-theme-highlight'>{t('bio')}</label>
                        <textarea id='profile-bio' value={bio} rows={5} maxLength={500} placeholder={t('bioPlaceholder')}
                            aria-describedby='profile-bio-count' onChange={(event) => { setBio(event.target.value); setSaved(false); }}
                            className='w-full resize-y border border-theme-border/30 bg-theme-surface px-4 py-3 text-sm text-theme-text outline-none focus:border-theme-accent focus:ring-1 focus:ring-theme-accent/30' />
                        <p id='profile-bio-count' className='text-right text-xs tabular-nums text-theme-muted'>{bio.length}/500</p>
                    </div>
                </div>
                <ProfilePreview verified={verified} pending={pending}
                    user={{ ...user, isOnline, username: username.trim() || user.username, displayName: displayName.trim() || null,
                        bio: bio.trim() || null, pronouns: pronouns.trim() || null, primaryColor,
                        avatar: removeAvatar ? null : baseline.avatar, banner: removeBanner ? null : baseline.banner }}
                    avatar={{ file: avatar, onChoose: () => avatarInput.current?.click(),
                        onRemove: () => { setAvatar(null); setRemoveAvatar(!!baseline.avatar); setSaved(false); } }}
                    banner={{ file: banner, onChoose: () => bannerInput.current?.click(),
                        onRemove: () => { setBanner(null); setRemoveBanner(!!baseline.banner); setSaved(false); } }} />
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
