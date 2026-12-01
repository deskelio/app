import { describe, expect, it } from 'vitest';
import type { HomeGridLayout, HomeTileId } from '@nodus/shared';
import { buildHomeGrid, getHomeGridField, getHomeGridSize, moveHomeTile, tileSize } from '../src/utils/home-grid';

const grid = { columns: 4, rows: 3 };
const ids: HomeTileId[] = ['clock', '/apps/todos', '/apps/settings'];

function expectValid(layout: HomeGridLayout) {
    expect(new Set(layout.map(slot => slot.id)).size).toBe(layout.length);
    const occupied = new Set<string>();
    for (const slot of layout) {
        const size = tileSize(slot.id, grid);
        expect(slot.column).toBeGreaterThanOrEqual(0);
        expect(slot.row).toBeGreaterThanOrEqual(0);
        expect(slot.column + size.width).toBeLessThanOrEqual(grid.columns);
        expect(slot.row + size.height).toBeLessThanOrEqual(grid.rows);
        for (let row = slot.row; row < slot.row + size.height; row++) {
            for (let column = slot.column; column < slot.column + size.width; column++) {
                const key = `${slot.page}:${row}:${column}`;
                expect(occupied.has(key)).toBe(false);
                occupied.add(key);
            }
        }
    }
}

describe('home grid', () => {
    it.each([[639, 'homeMobileGrid'], [640, 'homeTabletGrid'], [1023, 'homeTabletGrid'], [1024, 'homeDesktopGrid']])(
        'selects the layout at width %i', (width, field) => expect(getHomeGridField(Number(width))).toBe(field)
    );
    it('keeps at least one cell and caps mobile columns', () => {
        expect(getHomeGridSize(0, 0, 'homeMobileGrid')).toEqual({ columns: 1, rows: 1 });
        expect(getHomeGridSize(4000, 1000, 'homeMobileGrid').columns).toBe(4);
    });
    it('places all tiles without overlapping the clock', () => {
        const layout = buildHomeGrid(ids, grid, null, null);
        expect(layout.map(slot => slot.id).sort()).toEqual([...ids].sort());
        expectValid(layout);
    });
    it('repairs overlapping saved positions and ignores removed tiles', () => {
        const saved: HomeGridLayout = [
            { id: 'clock', page: 0, row: 0, column: 0 },
            { id: '/apps/todos', page: 0, row: 0, column: 0 },
            { id: '/apps/admin', page: 0, row: 2, column: 3 }
        ];
        const layout = buildHomeGrid(ids, grid, saved, null);
        expect(layout.map(slot => slot.id).sort()).toEqual([...ids].sort());
        expectValid(layout);
    });
    it('relocates a tile displaced by a move without mutating the saved layout', () => {
        const saved: HomeGridLayout = [
            { id: '/apps/todos', page: 0, row: 0, column: 0 },
            { id: '/apps/settings', page: 0, row: 0, column: 1 }
        ];
        const original = structuredClone(saved);
        const result = moveHomeTile(saved, '/apps/todos', { page: 0, row: 0, column: 1 }, grid);
        expect(result).not.toBeNull();
        expect(result?.find(slot => slot.id === '/apps/todos')?.column).toBe(1);
        expectValid(result!);
        expect(saved).toEqual(original);
    });
    it('moves a tile to another page', () => {
        const saved: HomeGridLayout = [{ id: '/apps/todos', page: 0, row: 0, column: 0 }];
        expect(moveHomeTile(saved, '/apps/todos', { page: 1, row: 1, column: 1 }, grid))
            .toEqual([{ id: '/apps/todos', page: 1, row: 1, column: 1 }]);
    });
    it.each([{ page: 0, row: -1, column: 0 }, { page: 0, row: 0, column: 4 }, { page: 13, row: 0, column: 0 }])(
        'rejects a move outside the grid: %j', target => {
            const saved: HomeGridLayout = [{ id: '/apps/todos', page: 0, row: 0, column: 0 }];
            expect(moveHomeTile(saved, '/apps/todos', target, grid)).toBeNull();
        }
    );
    it('rejects moving an oversized widget into a full page', () => {
        const saved: HomeGridLayout = [
            { id: 'clock', page: 0, row: 0, column: 0 },
            { id: 'weather', page: 1, row: 0, column: 0 }
        ];
        expect(moveHomeTile(saved, 'clock', { page: 1, row: 0, column: 0 }, { columns: 2, rows: 2 })).not.toBeNull();
        expect(moveHomeTile(saved, 'clock', { page: 0, row: 0, column: 1 }, { columns: 2, rows: 2 })).toBeNull();
    });
});
