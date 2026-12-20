import { useImperativeHandle, type Ref } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { tileSize } from '@/utils/layout'
import HomeGridControls from './HomeGridControls'
import HomeDragPreview from './HomeDragPreview'
import HomeGridTile from './HomeGridTile'
import HomeGridOverlay from './HomeGridOverlay'
import { useHomeGrid } from '@/hooks/useHomeGrid'
import type { HomeGridField, HomeWidgetId, HomeWidgetKind } from '@deskelio/shared'
import type { HomeGridSize } from '@/utils/layout'
import type { HomeContentProps, HomeSettingsSection } from '@/components/HomeContent'
import { widgetDragType, type WidgetAddition } from '@/utils/widgets'

export interface HomeGridHandle {
    addWidget: (kind: HomeWidgetKind) => void;
    clearCatalogPreview: () => void;
}

export type HomeGridProps = HomeContentProps & {
    field: HomeGridField;
    grid: HomeGridSize;
    height: number;
    dialogOpen: boolean;
    onOpenSettings: (section: HomeSettingsSection) => void;
    onEditWidget: (id: HomeWidgetId) => void;
    onConfigureWidget: (addition: WidgetAddition) => void;
    catalogOpen: boolean;
    catalogDragKind: HomeWidgetKind | null;
    onEndCatalogDrag: () => void;
    ref?: Ref<HomeGridHandle>;
};

const footerHeight = 80;

