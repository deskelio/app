import { gridGap, tileSize, type HomeCell, type HomeGridSize } from '@/utils/layout'
import type { HomeWidgetKind } from '@deskelio/shared'
import type { WidgetDropPoint } from '@/utils/widgets'
import { getGridScale, type HomeScrollRef } from './shared'

export function useHomeGridGeometry(scroll: HomeScrollRef, grid: HomeGridSize, columnMax: number, rowHeight: number) {
    const getCell = (cell: HomeCell) => {
        const surface = scroll.current?.querySelector<HTMLElement>(`[data-home-page-grid='${cell.page}']`);
        if (!surface) {
            return null;
        }
        const bounds = surface.getBoundingClientRect();
        const scale = getGridScale(surface);
        const width = Math.min(columnMax, Math.max(0, (surface.clientWidth - gridGap * (grid.columns - 1)) / grid.columns));
        const left = (surface.clientWidth - width * grid.columns - gridGap * (grid.columns - 1)) / 2;
        const top = (surface.clientHeight - rowHeight * grid.rows - gridGap * (grid.rows - 1)) / 2;
        return {
            bounds: new DOMRect(bounds.left + (left + cell.column * (width + gridGap)) * scale,
                bounds.top + (top + cell.row * (rowHeight + gridGap)) * scale, width * scale, rowHeight * scale),
            scale,
        };
    };

    const catalogCellAt = (kind: HomeWidgetKind, point: WidgetDropPoint): HomeCell | null => {
        const element = scroll.current;
        if (!element) {
            return null;
        }
        const bounds = element.getBoundingClientRect();
        if (point.x < bounds.left || point.x > bounds.right || point.y < bounds.top || point.y > bounds.bottom) {
            return null;
        }
        const page = Math.round(element.scrollLeft / element.clientWidth);
        const first = getCell({ page, row: 0, column: 0 });
        if (!first?.bounds.width || !first.bounds.height) {
            return null;
        }
        const span = tileSize(kind, { ...grid, widgets: undefined });
        return {
            page,
            column: Math.max(0, Math.min(grid.columns - span.width,
                Math.round((point.x - first.bounds.left) / (first.bounds.width + gridGap * first.scale) - span.width / 2))),
            row: Math.max(0, Math.min(grid.rows - span.height,
                Math.round((point.y - first.bounds.top) / (first.bounds.height + gridGap * first.scale) - span.height / 2))),
        };
    };

    return { getCell, catalogCellAt };
}
