import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { hasFlag, UserFlags, usernameMinLength, usernameMaxLength, usernamePattern } from '@deskelio/shared'
import { AdminAPI, type AdminUserUpdate } from '../api/AdminAPI'
import Button from '@/components/common/Button'
import Checkbox from '@/components/common/Checkbox'
import TextInput from '@/components/common/TextInput'
import ScrambleText from '@/components/ScrambleText'
import { translateError } from '@/i18n'
import { useAuth } from '@/contexts/AuthContext'
import type { User } from '@/types/user'
import { getApiErrorCode } from '@/utils/api-error'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { useUnsavedChangesGuard } from '@/contexts/UnsavedChangesContext'

const flagsList = Object.entries(UserFlags) as [keyof typeof UserFlags, number][];

const UserEditor = ({
    user,
    onSaved,
    onCancel,
    onPendingChange,
    onDirtyChange,
}: {
    user: User;
    onSaved: (user: User) => void;
    onCancel: () => void;
    onPendingChange: (pending: boolean) => void;
    onDirtyChange: (dirty: boolean) => void;
}) => {
    const { t } = useTranslation(['admin', 'translation']);
    const { user: actor } = useAuth();
    const { requestLeave, withoutPrompt } = useUnsavedChangesGuard();
    const [username, setUsername] = useState(user.username);
    const [displayName, setDisplayName] = useState(user.displayName ?? '');
    const [flags, setFlags] = useState(user.flags);
    const [removeAvatar, setRemoveAvatar] = useState(false);
    const [removeBanner, setRemoveBanner] = useState(false);
    const [resetProfile, setResetProfile] = useState(false);
    const [isPending, setIsPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const normalizedDisplayName = displayName.trim() || null;
    const isDirty =
        username.trim() !== user.username ||
        normalizedDisplayName !== user.displayName ||
        flags !== user.flags || removeAvatar || removeBanner || resetProfile;
    useUnsavedChanges(isDirty);
    useEffect(() => {
        onDirtyChange(isDirty);
        return () => onDirtyChange(false);
    }, [isDirty, onDirtyChange]);
    const isSelf = String(actor?.id) === String(user.id);
    const removesOwnAccess = isSelf && (!hasFlag(flags, UserFlags.ADMIN) || hasFlag(flags, UserFlags.DISABLED));

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (isPending || !isDirty || removesOwnAccess) {
            return;
        }

        const payload: AdminUserUpdate = {};

        if (username.trim() !== user.username) {
            payload.username = username.trim().toLowerCase();
        }

        if (normalizedDisplayName !== user.displayName) {
            payload.displayName = normalizedDisplayName;
        }

        if (flags !== user.flags) {
            payload.flags = flags;
        }

        if (removeAvatar || resetProfile) payload.avatar = null;
        if (removeBanner || resetProfile) payload.banner = null;
        if (resetProfile) {
            payload.bio = null;
            payload.pronouns = null;
            payload.primaryColor = '#5865f2';
        }

        setIsPending(true);

        onPendingChange(true);

        setError(null);

        try {
            const { data } = await AdminAPI.updateUser(user.id, payload);

            withoutPrompt(() => onSaved(data));
        } catch (failure) {
            setError(getApiErrorCode(failure));
        } finally {
            setIsPending(false);

            onPendingChange(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} aria-busy={isPending} className='flex min-h-0 flex-1 flex-col'>
            <fieldset
                disabled={isPending}
                className='flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 disabled:opacity-60'
            >
                <p className='text-xs text-theme-muted'>ID: {user.id}</p>
                <div className='grid gap-3 sm:grid-cols-2'>
                    <TextInput
                        id='admin-username'
                        className='min-h-10 px-3 py-2 text-sm'
                        label={t('translation:common.username')}
                        value={username}
                        onChange={(event) => {
                            setUsername(event.target.value.toLowerCase());

                            setError(null);
                        }}
                        minLength={usernameMinLength}
                        maxLength={usernameMaxLength}
                        pattern={usernamePattern}
                        autoCapitalize='none'
                        autoCorrect='off'
                        spellCheck={false}
                        autoComplete='off'
                        required
                    />
                    <TextInput
                        id='admin-display-name'
                        className='min-h-10 px-3 py-2 text-sm'
                        label={t('admin.displayName')}
                        value={displayName}
                        onChange={(event) => {
                            setDisplayName(event.target.value);

                            setError(null);
                        }}
                        minLength={2}
                        maxLength={22}
                        autoComplete='off'
                    />
                </div>
                <fieldset className='flex min-w-0 flex-col gap-3 border border-theme-border/20 p-3'>
                    <legend className='px-2 text-xs uppercase tracking-[0.2em] text-theme-muted'>{t('admin.profileActions')}</legend>
                    <div className='flex flex-wrap gap-2'>
                        <Button type='button' disabled={!user.avatar || removeAvatar || resetProfile}
                            className='min-h-10 w-auto border border-theme-border/30 px-3 py-2 text-xs'
                            onClick={() => { setRemoveAvatar(true); setError(null); }}>{t('admin.removeAvatar')}</Button>
                        <Button type='button' disabled={!user.banner || removeBanner || resetProfile}
                            className='min-h-10 w-auto border border-theme-border/30 px-3 py-2 text-xs'
                            onClick={() => { setRemoveBanner(true); setError(null); }}>{t('admin.removeBanner')}</Button>
                        <Button type='button' className='min-h-10 w-auto border border-theme-border/30 px-3 py-2 text-xs'
                            onClick={() => {
                                setUsername(`temp${crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 18)}`);
                                setError(null);
                            }}>{t('admin.temporaryUsername')}</Button>
                        <Button type='button' disabled={resetProfile}
                            className='min-h-10 w-auto border border-red-400/40 px-3 py-2 text-xs text-red-400'
                            onClick={() => { setResetProfile(true); setDisplayName(''); setError(null); }}>{t('admin.resetProfile')}</Button>
                    </div>
                    {(removeAvatar || removeBanner || resetProfile) && <p role='status' className='text-xs text-theme-highlight'>{t('admin.profileChangesPending')}</p>}
                </fieldset>
                <fieldset className='grid min-w-0 gap-x-4 gap-y-1 border border-theme-border/20 px-3 pb-3 pt-1 sm:grid-cols-2'>
                    <legend className='px-2 text-xs uppercase tracking-[0.2em] text-theme-muted'>
                        {t('admin.flagsTitle')}
                    </legend>
                    {flagsList.filter(([, flag]) => !isSelf || (flag !== UserFlags.ADMIN && flag !== UserFlags.DISABLED)).map(([name, flag]) => (
                        <Checkbox
                            key={name}
                            className='min-h-10 w-full'
                            label={name === 'DISABLED' ? t('admin.disableAccount') : t(`admin.flags.${name}`)}
                            checked={hasFlag(flags, flag)}
                            onChange={(event) => {
                                setFlags((current) =>
                                    event.target.checked ? current | flag : current & ~flag,
                                );

                                setError(null);
                            }}
                        />
                    ))}
                    <p className='text-2xs text-theme-dim sm:col-span-2'>
                        {t('admin.flagValue', {
                            value: flags,
                        })}
                    </p>
                </fieldset>
                {hasFlag(flags, UserFlags.DISABLED) && <p className='text-xs text-theme-dim'>{t('admin.disableHelp')}</p>}
                {error && (
                    <p role='alert' className='border border-red-400/30 p-3 text-sm text-red-400'>
                        {translateError(error)}
                    </p>
                )}
            </fieldset>
            <div className='grid shrink-0 grid-cols-2 gap-3 border-t border-theme-border/20 bg-theme-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]'>
                <Button
                    type='submit'
                    disabled={isPending || !isDirty || removesOwnAccess}
                    className='min-h-10 border border-theme-accent bg-theme-accent px-3 py-2 text-xs text-theme-surface hover:bg-transparent hover:text-theme-highlight focus-visible:ring-theme-accent'
                >
                    <ScrambleText
                        text={t(isPending ? 'translation:common.saving' : 'translation:common.saveChanges')}
                    />
                </Button>
                <Button
                    type='button'
                    disabled={isPending}
                    onClick={() => requestLeave(onCancel, isDirty)}
                    className='min-h-10 border border-theme-border/30 bg-transparent px-3 py-2 text-xs text-theme-muted hover:border-theme-accent focus-visible:ring-theme-accent'
                >
                    {t('translation:common.cancel')}
                </Button>
            </div>
        </form>
    );
};

export default UserEditor;
