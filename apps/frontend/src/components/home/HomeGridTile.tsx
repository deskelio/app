import { useCallback } from 'react'
import { motion } from 'motion/react'
import { LuMoveDiagonal2, LuTrash2 } from 'react-icons/lu'
import { getHomeWidgetKind, getHomeWidgetLimit, type HomeGridLayout } from '@deskelio/shared'
import { moveHomeTile, resizeHomeWidget, tileSize } from '@/utils/layout'
import { cn } from '@/utils/cn'
import { getWidgetDefinition } from '@/utils/widgets'
import Button from '@/components/common/Button'
import HomeWidgets from '@/components/HomeWidgets'
import HomeAppTile from './HomeAppTile'
import type { HomeGridProps } from './HomeGrid'
import type { useHomeGrid } from '@/hooks/useHomeGrid'

interface Props {
    slot: HomeGridLayout[number];
    home: HomeGridProps;
    controller: ReturnType<typeof useHomeGrid>;
}
const spring = { type: 'spring', stiffness: 450, damping: 35 } as const;

const HomeGridTile = ({ slot, home, controller }: Props) => {
    const { apps, miniAppState, appRefs, onOpen, onEditWidget, settings, customizing, setCustomizing, dialogOpen } = home;
    const {
        t, reduceMotion, saving, resizing, floating, landing, pending, resizingId,
        grid, baseGrid, base, ids, tileName, startPress, save, startResize, removeWidget,
    } = controller;
    const app = apps.find((item) => item.path === slot.id);
    const span = tileSize(slot.id, grid);
    const widget = settings.homeWidgets.find(({ id }) => id === slot.id);
    const widgetId = widget?.id;
    const capabilities = getWidgetDefinition(getHomeWidgetKind(widgetId))?.capabilities;
    const configurable = !!widgetId && !!capabilities?.configurable;
    const resizable = !!widgetId && !!capabilities?.resizable;
    const editWidget = useCallback(() => {
        if (!widgetId || !configurable || dialogOpen || pending || floating || landing || resizing.current || miniAppState ||
            Date.now() < controller.suppressClickUntil.current) return;
        onEditWidget(widgetId);
    }, [widgetId, configurable, dialogOpen, pending, floating, landing, resizing, miniAppState, controller.suppressClickUntil, onEditWidget]);

    return (
        <motion.div
            initial={{ scale: reduceMotion ? 1 : 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            data-home-tile
            layout={reduceMotion || resizingId ? false : 'position'}
            transition={reduceMotion ? { duration: 0 } : spring}
            onPointerDown={(event) => startPress(event, slot.id)}
            onDragStart={(event) => event.preventDefault()}
            onClick={(event) => {
                if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, [data-widget-interactive]')) return;
                editWidget();
            }}
            onKeyDown={(event) => {
                if (configurable && event.target === event.currentTarget && !event.altKey && !event.ctrlKey && !event.metaKey &&
                    (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    editWidget();
                    return;
                }

                if (!event.altKey || saving.current || resizing.current || floating || miniAppState) return;
                const directions = {
                    ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
                } as const;
                const offset = directions[event.key as keyof typeof directions];
                if (!offset) return;
                event.preventDefault();
                const next = moveHomeTile(base, slot.id, {
                    page: slot.page, row: slot.row + offset[0], column: slot.column + offset[1],
                }, grid);
                if (next) {
                    setCustomizing(true);
                    save(next);
                }
            }}
            tabIndex={configurable || customizing ? 0 : undefined}
            role={configurable ? 'button' : undefined}
            aria-haspopup={configurable ? 'dialog' : undefined}
            aria-label={configurable ? t('home.editWidget', { name: tileName(slot.id) }) : customizing ? tileName(slot.id) : undefined}
            style={{ gridArea: `${slot.row + 1} / ${slot.column + 1} / span ${span.height} / span ${span.width}` }}
            className={cn(
                'relative z-10 min-h-0 min-w-0 touch-auto select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-theme-accent',
                widgetId && (customizing ? 'cursor-grab' : configurable ? 'cursor-pointer' : 'cursor-default'),
                slot.id === miniAppState?.path || slot.id === landing
                    ? 'opacity-0'
                    : slot.id === floating?.id && 'opacity-20',
                slot.id === resizingId && 'z-20 outline-1 outline-theme-accent',
            )}
        >
            <div className='h-full'>
                {app ? (
                    <HomeAppTile app={app} appRefs={appRefs} customizing={customizing} hasWallpaper={!!settings.homeWallpaper} onOpen={onOpen} />
                ) : widget && (
                    <HomeWidgets widget={widget} compact={span.height === 1 || span.width === 1} editing={customizing} hasWallpaper={!!settings.homeWallpaper} />
                )}
            </div>
            {customizing && !floating && widgetId && !configurable && <Button type='button' disabled={pending}
                aria-label={t('home.removeWidget', { name: tileName(widgetId) })} title={t('home.removeWidget', { name: tileName(widgetId) })}
                onClick={() => { void removeWidget(widgetId); }}
                className='absolute right-0 top-0 z-30 size-9 w-9 border border-red-400/40 bg-theme-surface/95 p-0 text-red-400 hover:bg-red-950/80'>
                <LuTrash2 aria-hidden size={15} />
            </Button>}
            {customizing && !floating && widgetId && resizable && (grid.columns > 2 || grid.rows > 1) && (
                <button
                    type='button'
                    aria-label={t('home.resizeWidget', { name: tileName(widgetId), width: span.width, height: span.height })}
                    title={t('home.resizeHelp')}
                    disabled={pending || !!floating}
                    onPointerDown={(event) => startResize(event, widgetId)}
                    onKeyDown={(event) => {
                        const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
                        const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown';
                        if ((!horizontal && !vertical) || saving.current) return;
                        event.preventDefault();
                        event.stopPropagation();
                        const limit = getHomeWidgetLimit(widgetId);
                        const width = horizontal && grid.columns > 2
                            ? Math.max(2, Math.min(limit.width, grid.columns, span.width + (event.key === 'ArrowRight' ? 1 : -1)))
                            : span.width;
                        const height = vertical && grid.rows > 1
                            ? Math.max(1, Math.min(limit.height, grid.rows, span.height + (event.key === 'ArrowDown' ? 1 : -1)))
                            : span.height;
                        if (width === span.width && height === span.height) return;
                        const preferred = baseGrid.widgets?.[widgetId];
                        save(resizeHomeWidget(ids, base, widgetId, {
                            width: horizontal ? width : (preferred?.widgetWidth ?? tileSize(widgetId, { ...baseGrid, columns: limit.width }).width),
                            height: vertical ? height : (preferred?.widgetHeight ?? tileSize(widgetId, { ...baseGrid, rows: limit.height }).height),
                        }, baseGrid));
                    }}
                    className='absolute bottom-0 right-0 flex size-10 touch-none cursor-nwse-resize items-center justify-center border border-theme-accent/60 bg-theme-surface/95 text-theme-highlight focus-visible:outline-2 focus-visible:outline-theme-accent disabled:opacity-50'
                >
                    <LuMoveDiagonal2 aria-hidden size={16} />
                </button>
            )}
        </motion.div>
    );
};

export default HomeGridTile;
