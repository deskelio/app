import { useEffect, useRef, useState, type Dispatch, type PointerEvent, type RefObject, type SetStateAction } from 'react'
import { useMotionValue, useSpring, useTransform, useVelocity } from 'motion/react'
import type { HomeGridLayout, HomeTileId } from '@deskelio/shared'
import { gridGap, moveHomeTile, tileSize, type HomeCell, type HomeGridSize } from '@/utils/layout'
import type { Floating } from '@/components/home/HomeDragPreview'
import { cellKey, getGridScale, holdDuration, type HomeCellBounds, type HomeScrollRef, type TileGesture } from './shared'

interface Options {
    scroll: HomeScrollRef;
    gesture: RefObject<TileGesture | null>;
    resizing: RefObject<{ pointer: number } | null>;
    saving: RefObject<boolean>;
    suppressClickUntil: RefObject<number>;
    blocked: boolean;
    setFloating: Dispatch<SetStateAction<Floating | null>>;
    base: HomeGridLayout;
    baseGrid: HomeGridSize;
    pageCount: number;
    currentPage: number;
    getCell: (cell: HomeCell) => HomeCellBounds | null;
    showPage: (index: number, smooth?: boolean) => void;
    setCustomizing: (value: boolean) => void;
    setDraft: Dispatch<SetStateAction<HomeGridLayout | null>>;
    setError: (error: string | null) => void;
    setSavedFeedback: (saved: boolean) => void;
    save: (next: HomeGridLayout) => Promise<unknown>;
}

