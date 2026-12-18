import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'motion/react'
import { getHomeWidgetKind, homeGridFields, isHomeWidget, type HomeGridLayout, type HomeTileId, type HomeWidgetId, type HomeWidgetKind } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { canUseWidget, getWidgetAdditionState, getWidgetDefinition, newWidgetId, type WidgetDropPoint } from '@/utils/widgets'
import { buildHomeGrid, gridGap, moveHomeTile, type HomeGridSize } from '@/utils/layout'
import type { HomeGridProps } from '@/components/home/HomeGrid'
import type { Floating } from '@/components/home/HomeDragPreview'
import { useHomeGridPersistence } from './home/useHomeGridPersistence'
import { useHomePagination } from './home/useHomePagination'
import { useHomeWidgetResize } from './home/useHomeWidgetResize'
import { useHomeTileDrag } from './home/useHomeTileDrag'
import { useHomeGridGestures } from './home/useHomeGridGestures'
import { useHomeGridGeometry } from './home/useHomeGridGeometry'
import { cellKey, type TileGesture } from './home/shared'

const gridWithSizes = (frameGrid: HomeGridSize, slots: HomeGridLayout | null): HomeGridSize => ({
    ...frameGrid,
    widgets: Object.fromEntries((slots ?? []).filter(({ id }) => isHomeWidget(id))
        .map(({ id, widgetWidth, widgetHeight }) => [id, { widgetWidth, widgetHeight }])),
});

