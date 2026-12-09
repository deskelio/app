import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { LuGrip, LuPlus, LuSearch, LuX } from 'react-icons/lu'
import { hasFlag, UserFlags, getHomeWidgetKind, homeWidgetsLimit, type HomeWidget, type HomeWidgetKind, type Language } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { canUseWidget, widgetDefinitions, widgetDragType } from '@/utils/widgets'
import { getAppDefinition } from '@/utils/mini-apps'
import TextInput from './common/TextInput'
import HomeWidgets from './HomeWidgets'
import VerifiedImagesNotice from './VerifiedImagesNotice'

export default function WidgetCatalog({ widgets, onClose, onAdd, onDragStart, onDragEnd }: {
    widgets: HomeWidget[];
    onClose: () => void;
    onAdd: (kind: HomeWidgetKind) => void;
    onDragStart: (kind: HomeWidgetKind) => void;
    onDragEnd: () => void;
}) {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const [query, setQuery] = useState('');
    const [group, setGroup] = useState('all');
    const [dragging, setDragging] = useState(false);
    const search = useRef<HTMLInputElement>(null);
    const dragPreview = useRef<HTMLElement | null>(null);
    useEffect(() => () => dragPreview.current?.remove(), []);
    useEffect(() => {
        const previous = document.activeElement;
        search.current?.focus();
        return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true }); };
    }, []);
    useEffect(() => {
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') { event.preventDefault(); onDragEnd(); onClose(); }
        };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [onClose, onDragEnd]);
    const verified = !!user && hasFlag(user.flags, UserFlags.VERIFIED);
    const available = widgetDefinitions.filter((definition) => !!user && !hasFlag(user.flags, UserFlags.DISABLED) && (definition.kind === 'image' || canUseWidget(definition, user)));
    const owners = [...new Set(available.flatMap(({ owner }) => owner ? [owner] : []))];
    const matches = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const results = available.filter((definition) => (group === 'all' || (group === 'system' ? !definition.owner : definition.owner === group)) &&
        matches(`${definition.name()} ${definition.description()}`).includes(matches(query)));

    return createPortal(<>
        <div className={`fixed inset-0 z-150 flex items-center justify-center bg-black/45 p-3 transition-opacity duration-150 sm:p-8 ${dragging ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
            onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <section role='dialog' aria-modal='false' aria-labelledby='widget-catalog-title'
            className='flex max-h-[85dvh] w-full max-w-5xl flex-col overflow-hidden border border-theme-border/40 bg-theme-surface font-mono text-theme-text shadow-2xl'>
            <header className='flex items-center justify-between gap-3 border-b border-theme-border/30 p-4'>
                <div><h2 id='widget-catalog-title' className='text-lg font-semibold'>{t('widgets.catalogTitle')}</h2>
                    <p className='mt-1 text-xs text-theme-muted'>{t('widgets.catalogHelp')}</p></div>
                <button type='button' onClick={onClose} aria-label={t('common.close')} className='flex size-10 shrink-0 items-center justify-center border border-theme-border/30'><LuX aria-hidden size={18} /></button>
            </header>
            <div className='grid gap-4 border-b border-theme-border/20 p-4 sm:grid-cols-[minmax(12rem,1fr)_auto] sm:items-end sm:px-6'>
                <TextInput ref={search} type='search' label={t('home.widgetSearch')} value={query} onChange={(event) => setQuery(event.target.value)} />
                <div className='flex flex-wrap gap-2' role='group' aria-label={t('home.widgetCategory')}>
                    {['all', 'system', ...owners].map((id) => <button key={id} type='button' aria-pressed={group === id}
                        onClick={() => setGroup(id)} className={`min-h-9 border px-3 text-xs ${group === id ? 'border-theme-accent text-theme-highlight' : 'border-theme-border/30 text-theme-muted'}`}>
                        {id === 'all' ? t('home.widgetCategories.all') : id === 'system' ? t('widgets.system') : (() => {
                            const app = getAppDefinition(id);
                            return app?.name[i18n.resolvedLanguage as Language] ?? app?.name.en ?? id;
                        })()}
                    </button>)}
                </div>
            </div>
            <div className='grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3'>
                {!verified && <div className='col-span-full'><VerifiedImagesNotice /></div>}
                {!results.length && <p role='status' className='flex items-center gap-2 text-xs text-theme-muted'><LuSearch aria-hidden size={16} />{t('home.widgetNoResults')}</p>}
                {results.map((definition) => {
                    const count = widgets.filter(({ id }) => getHomeWidgetKind(id) === definition.kind).length;
                    const locked = definition.kind === 'image' && !verified;
                    const full = locked || count >= definition.limit || widgets.length >= homeWidgetsLimit;
                    const Icon = definition.Icon;
                    return <article key={definition.kind} draggable={!full}
                        onDragStart={(event) => {
                            if (full) { event.preventDefault(); return; }
                            event.dataTransfer.setData(widgetDragType, definition.kind);
                            event.dataTransfer.effectAllowed = 'copy';
                            dragPreview.current?.remove();
                            const ghost = event.currentTarget.cloneNode(true) as HTMLElement;
                            Object.assign(ghost.style, { position: 'fixed', left: '-10000px', top: '0', width: '300px', opacity: '1', pointerEvents: 'none' });
                            ghost.classList.add('bg-theme-surface', 'text-theme-text', 'font-mono');
                            document.body.appendChild(ghost);
                            dragPreview.current = ghost;
                            event.dataTransfer.setDragImage(ghost, 150, 40);
                            setDragging(true);
                            onDragStart(definition.kind);
                        }}
                        onDragEnd={() => { dragPreview.current?.remove(); dragPreview.current = null; setDragging(false); onDragEnd(); }}
                        className={`flex min-w-0 flex-col gap-3 border border-theme-border/30 bg-theme-border/5 p-4 transition-colors ${full ? 'opacity-60' : 'cursor-grab active:cursor-grabbing hover:border-theme-accent/60 hover:bg-theme-accent/5'}`}>
                        <div className='flex items-center gap-2'><Icon aria-hidden size={18} className='text-theme-highlight' />
                            <h3 className='min-w-0 flex-1 text-sm font-semibold'>{definition.name()}</h3>
                            <span className='text-xs tabular-nums text-theme-muted'>{count}/{definition.limit}</span><LuGrip aria-hidden size={16} /></div>
                        <div className={`pointer-events-none overflow-hidden border border-theme-border/20 bg-theme-border/5 ${definition.Component ? 'h-48' : 'h-32'}`} inert>
                            {definition.kind === 'weather' ? <div className='flex h-full flex-col items-center justify-center gap-2 text-theme-highlight'><Icon size={34} aria-hidden /><span className='text-2xl'>18°</span><span className='text-xs text-theme-muted'>{t('weather.cityPlaceholder')}</span></div>
                                : definition.kind === 'image' ? <div className='flex h-full items-center justify-center bg-linear-to-br from-theme-accent/20 to-theme-border/10'><Icon size={42} aria-hidden className='text-theme-highlight' /></div>
                                    : <HomeWidgets widget={{ id: definition.kind }} compact={false} editing preview hasWallpaper={false} />}
                        </div>
                        <p className='flex-1 text-xs leading-relaxed text-theme-muted'>{definition.description()}</p>
                        <button type='button' draggable={false} disabled={full} onClick={() => onAdd(definition.kind)}
                            className='flex min-h-10 w-full items-center justify-center gap-2 border border-theme-border/40 text-xs text-theme-highlight disabled:cursor-not-allowed'>
                            <LuPlus aria-hidden size={14} />{t(locked ? 'accountLinks.verifyToUnlock' : full ? 'home.widgetLimitReached' : 'home.widgetAddAction')}
                        </button>
                    </article>;
                })}
            </div>
        </section>
        </div>
        {dragging && <p role='status' className='pointer-events-none fixed bottom-6 left-1/2 z-150 -translate-x-1/2 border border-theme-accent/40 bg-theme-surface px-4 py-3 font-mono text-sm text-theme-highlight shadow-lg'>{t('widgets.dropHelp')}</p>}
    </>, document.body);
}