export function useHomeTileDrag({ scroll: scrollRef, gesture: gestureRef, resizing, saving, suppressClickUntil: suppressClickUntilRef, blocked, base, baseGrid,
    pageCount, currentPage, getCell, showPage, setCustomizing, setDraft, setError, setSavedFeedback, save, setFloating }: Options) {
    const [landing, setLanding] = useState<HomeTileId | null>(null);
    const [drop, setDrop] = useState({ x: 0, y: 0, scale: 1 });
    const [hover, setHover] = useState<HomeCell | null>(null);
    const [dragCell, setDragCell] = useState<HomeCell | null>(null);
    const edgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const edgeDirection = useRef(0);
    const lastPoint = useRef({ x: 0, y: 0 });
    const previewFrame = useRef<number | null>(null);
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const tilt = useSpring(useTransform(useVelocity(x), [-1200, 0, 1200], [-4, 0, 4]), { stiffness: 300, damping: 25 });

    const stopEdge = () => {
        if (edgeTimer.current) {
            clearTimeout(edgeTimer.current);
        }
        edgeTimer.current = null;
        edgeDirection.current = 0;
    };
    const release = () => {
        const press = gestureRef.current;
        if (!press) {
            return null;
        }
        clearTimeout(press.timer);
        if (previewFrame.current !== null) {
            cancelAnimationFrame(previewFrame.current);
        }
        previewFrame.current = null;
        gestureRef.current = null;
        stopEdge();
        const element = scrollRef.current;
        if (element?.hasPointerCapture(press.pointer)) {
            element.releasePointerCapture(press.pointer);
        }

        if (press.active || press.held) {
            suppressClickUntilRef.current = Date.now() + (press.active ? 500 : 150);
        }
        return press;
    };

    const placementAt = (clientX: number, clientY: number, press: TileGesture) => {
        const element = scrollRef.current;
        if (!element || !press.pageWidth || !press.viewport) {
            return null;
        }
        const viewportScale = element.closest<HTMLElement>('[data-home-viewport]')?.dataset.homeScale ?? '1';
        if (press.geometry?.viewportScale !== viewportScale) {
            press.viewport = element.getBoundingClientRect();
        }
        const bounds = press.viewport;
        if (clientX < bounds.left || clientX > bounds.right || clientY < bounds.top || clientY > bounds.bottom) {
            return null;
        }
        const scrollLeft = element.scrollLeft;
        const index = Math.round(scrollLeft / press.pageWidth);
        if (!press.geometry || press.geometry.page !== index || press.geometry.scrollLeft !== scrollLeft || press.geometry.viewportScale !== viewportScale) {
            const origin = getCell({ page: index, row: 0, column: 0 });
            if (!origin?.bounds.width || !origin.bounds.height) {
                return null;
            }
            press.geometry = { page: index, scrollLeft, first: origin.bounds, scale: origin.scale, viewportScale };
        }
        const { first, scale } = press.geometry;
        const { width, height } = tileSize(press.id, baseGrid);
        const offsetScale = scale / press.gridScale;
        const column = Math.max(0, Math.min(baseGrid.columns - width,
            Math.round((clientX - first.left - press.offsetX * offsetScale) / (first.width + gridGap * scale))));
        const row = Math.max(0, Math.min(baseGrid.rows - height,
            Math.round((clientY - first.top - press.offsetY * offsetScale) / (first.height + gridGap * scale))));
        const nearby = { page: index, row, column };
        setDragCell((previous) => previous && cellKey(previous) === cellKey(nearby) ? previous : nearby);
        const source = base.find((slot) => slot.id === press.id);
        if (source?.page === index && source.row === row && source.column === column) {
            return null;
        }

        if (press.placements.base !== base || press.placements.grid !== baseGrid) {
            press.placements = { base, grid: baseGrid, cells: new Map() };
        }
        const key = cellKey(nearby);
        const cache = press.placements.cells;
        if (cache.has(key)) {
            return cache.get(key) ?? null;
        }
        const cells = [nearby];
        if (source?.page !== index) {
            for (let r = 0; r <= baseGrid.rows - height; r++) {
                for (let c = 0; c <= baseGrid.columns - width; c++) {
                    if (r !== row || c !== column) {
                        cells.push({ page: index, row: r, column: c });
                    }
                }
            }
            cells.sort((a, b) => Math.hypot(a.row - row, a.column - column) - Math.hypot(b.row - row, b.column - column));
        }
        const budget = { remaining: 10_000 };
        for (const target of cells) {
            if (budget.remaining <= 0) {
                break;
            }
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

    const schedulePreview = () => {
        if (previewFrame.current !== null) return;
        previewFrame.current = requestAnimationFrame(() => {
            previewFrame.current = null;
            const press = gestureRef.current;
            if (!press?.active) return;
            const point = lastPoint.current;
            const placement = placementAt(point.x, point.y, press);
            const target = placement?.target ?? null;
            setHover((previous) => previous === target || (previous && target && cellKey(previous) === cellKey(target)) ? previous : target);
            setDraft((previous) => previous === placement?.next || (!previous && !placement) ? previous : placement?.next ?? null);
            x.set(point.x - press.offsetX);
            y.set(point.y - press.offsetY);
        });
    };

    const startPress = (event: PointerEvent<HTMLDivElement>, id: HomeTileId) => {
        if (!event.isPrimary || event.button !== 0 || gestureRef.current || resizing.current || saving.current || landing || blocked ||
            (event.target instanceof Element && event.target.closest('button, a[data-widget-interactive], input, select, textarea, [data-widget-interactive]'))) return;
        const tile = event.currentTarget;
        const origin = tile.getBoundingClientRect();
        const press: TileGesture = {
            id, pointer: event.pointerId, startX: event.clientX, startY: event.clientY,
            offsetX: event.clientX - origin.x, offsetY: event.clientY - origin.y, origin, gridScale: getGridScale(tile),
            active: false, held: false, viewport: null, pageWidth: 0, geometry: null,
            placements: { base, grid: baseGrid, cells: new Map() },
            timer: setTimeout(() => {
                if (gestureRef.current !== press || press.active) return;
                press.held = true;
                press.activate();
            }, holdDuration),
            activate: () => {
                const element = scrollRef.current;
                if (!element || gestureRef.current !== press || press.active) return;
                const preview = tile.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
                if (!preview) return;
                clearTimeout(press.timer);
                const bounds = tile.getBoundingClientRect();
                press.offsetX *= bounds.width / press.origin.width;
                press.offsetY *= bounds.height / press.origin.height;
                press.origin = bounds;
                press.gridScale = getGridScale(tile);
                press.viewport = element.getBoundingClientRect();
                press.pageWidth = element.clientWidth;
                press.active = true;
                suppressClickUntilRef.current = Infinity;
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
        gestureRef.current = press;
        lastPoint.current = { x: press.startX, y: press.startY };
    };

    const updateDrag = (event: PointerEvent<HTMLDivElement>) => {
        const press = gestureRef.current;
        if (!press || press.pointer !== event.pointerId) return;
        lastPoint.current = { x: event.clientX, y: event.clientY };
        if (!press.active) {
            if (event.pointerType !== 'mouse' && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > 8) {
                release();
                suppressClickUntilRef.current = Date.now() + 500;
            }
            return;
        }
        event.preventDefault();
        schedulePreview();
        const element = scrollRef.current;
        if (!element || !press.viewport) return;
        const { left, right } = press.viewport;
        const direction = event.clientX < left + 28 ? -1 : event.clientX > right - 28 ? 1 : 0;
        if (direction === edgeDirection.current) return;
        stopEdge();
        if (!direction) return;
        edgeDirection.current = direction;
        edgeTimer.current = setTimeout(() => {
            if (!gestureRef.current?.active) return;
            const index = Math.round(element.scrollLeft / element.clientWidth) + direction;
            if (index < 0 || index >= pageCount) return;
            showPage(index, false);
            requestAnimationFrame(() => {
                if (gestureRef.current === press) {
                    schedulePreview();
                }
            });
        }, 420);
    };

    const finishDrag = (event?: PointerEvent<HTMLDivElement>, cancel = false) => {
        if (event && event.pointerId !== gestureRef.current?.pointer) return;
        const press = release();
        if (!press?.active) return;
        const moved = event && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > 6;
        const placement = !cancel && moved && event ? placementAt(event.clientX, event.clientY, press) : null;
        const next = placement?.next;
        const landingCell = placement?.target ?? base.find((slot) => slot.id === press.id);
        if (landingCell && !next && currentPage !== landingCell.page) {
            showPage(landingCell.page, false);
        }
        const cell = landingCell ? getCell(landingCell) : null;
        const bounds = cell?.bounds;
        const scale = (cell?.scale ?? 1) / press.gridScale;
        setDrop(bounds ? {
            x: bounds.x - (press.origin.width * (1 - scale)) / 2,
            y: bounds.y - (press.origin.height * (1 - scale)) / 2, scale,
        } : { x: press.origin.x, y: press.origin.y, scale: 1 });
        setLanding(press.id);
        setFloating(null);
        setHover(null);
        setDragCell(null);
        if (next) {
            void save(next);
        }
        else {
            setDraft(null);
        }
    };

    useEffect(() => {
        const activeGestureRef = gestureRef;
        return () => {
            if (activeGestureRef.current) {
                clearTimeout(activeGestureRef.current.timer);
            }

            if (edgeTimer.current) {
                clearTimeout(edgeTimer.current);
            }

            if (previewFrame.current !== null) {
                cancelAnimationFrame(previewFrame.current);
            }
            activeGestureRef.current = null;
        };
    }, [gestureRef]);

    return { landing, drop, hover, dragCell, setDragCell, setHover, x, y, tilt, startPress, updateDrag, finishDrag, release, setLanding };
}
