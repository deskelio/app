import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import RangeSlider from '@/components/common/RangeSlider'
import { motion, useReducedMotion } from 'motion/react'
import { LuImagePlus, LuTrash2, LuUndo2 } from 'react-icons/lu'

import {
    defaultUserPreferences,
    hasFlag,
    UserFlags,
    maxWallpaperBlur,
    homeWallpaperFields,
    type HomeWallpaperField,
} from '@deskelio/shared'

import SettingsForm from '@/components/forms/SettingsForm'
import FormActionsSection from '@/components/forms/FormActionsSection'

import { useThemePreview } from '@/contexts/ThemeContext'
import { useAuth } from '@/contexts/AuthContext'

import { maxWallpaperBytes } from '@/utils/wallpaper'
import { useWallpaperDraft } from '@/hooks/useWallpaperDraft'
import { UserAPI } from '@/api/UserAPI'
import ScrambleText from '@/components/ScrambleText'
import Dialog from '@/components/Dialog'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import VerifiedImagesNotice from './VerifiedImagesNotice'

const WallpaperPreviewImage = ({ source, label, blur }: { source: string; label: string; blur: number }) => {
    const [loaded, setLoaded] = useState(false);
    const reduceMotion = useReducedMotion();
    return (
        <motion.img
            src={source}
            alt={label}
            referrerPolicy='no-referrer'
            draggable={false}
            onLoad={() => setLoaded(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: !loaded ? 0 : reduceMotion ? 1 : [0, 1, 1, 0, 1, 0, 1] }}
            transition={{ duration: reduceMotion ? 0 : 0.27, times: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1] }}
            style={{ filter: `blur(${blur * 0.2}px)` }}
            className='absolute -inset-2 h-[calc(100%+1rem)] w-[calc(100%+1rem)] object-cover'
        />
    );
};

interface WallpaperSectionProps {
    field: HomeWallpaperField;
    label: string;
    imageSource: string | null;
    blur: number | undefined;
    canRemove: boolean;
    canCancel: boolean;
    onSelect: (file: File) => void;
    onRemove: () => void;
    onCancel: () => void;
}

const WallpaperSection = ({
    field,
    label,
    imageSource,
    blur,
    canRemove,
    canCancel,
    onSelect,
    onRemove,
    onCancel,
}: WallpaperSectionProps) => {
    const { t } = useTranslation();
    const fileInput = useRef<HTMLInputElement>(null);

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const selected = event.target.files?.[0];
        event.target.value = '';

        if (!selected || selected.size > maxWallpaperBytes) return;

        onSelect(selected);
    };

    return (
        <div
            className='relative flex min-w-0 flex-col gap-3 border border-theme-border/30'
        >
            {(canCancel || canRemove) && (
                <div className='absolute right-2 top-2 z-10 flex items-center justify-between gap-4 bg-theme-deep/80'>
                    <div className='flex shrink-0 gap-1'>
                        {canCancel && (
                            <button
                                type='button'
                                onClick={onCancel}
                                aria-label={t('common.cancel')}
                                title={t('common.cancel')}
                                className='flex size-9 cursor-pointer items-center justify-center text-theme-muted hover:text-theme-highlight'
                            >
                                <LuUndo2 aria-hidden size={16} />
                            </button>
                        )}
                        {canRemove && (
                            <button
                                type='button'
                                onClick={onRemove}
                                aria-label={t('homeSettings.removeWallpaper')}
                                title={t('homeSettings.removeWallpaper')}
                                className='flex size-9 cursor-pointer items-center justify-center text-theme-muted hover:text-red-400'
                            >
                                <LuTrash2 aria-hidden size={16} />
                            </button>
                        )}
                    </div>
                </div>
            )}

            <div
                className='flex aspect-video w-full items-center justify-center overflow-hidden'
            >
                <button
                    type='button'
                    onClick={() => fileInput.current?.click()}
                    aria-label={`${label} — ${t('homeSettings.uploadImage')}`}
                    className='relative h-full w-full shrink-0 cursor-pointer overflow-hidden bg-theme-page transition-colors hover:border-theme-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-theme-accent'
                >
                    {imageSource && (
                        <WallpaperPreviewImage
                            key={imageSource}
                            source={imageSource}
                            label={label}
                            blur={blur ?? 0}
                        />
                    )}
                    <div aria-hidden className='pointer-events-none absolute inset-0 bg-black/15'>
                        {!imageSource && (
                            <LuImagePlus
                                className='absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-theme-muted/60'
                                size={24}
                            />
                        )}
                    </div>
                </button>
            </div>
            <input
                ref={fileInput}
                id={`wallpaper-${field}`}
                name={field}
                type='file'
                accept='image/jpeg,image/png,image/webp,image/gif'
                className='hidden'
                onChange={handleChange}
            />
        </div>
    );
};

interface BlurSectionProps {
    blur: number | undefined;
    onChange: (blur: number) => void;
}

