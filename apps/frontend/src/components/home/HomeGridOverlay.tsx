import type { CSSProperties } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { HomeGridLayout, HomeTileId } from '@deskelio/shared'
import { isWidgetCellOccupied, type HomeCell, type HomeGridSize } from '@/utils/layout'
import { cn } from '@/utils/cn'

type Props = {
    index: number;
    grid: HomeGridSize;
    layout: HomeGridLayout;
    gridStyle: CSSProperties;
    floatingId?: HomeTileId;
};

const cellKey = ({ page, row, column }: HomeCell) => `${page}:${row}:${column}`;

const HomeGridOverlay = ({ index, grid, layout, gridStyle, floatingId }: Props) => {
    const reduceMotion = useReducedMotion();
    return (
        <motion.div
            aria-hidden
            className='pointer-events-none absolute inset-0 grid content-center justify-center'
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            style={{
                ...gridStyle,
                maskImage:
                    'radial-gradient(circle 240px at var(--grid-pointer-x, -300px) var(--grid-pointer-y, -300px), black 0%, rgba(0,0,0,.65) 45%, rgba(0,0,0,.18) 100%)',
            }}
        >
            {Array.from({ length: grid.rows * grid.columns }, (_, cell) => {
                const row = Math.floor(cell / grid.columns);
                const column = cell % grid.columns;
                const target = { page: index, row, column };
                const occupied = isWidgetCellOccupied(layout, target, grid, floatingId);
                return (
                    <div
                        key={cell}
                        data-home-cell={cellKey(target)}
                        className={cn(
                            'border border-transparent',
                            !occupied && 'border-dashed border-theme-border/55 bg-theme-surface/15',
                        )}
                        style={{ gridArea: `${row + 1} / ${column + 1}` }}
                    />
                );
            })}
        </motion.div>
    );
};

export default HomeGridOverlay;