export const useHomeGrid = ({
    apps,
    miniAppState,
    appRefs,
    settings,
    field,
    grid: frameGrid,
    height,
    customizing,
    setCustomizing,
    dialogOpen,
    onConfigureWidget,
    catalogOpen
}: HomeGridProps) => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const { user } = useAuth();

    const scroll = useRef<HTMLDivElement>(null);
    const gesture = useRef<TileGesture | null>(null);
    const suppressClickUntil = useRef(0);
    
    const [draft, setDraft] = useState<HomeGridLayout | null>(null);
    const [floating, setFloating] = useState<Floating | null>(null);
    
    const ids = useMemo<HomeTileId[]>(() => [
        ...settings.homeWidgets.filter((widget) => {
            const def = getWidgetDefinition(getHomeWidgetKind(widget.id));
            return def && canUseWidget(def, user);
        }).map((widget) => widget.id),
        ...apps.map((app) => app.path)
    ], [settings.homeWidgets, apps, user]);
    
    const persistence = useHomeGridPersistence({ settings, field, ids, setDraft });

    const { saving, saved, persist, save, withHiddenTiles, setError, setSavedFeedback } = persistence;
    const seed = homeGridFields.filter((key) => key !== field).map((key) => settings[key]).find((value) => value != null) ?? null;
    const baseGrid = useMemo(() => gridWithSizes(frameGrid, saved ?? seed), [frameGrid, saved, seed]);
    const base = useMemo(() => buildHomeGrid(ids, baseGrid, saved, seed), [ids, baseGrid, saved, seed]);

    const layout = draft ?? base;
    const grid = useMemo(() => draft ? gridWithSizes(frameGrid, draft) : baseGrid, [draft, frameGrid, baseGrid]);
    
    const desktop = field === 'homeDesktopGrid';
    const columnMax = desktop ? 128 : 112;
    const rowHeight = Math.max(0, Math.min(desktop ? 128 : 120, (height - gridGap * (grid.rows - 1)) / grid.rows));
    
    const gridStyle = {
        gap: gridGap,
        gridTemplateColumns: `repeat(${grid.columns}, minmax(0, ${columnMax}px))`,
        gridTemplateRows: `repeat(${grid.rows}, ${rowHeight}px)`,
    };
    
    const pagination = useHomePagination({
        scroll,
        layout,
        pageLayout: floating ? base : layout,
        reduceMotion,
        miniAppState,
        appRefs
    });
    
    const { showPage, pageCount, currentPage } = pagination;
    const { getCell, catalogCellAt } = useHomeGridGeometry(scroll, baseGrid, columnMax, rowHeight);

    const resize = useHomeWidgetResize({
        scroll,
        gesture,
        saving,
        suppressClickUntil,
        ids,
        base,
        baseGrid,
        grid,
        setDraft,
        save
    });

    const drag = useHomeTileDrag({
        scroll,
        gesture,
        resizing: resize.resizing,
        saving,
        suppressClickUntil,
        blocked: dialogOpen || !!miniAppState,
        setFloating,
        base,
        baseGrid,
        pageCount,
        currentPage,
        getCell,
        showPage,
        setCustomizing,
        setDraft,
        setError,
        setSavedFeedback,
        save
    });

    const exitCustomization = () => {
        setCustomizing(false);
        scroll.current?.focus({ preventScroll: true });
    };
    
    const gestures = useHomeGridGestures({
        scroll,
        gesture,
        resizing: resize.resizing,
        suppressClickUntil,
        customizing,
        blocked: dialogOpen || !!miniAppState,
        catalogOpen,
        floating: !!floating,
        setCustomizing,
        exitCustomization,
        endResize: resize.endResize,
        finishDrag: drag.finishDrag
    });

    const removeWidget = async (id: HomeWidgetId) => {
        if (
            !customizing
            || saving.current
            || gesture.current
            || resize.resizing.current
            || floating
            || drag.landing
            || dialogOpen
            || miniAppState
            || !settings.homeWidgets.some((widget) => widget.id === id) || Date.now() < suppressClickUntil.current
        ) return;
        
        const layouts = Object.fromEntries(homeGridFields.map((key) => [key, settings[key]?.filter((slot) => slot.id !== id) ?? null]));
        
        await persist({
            ...layouts,
            homeWidgets: settings.homeWidgets.filter((widget) => widget.id !== id)
        });
    };

    const clearCatalogPreview = () => {
        drag.setDragCell(null);
        drag.setHover(null);
    };
    
    const previewCatalogWidget = (kind: HomeWidgetKind, point: WidgetDropPoint) => {
        const cell = catalogCellAt(kind, point);
        drag.setDragCell((previous) => previous && cell && cellKey(previous) === cellKey(cell) ? previous : cell);
    };
    
    const addWidget = async (kind: HomeWidgetKind, point?: WidgetDropPoint) => {
        const definition = getWidgetDefinition(kind);
        if (saving.current || dialogOpen || gesture.current || !definition || !canUseWidget(definition, user)) return;

        if (getWidgetAdditionState(definition, settings.homeWidgets, user).limitReached) {
            return setError(t('widgets.limitReached'));
        }

        const target = point ? catalogCellAt(kind, point) : null;
        if (point && !target) return;

        const widget = { id: newWidgetId(kind) };
        let next = buildHomeGrid([...ids, widget.id], baseGrid, layout, null);

        if (target) {
            const placed = moveHomeTile(next, widget.id, target, baseGrid);
            const existing = next.find((slot) => slot.id === widget.id);
            if (!placed && (!existing || cellKey(existing) !== cellKey(target))) {
                return setError(t('widgets.noSpace'));
            }
            
            next = placed ?? next;
        }

        next = withHiddenTiles(next);
        clearCatalogPreview();

        if (kind === 'weather' || kind === 'image') {
            return onConfigureWidget({ widget, field, layout: next });
        }

        if (await persist({ homeWidgets: [...settings.homeWidgets, widget], [field]: next })) {
            const slot = next.find((slot) => slot.id === widget.id);
            if (slot) {
                showPage(slot.page, false);
            }
        }
    };

    const tileName = (id: HomeTileId) => {
        const kind = getHomeWidgetKind(id);
        return kind ? (getWidgetDefinition(kind)?.name() ?? kind) : (apps.find((app) => app.path === id)?.name ?? id);
    };

    return {
        t,
        reduceMotion,
        scroll,
        gesture,
        suppressClickUntil,
        saving,
        floating,
        pending: persistence.pending,
        error: persistence.error,
        savedFeedback: persistence.savedFeedback,
        ...resize,
        ...drag,
        ...pagination,
        ...gestures,
        grid,
        baseGrid,
        base,
        ids,
        layout,
        gridStyle,
        tileName,
        save,
        addWidget,
        removeWidget,
        previewCatalogWidget,
        clearCatalogPreview,
        exitCustomization
    };
};
