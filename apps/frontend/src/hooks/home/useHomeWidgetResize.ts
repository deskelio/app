import { useRef, useState, type Dispatch, type PointerEvent, type RefObject, type SetStateAction } from 'react'
import { getHomeWidgetKind, getHomeWidgetLimit, type HomeGridLayout, type HomeTileId, type HomeWidgetId } from '@deskelio/shared'
import { gridGap, resizeHomeWidget, tileSize, type HomeGridSize } from '@/utils/layout'
import { getWidgetDefinition } from '@/utils/widgets'
import { getGridScale, type HomeScrollRef, type TileGesture } from './shared'

interface ResizeGesture {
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
}

interface UseHomeWidgetResizeProps {
    scroll: HomeScrollRef;
    gesture: RefObject<TileGesture | null>;
    saving: RefObject<boolean>;
    suppressClickUntil: RefObject<number>;
    ids: HomeTileId[];
    base: HomeGridLayout;
    baseGrid: HomeGridSize;
    grid: HomeGridSize;
    setDraft: Dispatch<SetStateAction<HomeGridLayout | null>>;
    save: (next: HomeGridLayout) => Promise<unknown>;
}

export function useHomeWidgetResize({
    scroll: scrollRef,
    gesture, saving,
    suppressClickUntil: suppressClickUntilRef,
    ids,
    base,
    baseGrid,
    grid,
    setDraft,
    save
}: UseHomeWidgetResizeProps) {
    const resizing = useRef<ResizeGesture | null>(null);
    const [resizingId, setResizingId] = useState<HomeWidgetId | null>(null);

    const startResize = (event: PointerEvent<HTMLButtonElement>, id: HomeWidgetId) => {
        if (
            !event.isPrimary
            || event.button !== 0
            || saving.current
            || resizing.current
            || gesture.current
            || !scrollRef.current
            || !getWidgetDefinition(getHomeWidgetKind(id))?.capabilities.resizable
        ) return;

        const tile = event.currentTarget.closest('[data-home-tile]');
        const bounds = tile?.getBoundingClientRect();
        if (!tile || !bounds) return;

        const gap = gridGap * getGridScale(tile);

        event.stopPropagation();
        event.preventDefault();

        const { width, height } = tileSize(id, baseGrid);
        const preferred = baseGrid.widgets?.[id];
        const preferredWidth = preferred?.widgetWidth ?? tileSize(id, { ...baseGrid, columns: getHomeWidgetLimit(id).width }).width;
        const preferredHeight = preferred?.widgetHeight ?? tileSize(id, { ...baseGrid, rows: getHomeWidgetLimit(id).height }).height;

        resizing.current = {
            id, pointer: event.pointerId, x: event.clientX, y: event.clientY,
            pitchX: (bounds.width + gap) / width, pitchY: (bounds.height + gap) / height,
            width, height, preferredWidth, preferredHeight,
            requestedWidth: preferredWidth, requestedHeight: preferredHeight, next: null,
        };

        scrollRef.current.setPointerCapture(event.pointerId);
        setResizingId(id);
    };

    const updateResize = (event: PointerEvent<HTMLDivElement>) => {
        const resize = resizing.current;
        if (!resize || resize.pointer !== event.pointerId) return;

        const limit = getHomeWidgetLimit(resize.id);
        const width = Math.max(2, Math.min(limit.width, grid.columns, resize.width + Math.round((event.clientX - resize.x) / resize.pitchX)));
        const height = Math.max(1, Math.min(limit.height, grid.rows, resize.height + Math.round((event.clientY - resize.y) / resize.pitchY)));

        const requested = {
            width: grid.columns < 3 || width === resize.width ? resize.preferredWidth : width,
            height: grid.rows < 2 || height === resize.height ? resize.preferredHeight : height,
        };

        if (requested.width === resize.requestedWidth && requested.height === resize.requestedHeight) return;

        resize.requestedWidth = requested.width;
        resize.requestedHeight = requested.height;
        resize.next = requested.width === resize.preferredWidth && requested.height === resize.preferredHeight
            ? null
            : resizeHomeWidget(ids, base, resize.id, requested, baseGrid);

        setDraft(resize.next);
    };

    const endResize = (cancel = false) => {
        const resize = resizing.current;
        if (!resize) return;

        resizing.current = null;
        suppressClickUntilRef.current = Date.now() + 500;

        if (scrollRef.current?.hasPointerCapture(resize.pointer)) {
            scrollRef.current.releasePointerCapture(resize.pointer);
        }

        setResizingId(null);

        if (!cancel && resize.next) {
            save(resize.next);
        } else {
            setDraft(null);
        }
    };

    return {
        resizing,
        resizingId,
        startResize,
        updateResize,
        endResize
    };
}
