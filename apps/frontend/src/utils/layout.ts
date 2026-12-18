import { getHomeWidgetKind, getHomeWidgetLimit, homeAppPaths, homeGridLimit, homeWidgetsLimit, isHomeWidget, type HomeWidgetId, type HomeGridField, type HomeGridLayout, type HomeTileId, type HomeTileSlot } from '@deskelio/shared'

export const gridGap = 8;

export interface HomeWidgetDimensions {
    widgetWidth?: number;
    widgetHeight?: number;
}

export interface HomeGridSize { columns: number; rows: number;
    widgets?: Partial<Record<HomeWidgetId, HomeWidgetDimensions>> }
export type HomeCell = Pick<HomeTileSlot, 'page' | 'row' | 'column'>;

export const getHomeGridField = (width: number): HomeGridField => {
    return width >= 1024 ? 'homeDesktopGrid' : width >= 640 ? 'homeTabletGrid' : 'homeMobileGrid';
};

export const getHomeGridSize = (width: number, height: number, field: HomeGridField): HomeGridSize => {
    const maxColumns = field === 'homeDesktopGrid' ? homeAppPaths.length + homeWidgetsLimit : field === 'homeTabletGrid' ? 8 : 4;
    return {
        columns: Math.max(1, Math.min(maxColumns, Math.floor((width + gridGap) / (88 + gridGap)))),
        rows: Math.max(1, Math.min(homeGridLimit, Math.floor((height + gridGap) / (100 + gridGap))))
    };
};

export const tileSize = (id: HomeTileId, grid: HomeGridSize) => {
    if (!isHomeWidget(id)) {
        return { width: 1, height: 1 };
    }
    const size = grid.widgets?.[id];
    const kind = getHomeWidgetKind(id);
    const width = kind === 'weather' ? 2 : kind === 'clock' || kind === 'image' ? 3 : 4;
    const height = kind === 'clock' || kind === 'weather' || kind === 'image' ? 2 : 3;
    return { width: Math.min(size?.widgetWidth ?? width, grid.columns), height: Math.min(size?.widgetHeight ?? height, grid.rows) };
};

export const isWidgetCellOccupied = (layout: HomeGridLayout, cell: HomeCell, grid: HomeGridSize, floating?: HomeTileId) => {
    return layout.some((slot) => {
        if (slot.page !== cell.page || slot.id === floating || !isHomeWidget(slot.id)) {
            return false;
        }
        const { width, height } = tileSize(slot.id, grid);
        return cell.column >= slot.column && cell.column < slot.column + width &&
            cell.row >= slot.row && cell.row < slot.row + height;
    });
};

const overlaps = (a: HomeTileSlot, b: HomeTileSlot, grid: HomeGridSize) => {
    if (a.page !== b.page) {
        return false;
    }
    const first = tileSize(a.id, grid);
    const second = tileSize(b.id, grid);
    return a.column < b.column + second.width && b.column < a.column + first.width &&
        a.row < b.row + second.height && b.row < a.row + first.height;
};

const fits = (slot: HomeTileSlot, grid: HomeGridSize) => {
    const { width, height } = tileSize(slot.id, grid);
    return slot.page >= 0 && slot.page < homeGridLimit && slot.column >= 0 && slot.row >= 0 &&
        slot.column + width <= grid.columns && slot.row + height <= grid.rows;
};

export interface PlacementBudget {
    remaining: number;
}