const HomeGrid = ({ ref, ...props }: HomeGridProps) => {
    const { miniAppState, customizing, setCustomizing, dialogOpen, onOpenSettings, catalogDragKind } = props;
    const controller = useHomeGrid(props);
    useImperativeHandle(ref, () => ({ addWidget: (kind) => { void controller.addWidget(kind); }, clearCatalogPreview: controller.clearCatalogPreview }));
    const catalogWidgetId: HomeWidgetId | null = catalogDragKind ? `${catalogDragKind}:00000000-0000-4000-8000-000000000000` : null;
    const activeWidgetId = controller.floating?.id ?? catalogWidgetId;
    const {
        t, scroll, gesture, resizing, backgroundPress, startBackgroundPress, clearBackgroundPress,
        suppressClickUntil, floating, drop, pending, error, hover, dragCell, savedFeedback,
        resizingId, x, y, tilt, grid, layout, pageCount, currentPage, gridStyle,
        tileName, updateResize, updateDrag,
        endResize, finishDrag, release,
        showPage, exitCustomization, setPage, setLanding,
    } = controller;

    return (
        <div
            className='flex h-full min-h-0 flex-col'
            onClick={(event) => {
                if (!customizing || dialogOpen ||
                    gesture.current || resizing.current || floating || Date.now() < suppressClickUntil.current ||
                    !(event.target instanceof Element) || event.target.closest('[data-home-tile], [data-home-controls]')) return;
                exitCustomization();
            }}
        >
            <p id='home-grid-help' className='sr-only'>{t('home.dragHelp')}</p>
            <p role='status' className='sr-only'>
                {floating ? t('home.moving', { name: tileName(floating.id) })
                    : pending ? t('common.saving') : savedFeedback ? t('home.layoutSaved') : ''}
            </p>
            <motion.div
                ref={scroll}
                layoutScroll
                role='region'
                aria-label={t('home.screen')}
                aria-describedby='home-grid-help'
                aria-busy={pending}
                tabIndex={0}
                onDragOver={(event) => {
                    if (!catalogDragKind || !event.dataTransfer.types.includes(widgetDragType)) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'copy';
                    controller.previewCatalogWidget(catalogDragKind, { x: event.clientX, y: event.clientY });
                }}
                onDragLeave={(event) => {
                    if (catalogDragKind && (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))) {
                        controller.clearCatalogPreview();
                    }
                }}
                onDrop={(event) => {
                    if (!catalogDragKind) return;
                    event.preventDefault();
                    const kind = event.dataTransfer.getData(widgetDragType);
                    props.onEndCatalogDrag();
                    if (kind === catalogDragKind) {
                        void controller.addWidget(catalogDragKind, { x: event.clientX, y: event.clientY });
                    }
                }}
                onPointerDown={startBackgroundPress}
                onPointerMove={(event) => {
                    const press = backgroundPress.current;
                    if (press?.pointer === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) {
                        clearBackgroundPress();
                    }

                    if (resizing.current) {
                        return updateResize(event);
                    }
                    updateDrag(event);
                }}
                onPointerUp={(event) => {
                    clearBackgroundPress(event.pointerId);
                    if (resizing.current?.pointer === event.pointerId) {
                        updateResize(event);
                        endResize();
                        return;
                    }
                    finishDrag(event);
                }}
                onPointerCancel={(event) => {
                    clearBackgroundPress(event.pointerId);
                    if (resizing.current?.pointer === event.pointerId) {
                        endResize(true);
                    }
                    finishDrag(event, true);
                }}
                onLostPointerCapture={(event) => {
                    if (event.target !== event.currentTarget) return;
                    clearBackgroundPress(event.pointerId);
                    if (resizing.current?.pointer === event.pointerId) {
                        endResize(true);
                    }
                    finishDrag(event, true);
                }}
                onPointerLeave={() => {
                    clearBackgroundPress();
                    if (!gesture.current?.active) {
                        release();
                    }
                }}
                onContextMenu={(event) => {
                    event.preventDefault();
                    if (!dialogOpen && !miniAppState && !floating) {
                        setCustomizing(true);
                    }
                }}
                onClickCapture={(event) => {
                    if (event.detail && Date.now() < suppressClickUntil.current) {
                        event.preventDefault();
                        event.stopPropagation();
                    }
                }}
                onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;

                    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                        event.preventDefault();
                        if (!miniAppState && !floating) {
                            setCustomizing(true);
                        }
                        return;
                    }

                    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
                    event.preventDefault();
                    showPage(Math.max(0, Math.min(pageCount - 1, currentPage + (event.key === 'ArrowLeft' ? -1 : 1))));
                }}
                onScroll={(event) => {
                    clearBackgroundPress();
                    const element = event.currentTarget;
                    if (element.clientWidth) {
                        setPage(Math.round(element.scrollLeft / element.clientWidth));
                    }
                }}
                className='flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain focus-visible:outline-2 focus-visible:outline-theme-accent [-webkit-touch-callout:none] [scrollbar-width:none]'
            >
                <AnimatePresence initial={false}>
                    {Array.from({ length: pageCount }, (_, index) => (
                        <motion.div
                            key={index}
                            exit={{ opacity: 1 }}
                            role='group'
                            aria-label={t('home.page', { page: index + 1, total: pageCount })}
                            className='min-w-0 shrink-0 basis-full snap-start snap-always'
                        >
                            <div data-home-page-grid={index} className='relative grid h-full min-w-0 content-center justify-center' style={gridStyle}>
                                <AnimatePresence>
                                    {activeWidgetId && dragCell?.page === index && (
                                        <HomeGridOverlay key='nearby-cells' anchor={dragCell} grid={grid} layout={layout} gridStyle={gridStyle} floatingId={activeWidgetId} />
                                    )}
                                </AnimatePresence>
                                {hover?.page === index && floating && (
                                    <div
                                        aria-hidden
                                        className='pointer-events-none z-20 border border-dashed border-theme-accent/80 bg-theme-accent/5'
                                        style={{ gridArea: `${hover.row + 1} / ${hover.column + 1} / span ${tileSize(floating.id, grid).height} / span ${tileSize(floating.id, grid).width}` }}
                                    />
                                )}
                                <AnimatePresence initial={false} propagate>
                                    {layout.filter((slot) => slot.page === index)
                                        .sort((a, b) => a.row - b.row || a.column - b.column)
                                        .map((slot) => <HomeGridTile key={slot.id} slot={slot} home={props} controller={controller} />)}
                                </AnimatePresence>
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </motion.div>
            <HomeGridControls
                pageCount={pageCount}
                currentPage={currentPage}
                disabled={!!floating || !!resizingId}
                customizing={customizing}
                showPage={showPage}
                onOpenSettings={onOpenSettings}
                exitCustomization={exitCustomization}
            />
            {error && (
                <p role='alert' className='absolute z-20 border border-red-400/40 bg-theme-surface p-2 text-xs text-red-400' style={{ bottom: footerHeight }}>
                    {error}
                </p>
            )}
            <HomeDragPreview floating={floating} drop={drop} x={x} y={y} tilt={tilt} onExitComplete={() => setLanding(null)} />
        </div>
    );
};

export default HomeGrid;
