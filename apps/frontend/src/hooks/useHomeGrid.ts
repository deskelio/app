import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from 'motion/react'
import {
    getHomeWidgetKind,
    getHomeWidgetCountLimit,
    homeWidgetsLimit,
    type HomeWidgetKind,
    getHomeWidgetLimit,
    homeGridFields,
    isHomeWidget,
    type HomeGridLayout,
    type HomeTileId,
    type HomeWidgetId,
} from '@deskelio/shared'
import { useMiniApp } from '@/contexts/MiniAppContext'
import { UserAPI } from '@/api/UserAPI'
import { translateError } from '@/i18n'
import { getApiErrorCode } from '@/utils/api-error'
import { canUseWidget, getWidgetDefinition, newWidgetId, type WidgetDropPoint } from '@/utils/widgets'
import { useAuth } from '@/contexts/AuthContext'
import {
    buildHomeGrid,
    gridGap,
    moveHomeTile,
    resizeHomeWidget,
    tileSize,
    type HomeCell,
    type HomeGridSize,
} from '@/utils/layout'
import type { HomeGridProps } from '@/components/home/HomeGrid'
import type { Floating } from '@/components/home/HomeDragPreview'

type Placement = { target: HomeCell; next: HomeGridLayout };

type Gesture = {
    id: HomeTileId;
    pointer: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    origin: DOMRect;
    gridScale: number;
    active: boolean;
    held: boolean;
    timer: ReturnType<typeof setTimeout>;
    activate: () => void;
    viewport: DOMRect | null;
    pageWidth: number;
    geometry: { page: number; scrollLeft: number; first: DOMRect; scale: number; viewportScale: string } | null;
    placements: {
        base: HomeGridLayout;
        grid: HomeGridSize;
        cells: Map<string, Placement | null>;
    };
};
type ResizeGesture = {
    id: HomeWidgetId;
    pointer: number;
    x: number;
    y: number;
    pitchX: number;
    pitchY: number;
    width: number;
    height: number;
    preferredWidth: number;
    preferredHeight: number;
    requestedWidth: number;
    requestedHeight: number;
    next: HomeGridLayout | null;
};

