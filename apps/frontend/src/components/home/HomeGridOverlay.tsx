import type { CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { HomeGridLayout, HomeTileId } from '@deskelio/shared'
import { isWidgetCellOccupied, tileSize, type HomeCell, type HomeGridSize } from '@/utils/layout'

type Props = {
    anchor: HomeCell;
    grid: HomeGridSize;
    layout: HomeGridLayout;
    gridStyle: CSSProperties;
    floatingId: HomeTileId;
};

const HomeGridOverlay = ({ anchor, grid, layout, gridStyle, floatingId }: Props) => {
    const reduceMotion = useReducedMotion();
    const { width, height } = tileSize(floatingId, grid);
    const cells: HomeCell[] = [];
    // Mount only the nearby cells, rather than a full grid hidden by a CSS mask.
    for (let row = Math.max(0, anchor.row - 1); row < Math.min(grid.rows, anchor.row + height + 1); row++) {
        for (let column = Math.max(0, anchor.column - 1); column < Math.min(grid.columns, anchor.column + width + 1); column++) {
            cells.push({ page: anchor.page, row, column });
        }
    }

    return <motion.div aria-hidden className='pointer-events-none absolute inset-0 grid content-center justify-center' style={gridStyle}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.14 }}>
        <AnimatePresence propagate>
            {cells.map((cell) => {
                const distance = Math.hypot(
                    Math.max(anchor.row - cell.row, cell.row - (anchor.row + height - 1), 0),
                    Math.max(anchor.column - cell.column, cell.column - (anchor.column + width - 1), 0),
                );
                const occupied = isWidgetCellOccupied(layout, cell, grid, floatingId);
                return <motion.div key={`${cell.row}:${cell.column}`}
                    initial={{ opacity: 0 }} animate={{ opacity: occupied ? 0 : distance === 0 ? 0.9 : distance > 1 ? 0.2 : 0.45 }}
                    exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.14, ease: 'easeOut' }}
                    className='border border-dashed border-theme-border/70 bg-theme-surface/15'
                    style={{ gridArea: `${cell.row + 1} / ${cell.column + 1}` }} />;
            })}
        </AnimatePresence>
    </motion.div>;
};

export default HomeGridOverlay;
