import { getHomeWidgetKind, getHomeWidgetLimit, homeGridLimit, isHomeWidget, type HomeWidgetId, type HomeGridField, type HomeGridLayout, type HomeTileId, type HomeTileSlot, type HomeWidgetSize } from '@nodus/shared';

export const gridGap = 8;
export type HomeWidgetDimensions = { widgetWidth?: number; widgetHeight?: number };
export type HomeGridSize = { columns: number; rows: number; clockSize?: HomeWidgetSize; weatherSize?: HomeWidgetSize;
    widgets?: Partial<Record<HomeWidgetId, HomeWidgetDimensions>> };
export type HomeCell = Pick<HomeTileSlot, 'page' | 'row' | 'column'>;

export function getHomeGridField(width: number): HomeGridField {
    return width >= 1024 ? 'homeDesktopGrid' : width >= 640 ? 'homeTabletGrid' : 'homeMobileGrid';
}

export function getHomeGridSize(width: number, height: number, field: HomeGridField): HomeGridSize {
    const maxColumns = field === 'homeDesktopGrid' ? homeGridLimit : field === 'homeTabletGrid' ? 8 : 4;
    return {
        columns: Math.max(1, Math.min(maxColumns, Math.floor((width + gridGap) / (88 + gridGap)))),
        rows: Math.max(1, Math.min(homeGridLimit, Math.floor((height + gridGap) / (100 + gridGap))))
    };
}

export function tileSize(id: HomeTileId, grid: HomeGridSize) {
    if (!isHomeWidget(id)) return { width: 1, height: 1 };
    const size = grid.widgets?.[id];
    const kind = getHomeWidgetKind(id);
    const fallback = kind === 'clock' ? grid.clockSize ?? '3x2' : kind === 'weather' ? grid.weatherSize ?? '2x2' : '3x2';
    return { width: Math.min(size?.widgetWidth ?? Number(fallback[0]), grid.columns), height: Math.min(size?.widgetHeight ?? 2, grid.rows) };
}

export function isWidgetCellOccupied(layout: HomeGridLayout, cell: HomeCell, grid: HomeGridSize, floating?: HomeTileId) {
    return layout.some((slot) => {
        if (slot.page !== cell.page || slot.id === floating || !isHomeWidget(slot.id)) return false;
        const { width, height } = tileSize(slot.id, grid);
        return cell.column >= slot.column && cell.column < slot.column + width &&
            cell.row >= slot.row && cell.row < slot.row + height;
    });
}

function overlaps(a: HomeTileSlot, b: HomeTileSlot, grid: HomeGridSize) {
    if (a.page !== b.page) return false;
    const first = tileSize(a.id, grid);
    const second = tileSize(b.id, grid);
    return a.column < b.column + second.width && b.column < a.column + first.width &&
        a.row < b.row + second.height && b.row < a.row + first.height;
}

function fits(slot: HomeTileSlot, grid: HomeGridSize) {
    const { width, height } = tileSize(slot.id, grid);
    return slot.page >= 0 && slot.page < homeGridLimit && slot.column >= 0 && slot.row >= 0 &&
        slot.column + width <= grid.columns && slot.row + height <= grid.rows;
}

export function moveHomeTile(layout: HomeGridLayout, id: HomeTileId, target: HomeCell, grid: HomeGridSize): HomeGridLayout | null {
    const source = layout.find((slot) => slot.id === id);
    if (!source) return null;
    const moved = { ...source, page: target.page, row: target.row, column: target.column };
    if (!fits(moved, grid)) return null;
    if (source.page === moved.page && source.row === moved.row && source.column === moved.column) return null;
    const blockedBy = layout.filter((slot) => slot.id !== id && overlaps(moved, slot, grid));
    if (!blockedBy.length) return layout.map((slot) => slot.id === id ? moved : slot);
    const fixed = [moved, ...layout.filter((slot) => slot.id !== id && !blockedBy.includes(slot))];
    const sourceCell = { page: source.page, row: source.row, column: source.column };
    const pages = [...new Set([source.page, target.page, ...layout.map(({ page }) => page)])];
    const largestFirst = (a: HomeTileSlot, b: HomeTileSlot) => {
        const first = tileSize(a.id, grid);
        const second = tileSize(b.id, grid);
        return second.width * second.height - first.width * first.height;
    };

    function placeOthers(displaced: HomeGridLayout, index: number, placed: HomeGridLayout): HomeGridLayout | null {
        if (index === displaced.length) return placed;
        const previous = displaced[index];
        const { id } = previous;
        const area = tileSize(id, grid);
        const candidates = blockedBy.includes(previous) ? [{ ...previous, ...sourceCell }] : [previous, { ...previous, ...sourceCell }];
        for (const page of pages) {
            for (let row = 0; row <= grid.rows - area.height; row++) {
                for (let column = 0; column <= grid.columns - area.width; column++) {
                    candidates.push({ ...previous, page, row, column });
                }
            }
        }
        for (const candidate of candidates) {
            if (!fits(candidate, grid) || placed.some((slot) => overlaps(slot, candidate, grid))) continue;
            const result = placeOthers(displaced, index + 1, [...placed, candidate]);
            if (result) return result;
        }
        return null;
    }

    const direct = placeOthers([...blockedBy].sort(largestFirst), 0, fixed);
    if (direct || source.page === target.page) return direct;
    // A large tile can need to reclaim the source page while other tiles swap sides.
    const affected = layout.filter((slot) => slot.id !== id && (slot.page === source.page || slot.page === target.page));
    return placeOthers(affected.sort(largestFirst), 0, fixed.filter((slot) => !affected.includes(slot)));
}

