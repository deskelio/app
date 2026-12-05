import { useEffect, useLayoutEffect, useRef, useState, type SubmitEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LuClock3, LuCloudSun, LuImage, LuPlus, LuTrash2 } from 'react-icons/lu'
import { getHomeWidgetKind, homeWidgetsLimit, widgetImageFields, widgetImageFits, type HomeWidget, type HomeWidgetId, type HomeWidgetKind, type WidgetImageFit } from '@deskelio/shared'
import { UserAPI } from '@/api/UserAPI'
import { useAuth } from '@/contexts/AuthContext'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { getWallpaperUrl, maxWallpaperBytes } from '@/utils/wallpaper'
import Button from '@/components/common/Button'
import TextInput from '@/components/common/TextInput'
import SettingsForm from '@/components/forms/SettingsForm'
import FormActionsSection from '@/components/forms/FormActionsSection'
import Dialog from './Dialog'
import WeatherLocationPicker from './WeatherLocationPicker'

const catalog = [
    { kind: 'clock', category: 'utilities', Icon: LuClock3 },
    { kind: 'weather', category: 'utilities', Icon: LuCloudSun },
    { kind: 'image', category: 'media', Icon: LuImage }
] as const;
const categories = ['all', 'utilities', 'media'] as const;
type Category = (typeof categories)[number];
type WidgetDraft = HomeWidget & { file?: File };
const button = 'w-auto min-h-10 border border-theme-border/40 px-3 py-1 text-xs text-theme-highlight hover:border-theme-accent focus-visible:ring-2 focus-visible:ring-theme-accent';
const searchKey = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();