const holdDuration = 300;
const grabDuration = 300;
const cellKey = ({ page, row, column }: HomeCell) => `${page}:${row}:${column}`;
const getPageCount = (layout: HomeGridLayout) => Math.max(1, ...layout.map(({ page }) => page + 1));
const gridWithSizes = (frameGrid: HomeGridSize, slots: HomeGridLayout | null): HomeGridSize => ({
    ...frameGrid,
    widgets: Object.fromEntries((slots ?? [])
        .filter(({ id }) => isHomeWidget(id))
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
    catalogOpen,
}: HomeGridProps) => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const { updateMiniAppOrigin } = useMiniApp();
    const { user } = useAuth();
    const scroll = useRef<HTMLDivElement>(null);
    const gesture = useRef<Gesture | null>(null);
    const resizing = useRef<ResizeGesture | null>(null);
    const backgroundPress = useRef<{
        pointer: number; x: number; y: number; held: boolean; timer: ReturnType<typeof setTimeout>;
    } | null>(null);
    const [resizingId, setResizingId] = useState<HomeWidgetId | null>(null);
    const edgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const edgeDirection = useRef(0);
    const lastPoint = useRef({ x: 0, y: 0 });
    const previewFrame = useRef<number | null>(null);
    const suppressClickUntil = useRef(0);
    const saving = useRef(false);
    const [draft, setDraft] = useState<HomeGridLayout | null>(null);
    const [savedOverride, setSavedOverride] = useState<{
        before: HomeGridLayout | null;
        value: HomeGridLayout;
    } | null>(null);
    const [floating, setFloating] = useState<Floating | null>(null);
    const [landing, setLanding] = useState<HomeTileId | null>(null);
    const [drop, setDrop] = useState({ x: 0, y: 0, scale: 1 });
    const [page, setPage] = useState(0);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hover, setHover] = useState<HomeCell | null>(null);
    const [dragCell, setDragCell] = useState<HomeCell | null>(null);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const tilt = useSpring(useTransform(useVelocity(x), [-1200, 0, 1200], [-4, 0, 4]), {
        stiffness: 300,
        damping: 25,
    });
    const ids = useMemo<HomeTileId[]>(() => [
        ...settings.homeWidgets.filter((widget) => {
            const definition = getWidgetDefinition(getHomeWidgetKind(widget.id));
            return definition && canUseWidget(definition, user);
        }).map((widget) => widget.id),
        ...apps.map((app) => app.path),
    ], [settings.homeWidgets, apps, user]);
    const saved = savedOverride?.before === settings[field] ? savedOverride.value : settings[field];
    const seed =
        homeGridFields
            .filter((key) => key !== field)
            .map((key) => settings[key])
            .find((value) => value != null) ?? null;
    const baseGrid = useMemo(() => gridWithSizes(frameGrid, saved ?? seed), [frameGrid, saved, seed]);
    const base = useMemo(() => buildHomeGrid(ids, baseGrid, saved, seed), [ids, baseGrid, saved, seed]);
    const layout = draft ?? base;
    const grid = useMemo(() => draft ? gridWithSizes(frameGrid, draft) : baseGrid, [draft, frameGrid, baseGrid]);
    // Keep the same real pages while dragging, even when a preview empties one.
    const pageCount = floating ? getPageCount(base) : getPageCount(layout);
    const currentPage = Math.min(page, pageCount - 1);
    const returnPath = miniAppState && !miniAppState.isOpen ? miniAppState.path : null;
    const returnPage = returnPath ? layout.find((slot) => slot.id === returnPath)?.page : undefined;
    const desktop = field === 'homeDesktopGrid';
    const columnMax = desktop ? 128 : 112;
    const rowHeight = Math.max(
        0,
        Math.min(desktop ? 128 : 120, (height - gridGap * (grid.rows - 1)) / grid.rows),
    );
    const gridStyle = {
        gap: gridGap,
        gridTemplateColumns: `repeat(${grid.columns}, minmax(0, ${columnMax}px))`,
        gridTemplateRows: `repeat(${grid.rows}, ${rowHeight}px)`,
    };
    const tileName = (id: HomeTileId) => {
        const kind = getHomeWidgetKind(id);
        return kind ? (getWidgetDefinition(kind)?.name() ?? kind) : (apps.find((app) => app.path === id)?.name ?? id);
    };

    useLayoutEffect(() => {
        const element = scroll.current;
        if (!element || !returnPath || returnPage === undefined || !miniAppState) return;
        element.scrollLeft = returnPage * element.clientWidth;
        const origin = appRefs.current[returnPath]?.getBoundingClientRect();
        if (origin && (origin.x !== miniAppState.origin.x || origin.y !== miniAppState.origin.y))
            updateMiniAppOrigin(origin);
    }, [appRefs, miniAppState, returnPage, returnPath, updateMiniAppOrigin]);

    const exitCustomization = () => {
        setCustomizing(false);
        scroll.current?.focus({ preventScroll: true });
    };

    const showPage = (index: number, smooth = true) => {
        const element = scroll.current;
        if (!element) return;
        element.scrollTo({
            left: index * element.clientWidth,
            behavior: smooth && !reduceMotion ? 'smooth' : 'instant',
        });
    };

    const save = async (next: HomeGridLayout) => {
        if (saving.current) return;
        saving.current = true;
        setPending(true);
        setDraft(next);
        setError(null);
        setSavedFeedback(false);
        try {
            // Keep slots of widgets or apps that are currently hidden.
            const hidden = (saved ?? []).filter(({ id }) => !ids.includes(id) && !isHomeWidget(id));
            const { data } = await UserAPI.updatePreferences({ [field]: [...next, ...hidden] });
            if (data[field]) setSavedOverride({ before: settings[field], value: data[field] });
            setSavedFeedback(true);
        } catch (failure) {
            setError(translateError(getApiErrorCode(failure)));
        } finally {
            saving.current = false;
            setPending(false);
            setDraft(null);
        }
    };

    const removeWidget = async (id: HomeWidgetId) => {
        if (!customizing || saving.current || gesture.current || resizing.current || floating || landing || dialogOpen || miniAppState ||
            !settings.homeWidgets.some(widget => widget.id === id) || Date.now() < suppressClickUntil.current) return;
        saving.current = true;
        setPending(true); setError(null); setSavedFeedback(false);
        try {
            const layouts = Object.fromEntries(homeGridFields.map(key => [key, settings[key]?.filter(slot => slot.id !== id) ?? null]));
            const { data } = await UserAPI.updatePreferences({
                ...layouts, homeWidgets: settings.homeWidgets.filter(widget => widget.id !== id)
            });
            if (data[field]) setSavedOverride({ before: settings[field], value: data[field] });
            setSavedFeedback(true);
        } catch (failure) { setError(translateError(getApiErrorCode(failure))); }
        finally { saving.current = false; setPending(false); }
    };

    const startResize = (event: PointerEvent<HTMLButtonElement>, id: HomeWidgetId) => {
        if (
            !event.isPrimary ||
            event.button !== 0 ||
            saving.current ||
            resizing.current ||
            gesture.current ||
            !scroll.current
        )
            return;
        const tile = event.currentTarget.closest('[data-home-tile]');
        const bounds = tile?.getBoundingClientRect();
        if (!tile || !bounds) return;
        const gap = gridGap * getGridScale(tile);
        event.stopPropagation();
        event.preventDefault();
        const { width, height } = tileSize(id, baseGrid);
        const preferred = baseGrid.widgets?.[id];
        resizing.current = {
            id,
            pointer: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            pitchX: (bounds.width + gap) / width,
            pitchY: (bounds.height + gap) / height,
            width,
            height,
            preferredWidth:
                preferred?.widgetWidth ??
                tileSize(id, { ...baseGrid, columns: getHomeWidgetLimit(id).width }).width,
            preferredHeight: preferred?.widgetHeight ?? tileSize(id, { ...baseGrid, rows: getHomeWidgetLimit(id).height }).height,
            requestedWidth: preferred?.widgetWidth ?? tileSize(id, { ...baseGrid, columns: getHomeWidgetLimit(id).width }).width,
            requestedHeight: preferred?.widgetHeight ?? tileSize(id, { ...baseGrid, rows: getHomeWidgetLimit(id).height }).height,
            next: null,
        };
        scroll.current.setPointerCapture(event.pointerId);
        setResizingId(id);
    };

    const updateResize = (event: PointerEvent<HTMLDivElement>) => {
        const resize = resizing.current;
        if (!resize || resize.pointer !== event.pointerId) return;
        const limit = getHomeWidgetLimit(resize.id);
        const width = Math.max(
            2,
            Math.min(
                limit.width,
                grid.columns,
                resize.width + Math.round((event.clientX - resize.x) / resize.pitchX),
            ),
        );
        const height = Math.max(
            1,
            Math.min(
                limit.height,
                grid.rows,
                resize.height + Math.round((event.clientY - resize.y) / resize.pitchY),
            ),
        );
        const requested = {
            width: grid.columns < 3 || width === resize.width ? resize.preferredWidth : width,
            height: grid.rows < 2 || height === resize.height ? resize.preferredHeight : height,
        };
        if (requested.width === resize.requestedWidth && requested.height === resize.requestedHeight) return;
        resize.requestedWidth = requested.width;
        resize.requestedHeight = requested.height;
        resize.next =
            requested.width === resize.preferredWidth && requested.height === resize.preferredHeight
                ? null
                : resizeHomeWidget(ids, base, resize.id, requested, baseGrid);
        setDraft(resize.next);
    };

    const endResize = (cancel = false) => {
        const resize = resizing.current;
        if (!resize) return;
        resizing.current = null;
        suppressClickUntil.current = Date.now() + 500;
        if (scroll.current?.hasPointerCapture(resize.pointer))
            scroll.current.releasePointerCapture(resize.pointer);
        setResizingId(null);
        if (!cancel && resize.next) save(resize.next);
        else setDraft(null);
    };

    const clearBackgroundPress = (pointer?: number) => {
        const press = backgroundPress.current;
        if (!press || (pointer !== undefined && press.pointer !== pointer)) return;
        clearTimeout(press.timer);
        backgroundPress.current = null;
        if (press.held) suppressClickUntil.current = Date.now() + 150;
    };

    const startBackgroundPress = (event: PointerEvent<HTMLDivElement>) => {
        if (customizing || dialogOpen || miniAppState || floating || gesture.current || backgroundPress.current ||
            !event.isPrimary || event.button !== 0 || !(event.target instanceof Element) ||
            event.target.closest('[data-home-tile], [data-home-controls]')) return;
        const press = {
            pointer: event.pointerId, x: event.clientX, y: event.clientY, held: false,
            timer: setTimeout(() => {
                if (backgroundPress.current !== press) return;
                press.held = true;
                suppressClickUntil.current = Infinity;
                setCustomizing(true);
            }, holdDuration),
        };
        backgroundPress.current = press;
    };

    const startPress = (event: PointerEvent<HTMLDivElement>, id: HomeTileId) => {
        if (
            !event.isPrimary ||
            event.button !== 0 ||
            (event.target instanceof Element && !!event.target.closest('button, a[data-widget-interactive], input, select, textarea, [data-widget-interactive]')) ||
            gesture.current ||
            resizing.current ||
            saving.current ||
            landing ||
            dialogOpen ||
            miniAppState
        )
            return;
        const tile = event.currentTarget;
        const origin = tile.getBoundingClientRect();
        const press: Gesture = {
            id,
            pointer: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            offsetX: event.clientX - origin.x,
            offsetY: event.clientY - origin.y,
            origin,
            gridScale: getGridScale(tile),
            active: false,
            held: false,
            timer: setTimeout(() => {
                if (gesture.current !== press || press.active) return;
                press.held = true;
                press.activate();
            }, grabDuration),
            viewport: null,
            pageWidth: 0,
            geometry: null,
            placements: { base, grid: baseGrid, cells: new Map() },
            activate: () => {
                const element = scroll.current;
                if (!element || gesture.current !== press || press.active) return;
                const preview = tile.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
                if (!preview) return;
                clearTimeout(press.timer);
                // The edit-mode zoom may have moved the tile since pointerdown.
                const bounds = tile.getBoundingClientRect();
                press.offsetX *= bounds.width / press.origin.width;
                press.offsetY *= bounds.height / press.origin.height;
                press.origin = bounds;
                press.gridScale = getGridScale(tile);
                press.viewport = element.getBoundingClientRect();
                press.pageWidth = element.clientWidth;
                press.active = true;
                suppressClickUntil.current = Infinity;
                setDragCell(base.find((slot) => slot.id === id) ?? null);
                x.jump(lastPoint.current.x - press.offsetX);
                y.jump(lastPoint.current.y - press.offsetY);
                tilt.jump(0);
                element.setPointerCapture(press.pointer);
                setCustomizing(true);
                setFloating({ id, bounds, preview });
                setError(null);
                setSavedFeedback(false);
                schedulePreview();
            },
        };
        gesture.current = press;
        lastPoint.current = { x: press.startX, y: press.startY };
    };

    const stopEdge = () => {
        if (edgeTimer.current) clearTimeout(edgeTimer.current);
        edgeTimer.current = null;
        edgeDirection.current = 0;
    };

    const release = () => {
        const press = gesture.current;
        if (!press) return null;
        clearTimeout(press.timer);
        if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
        previewFrame.current = null;
        gesture.current = null;
        stopEdge();
        const element = scroll.current;
        if (element?.hasPointerCapture(press.pointer)) element.releasePointerCapture(press.pointer);
        if (press.active || press.held) suppressClickUntil.current = Date.now() + (press.active ? 500 : 150);
        return press;
    };

    const getGridScale = (element: Element | null) => {
        const surface = element?.closest<HTMLElement>('[data-home-viewport]');
        return surface?.offsetWidth ? surface.getBoundingClientRect().width / surface.offsetWidth : 1;
    };

    const getCell = (cell: HomeCell) => {
        const surface = scroll.current?.querySelector<HTMLElement>(`[data-home-page-grid='${cell.page}']`);
        if (!surface) return null;
        const bounds = surface.getBoundingClientRect();
        const scale = getGridScale(surface);
        const width = Math.min(columnMax, Math.max(0, (surface.clientWidth - gridGap * (baseGrid.columns - 1)) / baseGrid.columns));
        const left = (surface.clientWidth - width * baseGrid.columns - gridGap * (baseGrid.columns - 1)) / 2;
        const top = (surface.clientHeight - rowHeight * baseGrid.rows - gridGap * (baseGrid.rows - 1)) / 2;
        return {
            bounds: new DOMRect(bounds.left + (left + cell.column * (width + gridGap)) * scale,
                bounds.top + (top + cell.row * (rowHeight + gridGap)) * scale, width * scale, rowHeight * scale),
            scale,
        };
    };

    const catalogCellAt = (kind: HomeWidgetKind, point: WidgetDropPoint): HomeCell | null => {
        const element = scroll.current;
        if (!element) return null;
        const bounds = element.getBoundingClientRect();
        if (point.x < bounds.left || point.x > bounds.right || point.y < bounds.top || point.y > bounds.bottom) return null;
        const page = Math.round(element.scrollLeft / element.clientWidth);
        const first = getCell({ page, row: 0, column: 0 });
        if (!first?.bounds.width || !first.bounds.height) return null;
        const span = tileSize(kind, { ...baseGrid, widgets: undefined });
        return {
            page,
            column: Math.max(0, Math.min(baseGrid.columns - span.width,
                Math.round((point.x - first.bounds.left) / (first.bounds.width + gridGap * first.scale) - span.width / 2))),
            row: Math.max(0, Math.min(baseGrid.rows - span.height,
                Math.round((point.y - first.bounds.top) / (first.bounds.height + gridGap * first.scale) - span.height / 2)))
        };
    };

    const clearCatalogPreview = () => { setDragCell(null); setHover(null); };
    const previewCatalogWidget = (kind: HomeWidgetKind, point: WidgetDropPoint) => {
        const cell = catalogCellAt(kind, point);
        setDragCell((previous) => previous && cell && cellKey(previous) === cellKey(cell) ? previous : cell);
    };
    const addWidget = async (kind: HomeWidgetKind, point?: WidgetDropPoint) => {
        const definition = getWidgetDefinition(kind);
        if (saving.current || dialogOpen || gesture.current || !definition || !canUseWidget(definition, user)) return;
        if (settings.homeWidgets.length >= homeWidgetsLimit ||
            settings.homeWidgets.filter(({ id }) => getHomeWidgetKind(id) === kind).length >= getHomeWidgetCountLimit(kind)) {
            setError(t('widgets.limitReached'));
            return;
        }
        const target = point ? catalogCellAt(kind, point) : null;
        if (point && !target) return;
        const widget = { id: newWidgetId(kind) };
        let next = buildHomeGrid([...ids, widget.id], baseGrid, layout, null);
        if (target) {
            const placed = moveHomeTile(next, widget.id, target, baseGrid);
            const existing = next.find(({ id }) => id === widget.id);
            if (!placed && (!existing || cellKey(existing) !== cellKey(target))) {
                setError(t('widgets.noSpace'));
                return;
            }
            next = placed ?? next;
        }
        const hidden = (saved ?? []).filter(({ id }) => !ids.includes(id) && !isHomeWidget(id));
        next = [...next, ...hidden];
        clearCatalogPreview();
        if (kind === 'weather' || kind === 'image') {
            onConfigureWidget({ widget, field, layout: next });
            return;
        }
        saving.current = true;
        setPending(true);
        setError(null);
        try {
            const { data } = await UserAPI.updatePreferences({ homeWidgets: [...settings.homeWidgets, widget], [field]: next });
            if (data[field]) setSavedOverride({ before: settings[field], value: data[field] });
            const slot = next.find(({ id }) => id === widget.id);
            if (slot) showPage(slot.page, false);
            setSavedFeedback(true);
        } catch (failure) { setError(translateError(getApiErrorCode(failure))); }
        finally { saving.current = false; setPending(false); }
    };

    const placementAt = (clientX: number, clientY: number, press: Gesture) => {
        const element = scroll.current;
        if (!element || !press.pageWidth || !press.viewport) return null;
        const viewportScale = element.closest<HTMLElement>('[data-home-viewport]')?.dataset.homeScale ?? '1';
        if (press.geometry?.viewportScale !== viewportScale) press.viewport = element.getBoundingClientRect();
        const bounds = press.viewport;
        if (
            clientX < bounds.left ||
            clientX > bounds.right ||
            clientY < bounds.top ||
            clientY > bounds.bottom
        )
            return null;
        const scrollLeft = element.scrollLeft;
        const index = Math.round(scrollLeft / press.pageWidth);
        if (!press.geometry || press.geometry.page !== index || press.geometry.scrollLeft !== scrollLeft || press.geometry.viewportScale !== viewportScale) {
            const origin = getCell({ page: index, row: 0, column: 0 });
            const first = origin?.bounds;
            if (!origin || !first?.width || !first.height) return null;
            press.geometry = { page: index, scrollLeft, first, scale: origin.scale, viewportScale };
        }
        const { first, scale } = press.geometry;
        const { width, height } = tileSize(press.id, baseGrid);
        const offsetScale = scale / press.gridScale;
        const cellWidth = first.width + gridGap * scale;
        const cellHeight = first.height + gridGap * scale;
        const column = Math.max(
            0,
            Math.min(
                baseGrid.columns - width,
                Math.round((clientX - first.left - press.offsetX * offsetScale) / cellWidth),
            ),
        );
        const row = Math.max(
            0,
            Math.min(
                baseGrid.rows - height,
                Math.round((clientY - first.top - press.offsetY * offsetScale) / cellHeight),
            ),
        );
        const nearby = { page: index, row, column };
        setDragCell((previous) => previous && cellKey(previous) === cellKey(nearby) ? previous : nearby);
        const source = base.find((slot) => slot.id === press.id);
        if (source?.page === index && source.row === row && source.column === column) return null;
        if (press.placements.base !== base || press.placements.grid !== baseGrid) {
            press.placements = { base, grid: baseGrid, cells: new Map() };
        }
        const key = cellKey({ page: index, row, column });
        const cache = press.placements.cells;
        if (cache.has(key)) return cache.get(key) ?? null;
        const cells = [{ page: index, row, column }];
        // If the exact slot is blocked on another page, use its nearest valid cell.
        if (source?.page !== index) {
            for (let r = 0; r <= baseGrid.rows - height; r++) {
                for (let c = 0; c <= baseGrid.columns - width; c++) {
                    if (r !== row || c !== column) cells.push({ page: index, row: r, column: c });
                }
            }
            cells.sort(
                (a, b) =>
                    Math.hypot(a.row - row, a.column - column) - Math.hypot(b.row - row, b.column - column),
            );
        }
        // Share a single budget across nearby candidates, not one per cell.
        const budget = { remaining: 10_000 };
        for (const target of cells) {
            if (budget.remaining <= 0) break;
            const next = moveHomeTile(base, press.id, target, baseGrid, budget);
            if (next) {
                const placement = { target, next };
                cache.set(key, placement);
                return placement;
            }
        }
        cache.set(key, null);
        return null;
    };

    const previewAt = (clientX: number, clientY: number, press: Gesture) => {
        const placement = placementAt(clientX, clientY, press);
        const target = placement?.target ?? null;
        setHover((previous) => previous === target || (previous && target && cellKey(previous) === cellKey(target)) ? previous : target);
        setDraft((previous) => previous === placement?.next || (!previous && !placement) ? previous : placement?.next ?? null);
    };

    const schedulePreview = () => {
        if (previewFrame.current !== null) return;
        previewFrame.current = requestAnimationFrame(() => {
            previewFrame.current = null;
            const press = gesture.current;
            if (press?.active) {
                const point = lastPoint.current;
                previewAt(point.x, point.y, press);
                x.set(point.x - press.offsetX);
                y.set(point.y - press.offsetY);
            }
        });
    };

    const updateDrag = (event: PointerEvent<HTMLDivElement>) => {
        const press = gesture.current;
        if (!press || press.pointer !== event.pointerId) return;
        lastPoint.current = { x: event.clientX, y: event.clientY };
        if (!press.active) return;
        event.preventDefault();
        schedulePreview();
        const element = scroll.current;
        if (!element || !press.viewport) return;
        const { left, right } = press.viewport;
        const direction = event.clientX < left + 28 ? -1 : event.clientX > right - 28 ? 1 : 0;
        if (direction === edgeDirection.current) return;
        stopEdge();
        if (!direction) return;
        edgeDirection.current = direction;
        edgeTimer.current = setTimeout(() => {
            if (!gesture.current?.active) return;
            const index = Math.round(element.scrollLeft / element.clientWidth) + direction;
            if (index < 0 || index >= pageCount) return;
            showPage(index, false);
            requestAnimationFrame(() => {
                if (gesture.current === press) {
                    schedulePreview();
                }
            });
        }, 420);
    };

    const finishDrag = (event?: PointerEvent<HTMLDivElement>, cancel = false) => {
        if (event && event.pointerId !== gesture.current?.pointer) return;
        const press = release();
        if (!press?.active) return;
        const moved = event && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > 6;
        const placement = !cancel && moved && event ? placementAt(event.clientX, event.clientY, press) : null;
        const next = placement?.next;
        const source = base.find((slot) => slot.id === press.id);
        const landingCell = placement?.target ?? source;
        if (landingCell && !next && currentPage !== landingCell.page) showPage(landingCell.page, false);
        const cell = landingCell ? getCell(landingCell) : null;
        const bounds = cell?.bounds;
        const scale = (cell?.scale ?? 1) / press.gridScale;
        setDrop(
            bounds
                ? {
                      x: bounds.x - (press.origin.width * (1 - scale)) / 2,
                      y: bounds.y - (press.origin.height * (1 - scale)) / 2,
                      scale,
                  }
                : { x: press.origin.x, y: press.origin.y, scale: 1 },
        );
        setLanding(press.id);
        setFloating(null);
        setHover(null);
        setDragCell(null);
        if (next) save(next);
        else setDraft(null);
    };

    const cancelOnBlur = useEffectEvent(() => {
        clearBackgroundPress();
        endResize(true);
        finishDrag(undefined, true);
    });
    const cancelOnEscape = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== 'Escape' || dialogOpen || catalogOpen) return;
        clearBackgroundPress();
        if (resizing.current) endResize(true);
        else if (gesture.current) finishDrag(undefined, true);
        else if (customizing) exitCustomization();
    });

    useEffect(() => {
        const element = scroll.current;
        if (!element) return;
        // Background swipes stay native; tiles lift after a short 100 ms hold.
        const stopSwipe = (event: TouchEvent) => {
            if (gesture.current?.active || resizing.current) event.preventDefault();
        };
        const blur = () => cancelOnBlur();
        const keydown = (event: KeyboardEvent) => cancelOnEscape(event);
        element.addEventListener('touchmove', stopSwipe, { passive: false });
        window.addEventListener('blur', blur);
        window.addEventListener('resize', blur);
        window.addEventListener('keydown', keydown);
        return () => {
            window.removeEventListener('blur', blur);
            window.removeEventListener('resize', blur);
            window.removeEventListener('keydown', keydown);
            element.removeEventListener('touchmove', stopSwipe);
            clearBackgroundPress();
            if (gesture.current) clearTimeout(gesture.current.timer);
            if (edgeTimer.current) clearTimeout(edgeTimer.current);
            if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
            previewFrame.current = null;
            gesture.current = null;
        };
    }, []);

    return {
        t,
        reduceMotion,
        scroll,
        gesture,
        resizing,
        backgroundPress,
        startBackgroundPress,
        clearBackgroundPress,
        suppressClickUntil,
        saving,
        floating,
        landing,
        drop,
        pending,
        error,
        hover,
        dragCell,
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
        updateResize,
        updateDrag,
        endResize,
        finishDrag,
        release,
        showPage,
        startPress,
        save,
        startResize,
        addWidget,
        removeWidget,
        previewCatalogWidget,
        clearCatalogPreview,
        exitCustomization,
        setPage,
        setLanding,
    };
};
