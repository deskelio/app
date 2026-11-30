import { AnimatePresence, motion } from 'motion/react';
import { LuMoveDiagonal2 } from 'react-icons/lu';
import { getHomeWidgetLimit } from '@nodus/shared';
import { moveHomeTile, resizeHomeWidget, tileSize } from '@/utils/home-grid';
import { cn } from '@/utils/cn';
import HomeWidgets from '@/components/HomeWidgets';
import HomeGridControls from './HomeGridControls';
import HomeDragPreview from './HomeDragPreview';
import HomeAppTile from './HomeAppTile';
import HomeGridOverlay from './HomeGridOverlay';
import { useHomeGrid } from '@/hooks/useHomeGrid';
import type { HomeGridField } from '@nodus/shared';
import type { HomeGridSize } from '@/utils/home-grid';
import type { HomeContentProps, HomeSettingsSection } from '@/components/HomeContent';

export type HomeGridProps = HomeContentProps & {
    field: HomeGridField;
    grid: HomeGridSize;
    height: number;
    dialogOpen: boolean;
    onOpenSettings: (section: HomeSettingsSection) => void;
};

const footerHeight = 80;
const spring = { type: 'spring', stiffness: 450, damping: 35 } as const;

export default function HomeGrid(props: HomeGridProps) {
    const {
        apps,
        miniAppState,
        appRefs,
        onOpen,
        settings,
        customizing,
        setCustomizing,
        dialogOpen,
        onOpenSettings,
    } = props;
    const {
        t,
        reduceMotion,
        scroll,
        gesture,
        resizing,
        backgroundPress,
        backgroundHoldOpenedEditor: backgroundHoldOpenedEditorRef,
        suppressClickUntil,
        saving,
        floating,
        landing,
        drop,
        pending,
        error,
        hover,
        savedFeedback,
        resizingId,
        x,
        y,
        tilt,
        grid,
        baseGrid,
        base,
        ids,
        layout,
        pageCount,
        currentPage,
        gridStyle,
        tileName,
        updateGridPointer,
        updateResize,
        clearBackgroundPress,
        updateDrag,
        endResize,
        finishDrag,
        startBackgroundPress,
        clearGridPointer,
        release,
        showPage,
        startPress,
        save,
        startResize,
        exitCustomization,
        setPage,
        setLanding,
    } = useHomeGrid(props);

    return (
        <div
            className='flex h-full min-h-0 flex-col'
            onPointerDownCapture={() => {
                backgroundHoldOpenedEditorRef.current = false;
            }}
            onClick={(event) => {
                if (
                    !customizing ||
                    dialogOpen ||
                    backgroundHoldOpenedEditorRef.current ||
                    gesture.current ||
                    resizing.current ||
                    floating ||
                    Date.now() < suppressClickUntil.current ||
                    !(event.target instanceof Element) ||
                    event.target.closest('[data-home-tile], [data-home-controls]')
                )
                    return;
                exitCustomization();
            }}
        >
            <p id='home-grid-help' className='sr-only'>
                {t('home.dragHelp')}
            </p>
            <p role='status' className='sr-only'>
                {floating
                    ? t('home.moving', { name: tileName(floating.id) })
                    : pending
                      ? t('common.saving')
                      : savedFeedback
                        ? t('home.layoutSaved')
                        : ''}
            </p>
            <motion.div
                ref={scroll}
                layoutScroll
                role='region'
                aria-label={t('home.screen')}
                aria-describedby='home-grid-help'
                aria-busy={pending}
                tabIndex={0}
                onPointerDown={startBackgroundPress}
                onPointerMove={(event) => {
                    if (customizing) updateGridPointer(event.clientX, event.clientY);
                    if (resizing.current) return updateResize(event);
                    const press = backgroundPress.current;
                    if (
                        press?.pointer === event.pointerId &&
                        Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10
                    )
                        clearBackgroundPress();
                    updateDrag(event);
                }}
                onPointerUp={(event) => {
                    if (resizing.current?.pointer === event.pointerId) {
                        updateResize(event);
                        endResize();
                        return;
                    }
                    clearBackgroundPress(event.pointerId);
                    finishDrag(event);
                }}
                onPointerCancel={(event) => {
                    if (resizing.current?.pointer === event.pointerId) endResize(true);
                    clearBackgroundPress(event.pointerId);
                    finishDrag(event, true);
                }}
                onLostPointerCapture={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (resizing.current?.pointer === event.pointerId) endResize(true);
                    finishDrag(event, true);
                }}
                onPointerLeave={() => {
                    clearGridPointer();
                    clearBackgroundPress();
                    if (!gesture.current?.active) release();
                }}
                onContextMenu={(event) => event.preventDefault()}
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
                        if (!miniAppState && !floating) setCustomizing(true);
                        return;
                    }
                    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
                    event.preventDefault();
                    showPage(
                        Math.max(
                            0,
                            Math.min(pageCount - 1, currentPage + (event.key === 'ArrowLeft' ? -1 : 1)),
                        ),
                    );
                }}
                onScroll={(event) => {
                    clearBackgroundPress();
                    const element = event.currentTarget;
                    if (element.clientWidth) setPage(Math.round(element.scrollLeft / element.clientWidth));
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
                            <div
                                data-home-page-grid={index}
                                className='relative grid h-full min-w-0 content-start justify-center'
                                style={gridStyle}
                            >
                                {(customizing || floating) && (
                                    <HomeGridOverlay
                                        index={index}
                                        grid={grid}
                                        layout={layout}
                                        gridStyle={gridStyle}
                                        floatingId={floating?.id}
                                    />
                                )}
                                {hover?.page === index && floating && (
                                    <div
                                        aria-hidden
                                        className='pointer-events-none z-20 border border-dashed border-theme-accent/80 bg-theme-accent/5'
                                        style={{
                                            gridArea: `${hover.row + 1} / ${hover.column + 1} / span ${tileSize(floating.id, grid).height} / span ${tileSize(floating.id, grid).width}`,
                                        }}
                                    />
                                )}
                                <AnimatePresence initial={false} propagate>
                                    {layout
                                        .filter((slot) => slot.page === index)
                                        .sort((a, b) => a.row - b.row || a.column - b.column)
                                        .map((slot) => {
                                            const app = apps.find((item) => item.path === slot.id);
                                            const span = tileSize(slot.id, grid);
                                            const widget = settings.homeWidgets.find(
                                                ({ id }) => id === slot.id,
                                            );
                                            const widgetId = widget?.id;
                                            return (
                                                <motion.div
                                                    key={slot.id}
                                                    initial={{ scale: reduceMotion ? 1 : 0 }}
                                                    animate={{ scale: 1 }}
                                                    exit={{ scale: 0 }}
                                                    data-home-tile
                                                    layout={reduceMotion ? false : 'position'}
                                                    transition={reduceMotion ? { duration: 0 } : spring}
                                                    onPointerDown={(event) => startPress(event, slot.id)}
                                                    onDragStart={(event) => event.preventDefault()}
                                                    onKeyDown={(event) => {
                                                        if (
                                                            !event.altKey ||
                                                            saving.current ||
                                                            resizing.current ||
                                                            floating ||
                                                            miniAppState
                                                        )
                                                            return;
                                                        const directions = {
                                                            ArrowUp: [-1, 0],
                                                            ArrowDown: [1, 0],
                                                            ArrowLeft: [0, -1],
                                                            ArrowRight: [0, 1],
                                                        } as const;
                                                        const offset =
                                                            directions[event.key as keyof typeof directions];
                                                        if (!offset) return;
                                                        event.preventDefault();
                                                        const next = moveHomeTile(
                                                            base,
                                                            slot.id,
                                                            {
                                                                page: slot.page,
                                                                row: slot.row + offset[0],
                                                                column: slot.column + offset[1],
                                                            },
                                                            grid,
                                                        );
                                                        if (next) {
                                                            setCustomizing(true);
                                                            void save(next);
                                                        }
                                                    }}
                                                    tabIndex={!app || customizing ? 0 : undefined}
                                                    aria-label={
                                                        !app || customizing ? tileName(slot.id) : undefined
                                                    }
                                                    style={{
                                                        gridArea: `${slot.row + 1} / ${slot.column + 1} / span ${span.height} / span ${span.width}`,
                                                    }}
                                                    className={cn(
                                                        'relative z-10 min-h-0 min-w-0 select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-theme-accent',
                                                        slot.id === miniAppState?.path || slot.id === landing
                                                            ? 'opacity-0'
                                                            : slot.id === floating?.id && 'opacity-20',
                                                        slot.id === resizingId &&
                                                            'z-20 outline-1 outline-theme-accent',
                                                    )}
                                                >
                                                    <div className='h-full'>
                                                        {app ? (
                                                            <HomeAppTile
                                                                app={app}
                                                                appRefs={appRefs}
                                                                customizing={customizing}
                                                                hasWallpaper={!!settings.homeWallpaper}
                                                                onOpen={onOpen}
                                                            />
                                                        ) : (
                                                            widget && (
                                                                <HomeWidgets
                                                                    widget={widget}
                                                                    compact={
                                                                        span.height === 1 || span.width === 1
                                                                    }
                                                                    editing={customizing}
                                                                    hasWallpaper={!!settings.homeWallpaper}
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                    {customizing &&
                                                        !floating &&
                                                        widgetId &&
                                                        (grid.columns > 2 || grid.rows > 1) && (
                                                            <button
                                                                type='button'
                                                                aria-label={t('home.resizeWidget', {
                                                                    name: tileName(widgetId),
                                                                    width: span.width,
                                                                    height: span.height,
                                                                })}
                                                                title={t('home.resizeHelp')}
                                                                disabled={pending || !!floating}
                                                                onPointerDown={(event) =>
                                                                    startResize(event, widgetId)
                                                                }
                                                                onKeyDown={(event) => {
                                                                    const horizontal =
                                                                        event.key === 'ArrowLeft' ||
                                                                        event.key === 'ArrowRight';
                                                                    const vertical =
                                                                        event.key === 'ArrowUp' ||
                                                                        event.key === 'ArrowDown';
                                                                    if (
                                                                        (!horizontal && !vertical) ||
                                                                        saving.current
                                                                    )
                                                                        return;
                                                                    event.preventDefault();
                                                                    event.stopPropagation();
                                                                    const limit =
                                                                        getHomeWidgetLimit(widgetId);
                                                                    const width =
                                                                        horizontal && grid.columns > 2
                                                                            ? Math.max(
                                                                                  2,
                                                                                  Math.min(
                                                                                      limit.width,
                                                                                      grid.columns,
                                                                                      span.width +
                                                                                          (event.key ===
                                                                                          'ArrowRight'
                                                                                              ? 1
                                                                                              : -1),
                                                                                  ),
                                                                              )
                                                                            : span.width;
                                                                    const height =
                                                                        vertical && grid.rows > 1
                                                                            ? Math.max(
                                                                                  1,
                                                                                  Math.min(
                                                                                      limit.height,
                                                                                      grid.rows,
                                                                                      span.height +
                                                                                          (event.key ===
                                                                                          'ArrowDown'
                                                                                              ? 1
                                                                                              : -1),
                                                                                  ),
                                                                              )
                                                                            : span.height;
                                                                    if (
                                                                        width === span.width &&
                                                                        height === span.height
                                                                    )
                                                                        return;
                                                                    const preferred =
                                                                        baseGrid.widgets?.[widgetId];
                                                                    void save(
                                                                        resizeHomeWidget(
                                                                            ids,
                                                                            base,
                                                                            widgetId,
                                                                            {
                                                                                width: horizontal
                                                                                    ? width
                                                                                    : (preferred?.widgetWidth ??
                                                                                      tileSize(widgetId, {
                                                                                          ...baseGrid,
                                                                                          columns:
                                                                                              limit.width,
                                                                                      }).width),
                                                                                height: vertical
                                                                                    ? height
                                                                                    : (preferred?.widgetHeight ??
                                                                                      2),
                                                                            },
                                                                            baseGrid,
                                                                        ),
                                                                    );
                                                                }}
                                                                className='absolute bottom-0 right-0 flex size-10 touch-none cursor-nwse-resize items-center justify-center border border-theme-accent/60 bg-theme-surface/95 text-theme-highlight focus-visible:outline-2 focus-visible:outline-theme-accent disabled:opacity-50'
                                                            >
                                                                <LuMoveDiagonal2 aria-hidden size={16} />
                                                            </button>
                                                        )}
                                                </motion.div>
                                            );
                                        })}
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
                <p
                    role='alert'
                    className='absolute z-20 border border-red-400/40 bg-theme-surface p-2 text-xs text-red-400'
                    style={{ bottom: footerHeight }}
                >
                    {error}
                </p>
            )}
            <HomeDragPreview
                floating={floating}
                drop={drop}
                x={x}
                y={y}
                tilt={tilt}
                onExitComplete={() => setLanding(null)}
            />
        </div>
    );
}