const BlurSection = ({ blur, onChange }: BlurSectionProps) => {
    const { t } = useTranslation();

    return (
        <RangeSlider
            id='home-wallpaper-blur'
            label={<ScrambleText text={t('homeSettings.blur')} />}
            min={0}
            max={maxWallpaperBlur}
            step={1}
            value={blur ?? 0}
            valueLabel={`${(((blur ?? 0) * 100) / maxWallpaperBlur).toFixed(2)} %`}
            onChange={onChange}
        />
    );
};

export const HomeSettingsForm = ({ onClose }: { onClose: () => void }) => {
    const { user, getUser } = useAuth();
    const { t } = useTranslation();

    const verified = !!user && hasFlag(user.flags, UserFlags.VERIFIED);
    const savedPreferences = user?.preferences ?? defaultUserPreferences;
    const wallpapers = useWallpaperDraft(savedPreferences);
    const hasImages = !!wallpapers.source('homeWallpaper');

    const [dynamicTheme, setDynamicTheme] = useState(user?.preferences.themeFromWallpaper);
    const [blur, setBlur] = useState(user?.preferences.homeWallpaperBlur);
    const [isPending, setIsPending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useThemePreview({
        ...wallpapers.values,
        wallpaperPreviewUrl: verified ? wallpapers.source('homeWallpaper') : null,
        themeFromWallpaper: verified && dynamicTheme,
    });

    const isDirty =
        wallpapers.dirty ||
        blur !== user?.preferences.homeWallpaperBlur ||
        dynamicTheme !== user?.preferences.themeFromWallpaper;

    const defaultWallpaper =
        homeWallpaperFields.every(
            (field) => !wallpapers.files[field] && wallpapers.values[field] === defaultUserPreferences[field],
        ) &&
        blur === defaultUserPreferences.homeWallpaperBlur &&
        (!hasImages || dynamicTheme === defaultUserPreferences.themeFromWallpaper);

    const savedWallpaper =
        homeWallpaperFields.some((field) => savedPreferences[field] !== defaultUserPreferences[field]) ||
        savedPreferences.homeWallpaperBlur !== defaultUserPreferences.homeWallpaperBlur ||
        (homeWallpaperFields.some((field) => !!savedPreferences[field]) &&
            savedPreferences.themeFromWallpaper !== defaultUserPreferences.themeFromWallpaper);
    const canRestoreDefaults = savedWallpaper && !defaultWallpaper;

    const cancelChanges = () => {
        setError(null);
        const preferences = user?.preferences ?? defaultUserPreferences;

        wallpapers.reset(preferences);
        setDynamicTheme(preferences.themeFromWallpaper);
        setBlur(preferences.homeWallpaperBlur);
    };

    const restoreDefaults = () => {
        wallpapers.reset(defaultUserPreferences);
        setDynamicTheme(defaultUserPreferences.themeFromWallpaper);
        setBlur(defaultUserPreferences.homeWallpaperBlur);
    };

    const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (isPending || !isDirty || !verified) return;

        setIsPending(true);
        setError(null);

        try {
            const { data } = await UserAPI.updatePreferences(
                {
                    ...wallpapers.values,
                    homeWallpaperBlur: blur,
                    themeFromWallpaper: dynamicTheme,
                },
                wallpapers.files,
            );

            const current = getUser();
            if (!user || current?.id !== user?.id) return;

            wallpapers.reset(data);
            onClose();
        } catch (failure) {
            setError(translateError(getApiErrorCode(failure)));
        } finally {
            setIsPending(false);
        }
    };

    if (!verified) {
        return <Dialog title={t('homeSettings.wallpaper')} isPending={false} onClose={onClose}>
        <div className='p-5'><VerifiedImagesNotice /></div>
    </Dialog>;
    }

    const form = (
        <SettingsForm onSubmit={handleSubmit} isPending={isPending}>
            <div className='grid gap-4'>
                {homeWallpaperFields.map((field) => (
                    <WallpaperSection
                        key={field}
                        field={field}
                        label={t('homeSettings.wallpaper')}
                        imageSource={wallpapers.source(field)}
                        blur={blur}
                        canRemove={!!wallpapers.source(field)}
                        canCancel={!!wallpapers.files[field]}
                        onSelect={(file) => wallpapers.select(field, file)}
                        onRemove={() => wallpapers.remove(field)}
                        onCancel={() => wallpapers.cancel(field)}
                    />
                ))}
            </div>

            {hasImages && <BlurSection blur={blur} onChange={setBlur} />}

            {error && (
                <p role='alert' className='text-xs text-red-400'>
                    {error}
                </p>
            )}
            <FormActionsSection
                isPending={isPending}
                isDirty={isDirty}
                canRestoreDefaults={canRestoreDefaults}
                onCancel={cancelChanges}
                onRestoreDefaults={restoreDefaults}
            />
        </SettingsForm>
    );

    return (
        <Dialog title={t('homeSettings.wallpaper')} isPending={isPending} hasUnsavedChanges={isDirty} onClose={onClose}>
            <div className='p-4 sm:p-6'>{form}</div>
        </Dialog>
    );
};