export function compactHomePages(layout: HomeGridLayout): HomeGridLayout {
    const pages = [...new Set(layout.map((slot) => slot.page))].sort((a, b) => a - b);
    return layout.map((slot) => ({ ...slot, page: pages.indexOf(slot.page) }));
}

export function resizeHomeWidget(ids: HomeTileId[], layout: HomeGridLayout, id: HomeWidgetId,
    dimensions: { width: number; height: number }, grid: HomeGridSize) {
    const limit = getHomeWidgetLimit(id);
    const dimensionsPatch = {
        widgetWidth: Math.max(2, Math.min(limit.width, dimensions.width)),
        widgetHeight: Math.max(1, Math.min(limit.height, dimensions.height))
    };
    const nextGrid = { ...grid, widgets: { ...grid.widgets, [id]: dimensionsPatch } };
    const span = tileSize(id, nextGrid);
    const resized = layout.map((slot) => slot.id !== id ? slot : ({
        ...slot, ...dimensionsPatch, column: Math.min(slot.column, grid.columns - span.width),
        row: Math.min(slot.row, grid.rows - span.height)
    }));
    return buildHomeGrid(ids, nextGrid, resized, null, id);
}

export function buildHomeGrid(ids: HomeTileId[], grid: HomeGridSize, saved: HomeGridLayout | null, seed: HomeGridLayout | null, priority?: HomeTileId): HomeGridLayout {
    const preferred = [...(saved ?? seed ?? [])].sort((a, b) => a.page - b.page || a.row - b.row || a.column - b.column);
    const ordered = [...new Set([...preferred.map((slot) => slot.id), ...ids])].filter((id) => ids.includes(id));
    const layout: HomeGridLayout = [];
    const available = (slot: HomeTileSlot) => fits(slot, grid) && !layout.some((item) => overlaps(item, slot, grid));
    if (!saved && !seed) {
        const clock = ids.find((id): id is HomeWidgetId => getHomeWidgetKind(id) === 'clock');
        if (clock) {
            const { width } = tileSize(clock, grid);
            layout.push({
                id: clock,
                ...grid.widgets?.[clock],
                page: 0,
                row: 0,
                column: Math.floor((grid.columns - width) / 2)
            });
        }
    }
    if (saved) {
        const first = preferred.find((slot) => slot.id === priority);
        for (const slot of first ? [first, ...preferred.filter((slot) => slot !== first)] : preferred) {
            if (ids.includes(slot.id) && available(slot)) layout.push(slot);
        }
    }
    for (const id of ordered) {
        if (layout.some((slot) => slot.id === id)) continue;
        const cellsPerPage = grid.columns * grid.rows;
        for (let index = 0; index < homeGridLimit * cellsPerPage; index++) {
            const dimensions = isHomeWidget(id) ? grid.widgets?.[id] : undefined;
            const slot = { id, ...dimensions, page: Math.floor(index / cellsPerPage), row: Math.floor(index / grid.columns) % grid.rows, column: index % grid.columns };
            if (!available(slot)) continue;
            layout.push(slot);
            break;
        }
    }
    const compact = compactHomePages(layout);
    if ((saved || seed) && compact.some(({ page }) => page > 0)) {
        const automatic = buildHomeGrid(ids, grid, null, null);
        if (automatic.every(({ page }) => page === 0)) return automatic;
    }
    return compact;
}