const newWidgetId = (kind: HomeWidgetKind): HomeWidgetId => {
    if (crypto.randomUUID) return `${kind}:${crypto.randomUUID()}`;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${kind}:${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const WidgetImagePreview = ({ file, image, fit, alt }: { file?: File; image: string | null; fit: WidgetImageFit; alt: string }) => {
    const imageRef = useRef<HTMLImageElement>(null);
    useEffect(() => {
        const element = imageRef.current;
        if (!element) return;
        const objectUrl = file ? URL.createObjectURL(file) : null;
        const source = objectUrl ?? image;
        element.hidden = !source;
        if (source) element.src = source;
        else element.removeAttribute('src');
        return () => {
            element.removeAttribute('src');
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [file, image]);
    return <img ref={imageRef} alt={alt} style={{ objectFit: fit }}
        className='h-24 w-40 max-w-full self-start border border-theme-border/30 bg-theme-surface/90' />;
};

const WidgetSettingsDialog = ({ onClose }: { onClose: () => void }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [original] = useState(() => user?.preferences.homeWidgets ?? []);
    const [draft, setDraft] = useState<WidgetDraft[]>(original);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<Category>('all');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const focusWidget = useRef<HomeWidgetId | null>(null);
    useLayoutEffect(() => {
        if (!focusWidget.current) return;
        document.getElementById(`edit-${focusWidget.current}`)?.focus();
        focusWidget.current = null;
    }, [draft]);
    const files = draft.flatMap((widget) => widget.file ? [widget.file] : []);
    const dirty = files.length > 0 || JSON.stringify(draft) !== JSON.stringify(original);
    const invalid = draft.some((widget) => {
        switch (getHomeWidgetKind(widget.id)) {
            case 'weather': return !widget.location;
            case 'image': return !widget.file && !widget.image;
            default: return false;
        }
    });
    const canSave = dirty && !invalid && files.length <= widgetImageFields.length;
    const results = catalog.filter(({ kind, category: group }) => (category === 'all' || category === group) &&
        searchKey(`${t(`home.${kind}`)} ${t(`home.widgetDescriptions.${kind}`)}`).includes(searchKey(query)));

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
            const homeWidgets = draft.map(({ id, location, file, image, imageFit }): HomeWidget => {
                const kind = getHomeWidgetKind(id);
                if (kind === 'weather') return { id, location };
                if (kind === 'image') return { id, image: file ? null : image, imageFit };
                return { id };
            });
            await UserAPI.updatePreferences({ homeWidgets }, undefined, files);
            onClose();
        } catch (failure) {
            setError(translateError(getApiErrorCode(failure)));
        } finally { setPending(false); }
    };

    return <Dialog title={t('homeSettings.widgets')} isPending={pending} onClose={onClose}>
        <div className='p-4 sm:p-6'>
            <SettingsForm onSubmit={save} isPending={pending}>
                <section className='flex flex-col gap-3'>
                    <TextInput type='search' label={t('home.widgetSearch')} value={query} onChange={(event) => setQuery(event.target.value)} />
                    <label className='flex flex-col gap-2 text-xs text-theme-muted'>
                        {t('home.widgetCategory')}
                        <select className='min-h-11 border border-theme-border/30 bg-theme-surface px-3 text-theme-text'
                            value={category} onChange={(event) => setCategory(event.target.value as Category)}>
                            {categories.map((id) => <option key={id} value={id}>{t(`home.widgetCategories.${id}`)}</option>)}
                        </select>
                    </label>
                    {!results.length && <p role='status' className='text-xs text-theme-muted'>{t('home.widgetNoResults')}</p>}
                    <ul className='grid gap-2 sm:grid-cols-2'>
                        {results.map(({ kind, Icon }) => <li key={kind} className='flex flex-col items-start gap-2 border border-theme-border/30 bg-theme-surface/40 p-3'>
                            <Icon aria-hidden size={18} className='text-theme-highlight' />
                            <h3 className='text-sm font-semibold'>{t(`home.${kind}`)}</h3>
                            <p className='flex-1 text-xs text-theme-muted'>{t(`home.widgetDescriptions.${kind}`)}</p>
                            <Button type='button' className={button} disabled={draft.length >= homeWidgetsLimit}
                                aria-label={t('home.addWidget', { name: t(`home.${kind}`) })}
                                onClick={() => {
                                    const id = newWidgetId(kind);
                                    focusWidget.current = id;
                                    setDraft((widgets) => widgets.length >= homeWidgetsLimit ? widgets : [...widgets, { id }]);
                                }}>
                                <LuPlus aria-hidden size={14} />{t('home.widgetAddAction')}
                            </Button>
                        </li>)}
                    </ul>
                    {draft.length >= homeWidgetsLimit && <p className='text-xs text-theme-muted'>{t('home.widgetLimit', { count: homeWidgetsLimit })}</p>}
                </section>
                {draft.length > 0 && <section className='flex min-w-0 flex-col gap-3'>
                    <h3 className='text-sm font-semibold'>{t('home.widgetInstalled')}</h3>
                    <ul className='flex flex-col gap-2'>
                        {draft.map((widget, index) => {
                            const kind = getHomeWidgetKind(widget.id)!;
                            const name = t(`home.${kind}`);
                            const image = kind === 'image' ? getWallpaperUrl(widget.image ?? null) : null;
                            return <li key={widget.id} id={`edit-${widget.id}`} tabIndex={-1}
                                className='flex min-w-0 flex-col gap-3 border border-theme-border/30 p-3 focus-visible:outline-2 focus-visible:outline-theme-accent'>
                                <div className='flex items-center justify-between gap-3'>
                                    <h4 className='text-sm text-theme-text'>{index + 1}. {name}</h4>
                                    <Button type='button' className={button} aria-label={t('home.removeWidget', { name })}
                                        onClick={() => setDraft((widgets) => widgets.filter(({ id }) => id !== widget.id))}>
                                        <LuTrash2 aria-hidden size={14} />{t('home.widgetRemoveAction')}
                                    </Button>
                                </div>
                                {kind === 'weather' && <WeatherLocationPicker value={widget.location ?? null} disabled={pending}
                                    onChange={(location) => change(widget.id, { location: location ?? undefined })} />}
                                {kind === 'image' && <>
                                    <WidgetImagePreview file={widget.file} image={image} fit={widget.imageFit ?? 'contain'} alt={name} />
                                    <label className='flex min-w-0 flex-col gap-2 text-xs text-theme-muted'>
                                        {t('home.widgetChooseImage')}
                                        <input type='file' accept='image/jpeg,image/png,image/webp,image/gif' className='w-full min-w-0 text-xs'
                                            onChange={(event) => {
                                                const file = event.target.files?.[0];
                                                event.target.value = '';
                                                if (!file) return;
                                                if (file.size > maxWallpaperBytes) { setError(translateError('WALLPAPER_TOO_LARGE')); return; }
                                                change(widget.id, { file });
                                            }} />
                                    </label>
                                    {widget.file && <span className='break-all text-xs text-theme-highlight'>{widget.file.name}</span>}
                                    <label className='flex flex-col gap-2 text-xs text-theme-muted'>
                                        {t('home.widgetImageFit')}
                                        <select className='min-h-11 border border-theme-border/30 bg-theme-surface px-3 text-theme-text'
                                            value={widget.imageFit ?? 'contain'} onChange={(event) => change(widget.id, { imageFit: event.target.value as WidgetImageFit })}>
                                            {widgetImageFits.map((fit) => <option key={fit} value={fit}>{t(`home.widgetImageFits.${fit}`)}</option>)}
                                        </select>
                                    </label>
                                </>}
                            </li>;
                        })}
                    </ul>
                </section>}
                {dirty && invalid && <p className='text-xs text-theme-muted'>{t('home.widgetIncomplete')}</p>}
                {files.length > widgetImageFields.length && <p role='alert' className='text-xs text-red-400'>{t('home.widgetUploadLimit', { count: widgetImageFields.length })}</p>}
                {error && <p role='alert' className='text-xs text-red-400'>{error}</p>}
                <FormActionsSection isPending={pending} isDirty={dirty} canSave={canSave} onCancel={() => { setDraft(original); setError(null); }} />
            </SettingsForm>
        </div>
    </Dialog>;
};

export default WidgetSettingsDialog;
