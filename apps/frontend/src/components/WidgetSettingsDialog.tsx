import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LuBox, LuTrash2 } from 'react-icons/lu'
import { hasFlag, UserFlags, areHomeWidgetsWithinLimits, getHomeWidgetKind, homeWidgetsLimit, isTimeZone, widgetImageFields, widgetImageFits, type HomeWidget, type HomeWidgetId, type WidgetImageFit } from '@deskelio/shared'
import { getWidgetDefinition, type WidgetAddition } from '@/utils/widgets'
import { UserAPI } from '@/api/UserAPI'
import { useAuth } from '@/contexts/AuthContext'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { getWallpaperUrl, maxWallpaperBytes } from '@/utils/wallpaper'
import Button from '@/components/common/Button'
import SettingsForm from '@/components/forms/SettingsForm'
import FormActionsSection from '@/components/forms/FormActionsSection'
import Dialog from './Dialog'
import HomeWidgets from './HomeWidgets'
import WeatherLocationPicker from './WeatherLocationPicker'
import TimeZonePicker from './TimeZonePicker'
import VerifiedImagesNotice from './VerifiedImagesNotice'

type WidgetDraft = HomeWidget & { file?: File };
const button = 'w-auto min-h-10 border border-theme-border/40 px-3 py-1 text-xs text-theme-highlight hover:border-theme-accent focus-visible:ring-2 focus-visible:ring-theme-accent';

