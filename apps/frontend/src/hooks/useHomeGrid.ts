import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from 'motion/react'
import {
    getHomeWidgetKind,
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
    placements: {
        base: HomeGridLayout;
        grid: HomeGridSize;
        cells: Map<string, Placement | null>;
    };
    timer: ReturnType<typeof setTimeout>;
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

const holdDuration = 450;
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
}: HomeGridProps) => {
    const { t } = useTranslation();
    const reduceMotion = useReducedMotion();
    const { updateMiniAppOrigin } = useMiniApp();
    const scroll = useRef<HTMLDivElement>(null);
    const pointerGrid = useRef<HTMLElement | null>(null);
    const gridPointerFrame = useRef<number | null>(null);
    const gridPointer = useRef({ x: 0, y: 0 });
    const gesture = useRef<Gesture | null>(null);
    const resizing = useRef<ResizeGesture | null>(null);
    const [resizingId, setResizingId] = useState<HomeWidgetId | null>(null);
    const backgroundPress = useRef<{
        pointer: number;
        x: number;
        y: number;
        timer: ReturnType<typeof setTimeout>;
    } | null>(null);
    const edgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const edgeDirection = useRef(0);
    const lastPoint = useRef({ x: 0, y: 0 });
    const previewFrame = useRef<number | null>(null);
    const suppressClickUntil = useRef(0);
    const backgroundHoldOpenedEditor = useRef(false);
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
    const [savedFeedback, setSavedFeedback] = useState(false);
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const tilt = useSpring(useTransform(useVelocity(x), [-1200, 0, 1200], [-12, 0, 12]), {
        stiffness: 300,
        damping: 25,
    });
    const ids = useMemo<HomeTileId[]>(() => [
        ...settings.homeWidgets.map((widget) => widget.id),
        ...apps.map((app) => app.path),
    ], [settings.homeWidgets, apps]);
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
        return kind ? t(`home.${kind}`) : (apps.find((app) => app.path === id)?.name ?? id);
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
        clearGridPointer();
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
            preferredHeight: preferred?.widgetHeight ?? 2,
            requestedWidth: preferred?.widgetWidth ?? tileSize(id, { ...baseGrid, columns: getHomeWidgetLimit(id).width }).width,
            requestedHeight: preferred?.widgetHeight ?? 2,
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
    };

    const startBackgroundPress = (event: PointerEvent<HTMLDivElement>) => {
        if (
            customizing ||
            miniAppState ||
            floating ||
            gesture.current ||
            backgroundPress.current ||
            !event.isPrimary ||
            event.button !== 0 ||
            !(event.target instanceof Element) ||
            event.target.closest('[data-home-tile]')
        )
            return;
        backgroundPress.current = {
            pointer: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            timer: setTimeout(() => {
                backgroundPress.current = null;
                backgroundHoldOpenedEditor.current = true;
                setCustomizing(true);
            }, holdDuration),
        };
    };

    const startPress = (event: PointerEvent<HTMLDivElement>, id: HomeTileId) => {
        if (
            !event.isPrimary ||
            event.button !== 0 ||
            gesture.current ||
            resizing.current ||
            saving.current ||
            landing ||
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
            placements: { base, grid: baseGrid, cells: new Map() },
            timer: setTimeout(() => {
                const element = scroll.current;
                if (!element || gesture.current !== press) return;
                press.active = true;
                lastPoint.current = { x: press.startX, y: press.startY };
                suppressClickUntil.current = Infinity;
                const preview = tile.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
                if (!preview) return;
                x.jump(origin.x);
                y.jump(origin.y);
                tilt.jump(0);
                element.setPointerCapture(press.pointer);
                setCustomizing(true);
                setFloating({ id, bounds: origin, preview });
                setError(null);
                setSavedFeedback(false);
            }, holdDuration),
        };
        gesture.current = press;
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
        if (press.active) suppressClickUntil.current = Date.now() + 500;
        return press;
    };

    const getGridScale = (element: Element | null) => {
        const surface = element?.closest<HTMLElement>('[data-home-viewport]');
        return surface?.offsetWidth ? surface.getBoundingClientRect().width / surface.offsetWidth : 1;
    };

    const clearGridPointer = () => {
        if (gridPointerFrame.current !== null) cancelAnimationFrame(gridPointerFrame.current);
        gridPointerFrame.current = null;
        pointerGrid.current?.style.removeProperty('--grid-pointer-x');
        pointerGrid.current?.style.removeProperty('--grid-pointer-y');
        pointerGrid.current = null;
    };

    const updateGridPointer = (clientX: number, clientY: number) => {
        gridPointer.current = { x: clientX, y: clientY };
        if (gridPointerFrame.current !== null) return;
        gridPointerFrame.current = requestAnimationFrame(() => {
            gridPointerFrame.current = null;
            const element = scroll.current;
            if (!element?.clientWidth) return;
            const page = Math.round(element.scrollLeft / element.clientWidth);
            const surface = element.querySelector<HTMLElement>(`[data-home-page-grid='${page}']`);
            if (!surface) return;
            if (pointerGrid.current !== surface) clearGridPointer();
            pointerGrid.current = surface;
            const bounds = surface.getBoundingClientRect();
            const scale = getGridScale(surface);
            surface.style.setProperty('--grid-pointer-x', `${(gridPointer.current.x - bounds.left) / scale}px`);
            surface.style.setProperty('--grid-pointer-y', `${(gridPointer.current.y - bounds.top) / scale}px`);
        });
    };

    const getCell = (cell: HomeCell) => {
        return scroll.current?.querySelector(`[data-home-cell='${cellKey(cell)}']`) ?? null;
    };

    const placementAt = (clientX: number, clientY: number, press: Gesture) => {
        const element = scroll.current;
        if (!element?.clientWidth) return null;
        const bounds = element.getBoundingClientRect();
        if (
            clientX < bounds.left ||
            clientX > bounds.right ||
            clientY < bounds.top ||
            clientY > bounds.bottom
        )
            return null;
        const index = Math.round(element.scrollLeft / element.clientWidth);
        const origin = getCell({ page: index, row: 0, column: 0 });
        const first = origin?.getBoundingClientRect();
        if (!first?.width || !first.height) return null;
        const { width, height } = tileSize(press.id, baseGrid);
        const scale = getGridScale(origin);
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
        setHover(placement?.target ?? null);
        setDraft(placement?.next ?? null);
    };

    const schedulePreview = () => {
        if (previewFrame.current !== null) return;
        previewFrame.current = requestAnimationFrame(() => {
            previewFrame.current = null;
            const press = gesture.current;
            if (press?.active) previewAt(lastPoint.current.x, lastPoint.current.y, press);
        });
    };

    const updateDrag = (event: PointerEvent<HTMLDivElement>) => {
        const press = gesture.current;
        if (!press || press.pointer !== event.pointerId) return;
        if (!press.active) {
            if (Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > 10) {
                suppressClickUntil.current = Date.now() + 500;
                release();
            }
            return;
        }
        event.preventDefault();
        lastPoint.current = { x: event.clientX, y: event.clientY };
        x.set(event.clientX - press.offsetX);
        y.set(event.clientY - press.offsetY);
        schedulePreview();
        const element = scroll.current;
        if (!element) return;
        const { left, right } = element.getBoundingClientRect();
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
                    updateGridPointer(lastPoint.current.x, lastPoint.current.y);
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
        const bounds = cell?.getBoundingClientRect();
        const scale = getGridScale(cell) / press.gridScale;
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
        if (next) save(next);
        else setDraft(null);
    };

    const cancelOnBlur = useEffectEvent(() => {
        clearBackgroundPress();
        endResize(true);
        finishDrag(undefined, true);
    });
    const cancelOnEscape = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== 'Escape' || dialogOpen) return;
        clearBackgroundPress();
        if (resizing.current) endResize(true);
        else if (gesture.current) finishDrag(undefined, true);
        else if (customizing) exitCustomization();
    });

    useEffect(() => {
        const element = scroll.current;
        if (!element) return;
        // Do not capture swipes before the long press has lifted a tile.
        const stopSwipe = (event: TouchEvent) => {
            if (gesture.current?.active || resizing.current) event.preventDefault();
        };
        const blur = () => cancelOnBlur();
        const keydown = (event: KeyboardEvent) => cancelOnEscape(event);
        element.addEventListener('touchmove', stopSwipe, { passive: false });
        window.addEventListener('blur', blur);
        window.addEventListener('keydown', keydown);
        return () => {
            window.removeEventListener('blur', blur);
            window.removeEventListener('keydown', keydown);
            element.removeEventListener('touchmove', stopSwipe);
            clearBackgroundPress();
            clearGridPointer();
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
        backgroundHoldOpenedEditor,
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
    };
};