export const moveHomeTile = (layout: HomeGridLayout, id: HomeTileId, target: HomeCell, grid: HomeGridSize,
    budget: PlacementBudget = { remaining: 10_000 }): HomeGridLayout | null => {
    const source = layout.find((slot) => slot.id === id);
    if (!source) {
        return null;
    }
    const moved = { ...source, page: target.page, row: target.row, column: target.column };
    if (!fits(moved, grid)) {
        return null;
    }

    if (source.page === moved.page && source.row === moved.row && source.column === moved.column) {
        return null;
    }
    const blockedBy = layout.filter((slot) => slot.id !== id && overlaps(moved, slot, grid));
    if (!blockedBy.length) {
        return layout.map((slot) => slot.id === id ? moved : slot);
    }
    const fixed = [moved, ...layout.filter((slot) => slot.id !== id && !blockedBy.includes(slot))];
    const sourceCell = { page: source.page, row: source.row, column: source.column };
    const pages = [...new Set([source.page, target.page, ...layout.map(({ page }) => page)])];
    const largestFirst = (a: HomeTileSlot, b: HomeTileSlot) => {
        const first = tileSize(a.id, grid);
        const second = tileSize(b.id, grid);
        return second.width * second.height - first.width * first.height;
    };

    const rearrange = (displaced: HomeGridLayout, placed: HomeGridLayout): HomeGridLayout | null => {
        const occupied = new Uint16Array(homeGridLimit * grid.rows);
        const mark = (slot: HomeTileSlot, width: number, height: number, add: boolean) => {
            const mask = ((1 << width) - 1) << slot.column;
            for (let row = slot.row; row < slot.row + height; row++) {
                const index = slot.page * grid.rows + row;
                if (add) {
                    occupied[index] |= mask;
                }
                else {
                    occupied[index] &= ~mask;
                }
            }
        };
        for (const slot of placed) {
            const { width, height } = tileSize(slot.id, grid);
            mark(slot, width, height, true);
        }
        const choices = displaced.map((previous) => {
            const { width, height } = tileSize(previous.id, grid);
            const candidates: HomeGridLayout = [];
            const seen = new Set<number>();
            const add = (page: number, row: number, column: number) => {
                if (row < 0 || column < 0 || row + height > grid.rows || column + width > grid.columns) return;
                const key = (page * grid.rows + row) * grid.columns + column;
                if (seen.has(key)) return;
                seen.add(key);
                const mask = ((1 << width) - 1) << column;
                const start = page * grid.rows + row;
                for (let index = start; index < start + height; index++) {
                    if (occupied[index] & mask) return;
                }
                candidates.push({ ...previous, page, row, column });
            };
            if (!blockedBy.includes(previous)) {
                add(previous.page, previous.row, previous.column);
            }
            add(sourceCell.page, sourceCell.row, sourceCell.column);
            for (const page of pages) {
                for (let row = 0; row <= grid.rows - height; row++) {
                    for (let column = 0; column <= grid.columns - width; column++) add(page, row, column);
                }
            }
            return { width, height, candidates };
        });
        const failed = new Set<string>();
        const place = (index: number): boolean => {
            if (index === choices.length) {
                return true;
            }
            const key = `${index}:${occupied.join(',')}`;
            if (failed.has(key)) {
                return false;
            }
            const { width, height, candidates } = choices[index];
            for (const candidate of candidates) {
                if (budget.remaining-- <= 0) {
                    return false;
                }
                const mask = ((1 << width) - 1) << candidate.column;
                const start = candidate.page * grid.rows + candidate.row;
                let blocked = false;
                for (let row = start; row < start + height; row++) {
                    if (occupied[row] & mask) {
                        blocked = true;
                        break;
                    }
                }
                if (blocked) {
                    continue;
                }
                mark(candidate, width, height, true);
                placed.push(candidate);
                if (place(index + 1)) {
                    return true;
                }
                placed.pop();
                mark(candidate, width, height, false);
            }
            failed.add(key);
            return false;
        };
        return place(0) ? placed : null;
    };

    const direct = rearrange([...blockedBy].sort(largestFirst), fixed);
    if (direct || source.page === target.page || budget.remaining <= 0) {
        return direct;
    }
    const affected = layout.filter((slot) => slot.id !== id && (slot.page === source.page || slot.page === target.page));
    return rearrange(affected.sort(largestFirst), fixed.filter((slot) => !affected.includes(slot)));
};

export const compactHomePages = (layout: HomeGridLayout): HomeGridLayout => {
    const pages = [...new Set(layout.map((slot) => slot.page))].sort((a, b) => a - b);
    return layout.map((slot) => ({ ...slot, page: pages.indexOf(slot.page) }));
};

export const resizeHomeWidget = (ids: HomeTileId[], layout: HomeGridLayout, id: HomeWidgetId,
    dimensions: { width: number; height: number }, grid: HomeGridSize) => {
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
};

export const buildHomeGrid = (ids: HomeTileId[], grid: HomeGridSize, saved: HomeGridLayout | null, seed: HomeGridLayout | null, priority?: HomeTileId): HomeGridLayout => {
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
            if (ids.includes(slot.id) && available(slot)) {
                layout.push(slot);
            }
        }
    }
    for (const id of ordered) {
        if (layout.some((slot) => slot.id === id)) {
            continue;
        }
        const cellsPerPage = grid.columns * grid.rows;
        for (let index = 0; index < homeGridLimit * cellsPerPage; index++) {
            const dimensions = isHomeWidget(id) ? grid.widgets?.[id] : undefined;
            const slot = { id, ...dimensions, page: Math.floor(index / cellsPerPage), row: Math.floor(index / grid.columns) % grid.rows, column: index % grid.columns };
            if (!available(slot)) {
                continue;
            }
            layout.push(slot);
            break;
        }
    }
    const compact = compactHomePages(layout);
    if ((saved || seed) && compact.some(({ page }) => page > 0)) {
        const automatic = buildHomeGrid(ids, grid, null, null);
        if (automatic.every(({ page }) => page === 0)) {
            return automatic;
        }
    }
    return compact;
};