const WidgetImagePreview = ({ file, image, fit, alt }: { file?: File; image: string | null; fit: WidgetImageFit; alt: string }) => {
    const imageRef = useRef<HTMLImageElement>(null);
    useEffect(() => {
        const element = imageRef.current;
        if (!element) return;
        const objectUrl = file ? URL.createObjectURL(file) : null;
        const source = objectUrl ?? image;
        element.hidden = !source;
        if (source) {
            element.src = source;
        }
        else {
            element.removeAttribute('src');
        }
        return () => {
            element.removeAttribute('src');
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [file, image]);
    return <img ref={imageRef} alt={alt} style={{ objectFit: fit }}
        className='h-36 w-full max-w-full border border-theme-border/30 bg-theme-surface/90' />;
};

const WidgetSettingsDialog = ({ onClose, initialWidgetId, addition }: { onClose: () => void; initialWidgetId?: HomeWidgetId | null; addition?: WidgetAddition | null }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [original] = useState(() => user?.preferences.homeWidgets ?? []);
    const [draft, setDraft] = useState<WidgetDraft[]>(() => addition ? [...original, addition.widget] : original);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const focusWidget = useRef<HomeWidgetId | null>(initialWidgetId ?? null);
    useEffect(() => {
        if (!focusWidget.current) return;
        const element = document.getElementById(`edit-${focusWidget.current}`);
        element?.focus({ preventScroll: true });
        element?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        focusWidget.current = null;
    }, [draft]);
    const files = draft.flatMap((widget) => widget.file ? [widget.file] : []);
    const dirty = files.length > 0 || JSON.stringify(draft) !== JSON.stringify(original);
    const invalid = draft.some((widget) => {
        switch (getHomeWidgetKind(widget.id)) {
            case 'clock': return widget.timeZone !== undefined && !isTimeZone(widget.timeZone);
            case 'weather': return !widget.location;
            case 'image': return !widget.file && !widget.image;
            default: return !getHomeWidgetKind(widget.id);
        }
    }) || !areHomeWidgetsWithinLimits(draft);
    const canSave = dirty && !invalid && draft.length <= homeWidgetsLimit && files.length <= widgetImageFields.length;

    const change = (id: HomeWidgetId, patch: Partial<WidgetDraft>) => {
        setError(null);
        setDraft((widgets) => widgets.map((widget) => widget.id === id ? { ...widget, ...patch } : widget));
    };

    const save = async (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (pending || !canSave) return;
        setPending(true);
        setError(null);
        try {
            const homeWidgets = draft.map(({ id, location, timeZone, file, image, imageFit }): HomeWidget => {
                const kind = getHomeWidgetKind(id);
                if (kind === 'weather') {
                    return { id, location };
                }

                if (kind === 'image') {
                    return { id, image: file ? null : image, imageFit };
                }
                return { id, ...(timeZone ? { timeZone } : {}) };
            });
            await UserAPI.updatePreferences({ homeWidgets, ...(addition ? { [addition.field]: addition.layout } : {}) }, undefined, files);
            onClose();
        } catch (failure) {
            setError(translateError(getApiErrorCode(failure)));
        } finally { setPending(false); }
    };

    const editedKind = initialWidgetId ? getHomeWidgetKind(initialWidgetId) : null;
    if (editedKind === 'image' && (!user || !hasFlag(user.flags, UserFlags.VERIFIED))) {
        return <Dialog title={t('home.image')} isPending={false} onClose={onClose}>
        <div className='p-5'><VerifiedImagesNotice /></div>
    </Dialog>;
    }
    return <Dialog title={editedKind ? t('home.editWidget', { name: getWidgetDefinition(editedKind)?.name() ?? editedKind }) : t('homeSettings.widgets')} isPending={pending} hasUnsavedChanges={dirty} onClose={onClose}>
        <div className='p-4 sm:p-6'>
            <SettingsForm onSubmit={save} isPending={pending}>
                <section className='flex min-w-0 flex-col gap-3'>
                    {!initialWidgetId && <h3 className='text-sm font-semibold'>{t('home.widgetInstalled')}</h3>}
                    {!initialWidgetId && !draft.length && <p className='text-xs text-theme-muted'>{t('home.widgetEmpty')}</p>}
                    <ul className='flex flex-col gap-4'>
                        {draft.filter((widget) => !initialWidgetId || widget.id === initialWidgetId).map((widget) => {
                            const kind = getHomeWidgetKind(widget.id)!;
                            const definition = getWidgetDefinition(kind);
                            const name = definition?.name() ?? kind;
                            const Icon = definition?.Icon ?? LuBox;
                            const number = draft.filter((item) => getHomeWidgetKind(item.id) === kind).findIndex(({ id }) => id === widget.id) + 1;
                            return <li key={widget.id} id={`edit-${widget.id}`} tabIndex={-1}
                                className='min-w-0 border border-theme-border/30 bg-theme-surface/30 focus-visible:outline-2 focus-visible:outline-theme-accent'>
                                <div className={`flex items-center justify-between gap-3 p-3 ${definition?.capabilities.configurable ? 'border-b border-theme-border/20' : ''}`}>
                                    <h4 className='flex items-center gap-2 text-sm text-theme-text'><Icon aria-hidden size={18} className='text-theme-highlight' />{name} {number}</h4>
                                    {!addition && <Button type='button' className={button} disabled={pending} aria-label={t('home.removeWidget', { name: `${name} ${number}` })}
                                        onClick={() => { setError(null); setDraft((widgets) => widgets.filter(({ id }) => id !== widget.id)); }}>
                                        <LuTrash2 aria-hidden size={14} />{t('home.widgetRemoveAction')}
                                    </Button>}
                                </div>
                                {definition?.capabilities.configurable && <div className='space-y-4 p-4'>
                                    {definition?.Component && <>
                                        <p className='text-xs text-theme-muted'>{definition.description()}</p>
                                        <div className='h-48'><HomeWidgets widget={widget} compact={false} editing preview hasWallpaper={false} /></div>
                                    </>}
                                    {kind === 'clock' && <>
                                        <TimeZonePicker value={widget.timeZone} disabled={pending} onChange={(timeZone) => change(widget.id, { timeZone })} />
                                        {(!widget.timeZone || isTimeZone(widget.timeZone)) && <div className='h-32'>
                                            <HomeWidgets widget={widget} compact={false} editing={false} hasWallpaper={false} />
                                        </div>}
                                    </>}
                                    
                                    {kind === 'weather' && (
                                        <WeatherLocationPicker
                                            key={widget.location?.name ?? 'empty'}
                                            value={widget.location ?? null}
                                            disabled={pending}
                                            onChange={(location) => change(widget.id, { location: location ?? undefined })}
                                        />
                                    )}
                                    
                                    {kind === 'image' && <>
                                        <WidgetImagePreview file={widget.file} image={getWallpaperUrl(widget.image ?? null)} fit={widget.imageFit ?? 'contain'} alt={name} />
                                        <label className='flex min-w-0 flex-col gap-2 text-xs text-theme-muted'>
                                            {t('home.widgetChooseImage')}
                                            <input type='file' accept='image/jpeg,image/png,image/webp,image/gif' disabled={pending} className='w-full min-w-0 text-xs'
                                                onChange={(event) => {
                                                    const file = event.target.files?.[0];
                                                    event.target.value = '';
                                                    if (!file) return;

                                                    if (file.size > maxWallpaperBytes) {
                                                        setError(translateError('WALLPAPER_TOO_LARGE'));
                                                        return;
                                                    }
                                                    change(widget.id, { file });
                                                }} />
                                        </label>
                                        {widget.file && <span className='block break-all text-xs text-theme-highlight'>{widget.file.name}</span>}
                                        <label className='flex flex-col gap-2 text-xs text-theme-muted'>
                                            {t('home.widgetImageFit')}
                                            <select className='min-h-11 border border-theme-border/30 bg-theme-surface px-3 text-theme-text' disabled={pending}
                                                value={widget.imageFit ?? 'contain'} onChange={(event) => change(widget.id, { imageFit: event.target.value as WidgetImageFit })}>
                                                {widgetImageFits.map((fit) => <option key={fit} value={fit}>{t(`home.widgetImageFits.${fit}`)}</option>)}
                                            </select>
                                        </label>
                                    </>}
                                </div>}
                            </li>;
                        })}
                    </ul>
                </section>
                {dirty && invalid && <p className='text-xs text-theme-muted'>{t('home.widgetIncomplete')}</p>}
                {files.length > widgetImageFields.length && <p role='alert' className='text-xs text-red-400'>{t('home.widgetUploadLimit', { count: widgetImageFields.length })}</p>}
                {error && <p role='alert' className='text-xs text-red-400'>{error}</p>}
                <FormActionsSection isPending={pending} isDirty={dirty} canSave={canSave} onCancel={() => {
                    if (addition) {
                        onClose();
                    } else {
                        setDraft(original);
                        setError(null);
                    }
                }} />
            </SettingsForm>
        </div>
    </Dialog>;
};

export default WidgetSettingsDialog;
