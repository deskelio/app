import type { RefObject } from 'react'
import type { HomeGridLayout, HomeTileId } from '@deskelio/shared'
import type { HomeCell, HomeGridSize } from '@/utils/layout'

export interface Placement {
    target: HomeCell;
    next: HomeGridLayout;
}

export interface HomeCellBounds {
    bounds: DOMRect;
    scale: number;
}

export type HomeScrollRef = RefObject<HTMLDivElement | null>;

export interface TileGesture {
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
    placements: { base: HomeGridLayout; grid: HomeGridSize; cells: Map<string, Placement | null> };
}

export const holdDuration = 300;
export const cellKey = ({ page, row, column }: HomeCell) => `${page}:${row}:${column}`;
export const getGridScale = (element: Element | null) => {
    const surface = element?.closest<HTMLElement>('[data-home-viewport]');
    return surface?.offsetWidth ? surface.getBoundingClientRect().width / surface.offsetWidth : 1;
};
