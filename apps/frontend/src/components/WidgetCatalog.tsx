import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { LuSearch, LuX } from 'react-icons/lu'
import { homeWidgetsLimit, type HomeWidget, type HomeWidgetKind } from '@deskelio/shared'
import { useWidgetCatalog } from '@/hooks/useWidgetCatalog'
import { useWidgetCatalogDrag } from '@/hooks/useWidgetCatalogDrag'
import { useOverlayDismiss } from '@/hooks/useOverlayDismiss'
import { useOverlayFocus } from '@/hooks/useOverlayFocus'
import WidgetCatalogItem from './widgets/WidgetCatalogItem'
import VerifiedImagesNotice from './VerifiedImagesNotice'

export default function WidgetCatalog({ widgets, onClose, onAdd, onDragStart, onDragEnd }: {
    widgets: HomeWidget[];
    onClose: () => void;
    onAdd: (kind: HomeWidgetKind) => void;
    onDragStart: (kind: HomeWidgetKind) => void;
    onDragEnd: () => void;
}) {
    const { t } = useTranslation();
    const titleId = useId();
    const layerRef = useRef<HTMLElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const { query, setQuery, group, setGroup, verified, categories, results } = useWidgetCatalog(widgets);
    const { dragging, startDrag, endDrag } = useWidgetCatalogDrag(onDragStart, onDragEnd);
    const close = () => { endDrag(); onClose(); };
    const focus = useOverlayFocus({
        layerRef, trap: true,
        initialFocus: () => window.matchMedia('(pointer: fine)').matches ? searchRef.current : layerRef.current,
    });
    useOverlayDismiss({ layerRef, onDismiss: close, outside: !dragging });

    return createPortal(<>
        <div className={`fixed inset-0 z-150 flex items-end justify-center bg-black/45 p-2 transition-opacity duration-150 sm:items-center sm:p-6 ${dragging ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
            <section ref={layerRef} role='dialog' aria-modal='true' aria-labelledby={titleId} tabIndex={-1} onKeyDown={focus.onKeyDown}
                className='flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden border border-theme-border/40 bg-theme-surface font-mono text-theme-text shadow-2xl outline-none'>
                <header className='flex shrink-0 items-center gap-3 border-b border-theme-border/30 px-3 py-2 sm:px-4'>
                    <h2 id={titleId} className='min-w-0 flex-1 text-sm font-semibold'>{t('widgets.catalogTitle')}</h2>
                    <span className='shrink-0 text-xs tabular-nums text-theme-muted'>{widgets.length}/{homeWidgetsLimit}</span>
                    <button type='button' onClick={close} aria-label={t('common.close')}
                        className='flex size-11 shrink-0 items-center justify-center text-theme-muted hover:text-theme-highlight focus-visible:outline-2 focus-visible:outline-theme-accent'>
                        <LuX aria-hidden size={18} />
                    </button>
                </header>
                <div className='shrink-0 space-y-2 border-b border-theme-border/20 p-3 sm:px-4'>
                    <label className='flex min-h-11 items-center gap-2 border border-theme-border/30 px-3 focus-within:border-theme-accent'>
                        <LuSearch aria-hidden size={16} className='shrink-0 text-theme-muted' />
                        <span className='sr-only'>{t('home.widgetSearch')}</span>
                        <input ref={searchRef} type='search' value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('home.widgetSearch')}
                            className='min-w-0 flex-1 bg-transparent py-2 text-base text-theme-text outline-none placeholder:text-theme-muted sm:text-sm' />
                    </label>
                    <div className='flex gap-1 overflow-x-auto [scrollbar-width:none]' role='group' aria-label={t('home.widgetCategory')}>
                        {categories.map(({ id, label }) => <button key={id} type='button' aria-pressed={group === id}
                            onClick={() => setGroup(id)} className={`min-h-11 shrink-0 border px-3 text-xs focus-visible:outline-2 focus-visible:outline-theme-accent ${group === id ? 'border-theme-accent bg-theme-accent/10 text-theme-highlight' : 'border-transparent text-theme-muted hover:border-theme-border/30'}`}>
                            {label}
                        </button>)}
                    </div>
                </div>
                <div className='min-h-0 overflow-y-auto overscroll-contain p-2 sm:p-3'>
                    {!verified && <div className='mb-2'><VerifiedImagesNotice /></div>}
                    {!results.length && <p role='status' className='p-4 text-center text-xs text-theme-muted'>{t('home.widgetNoResults')}</p>}
                    <div className='space-y-2'>
                        {results.map(({ definition, count, locked, disabled }) => <WidgetCatalogItem key={definition.kind}
                            definition={definition} count={count} locked={locked} disabled={disabled} onAdd={onAdd}
                            onDragStart={(event) => startDrag(event, definition.kind, disabled)} onDragEnd={endDrag} />)}
                    </div>
                </div>
                <p className='hidden shrink-0 border-t border-theme-border/20 px-4 py-2 text-[10px] text-theme-muted sm:block'>{t('widgets.catalogHelp')}</p>
            </section>
        </div>
        {dragging && <p role='status' className='pointer-events-none fixed bottom-6 left-1/2 z-150 -translate-x-1/2 border border-theme-accent/40 bg-theme-surface px-4 py-3 font-mono text-sm text-theme-highlight shadow-lg'>{t('widgets.dropHelp')}</p>}
    </>, document.body);
}
