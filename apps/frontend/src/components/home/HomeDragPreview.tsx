import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion, type MotionValue } from 'motion/react'
import type { HomeTileId } from '@deskelio/shared'

export interface Floating {
    id: HomeTileId;
    bounds: DOMRect;
    preview: HTMLElement;
}

interface Props {
    floating: Floating | null;
    drop: { x: number; y: number; scale: number };
    x: MotionValue<number>;
    y: MotionValue<number>;
    tilt: MotionValue<number>;
    onExitComplete: () => void;
}

const HomeDragPreview = ({ floating, drop, x, y, tilt, onExitComplete }: Props) => {
    const reduceMotion = useReducedMotion();
    return createPortal(
        <AnimatePresence custom={drop} onExitComplete={onExitComplete}>
            {floating && (
                <motion.div
                    key={floating.id}
                    aria-hidden
                    inert
                    initial={{ scale: 1 }}
                    animate={{ scale: reduceMotion ? 1 : 1.04 }}
                    exit='drop'
                    custom={drop}
                    variants={{
                        drop: (target: { x: number; y: number; scale: number }) => ({
                            ...target,
                            rotate: 0,
                            transition: reduceMotion
                                ? { duration: 0 }
                                : { duration: 0.16, ease: 'easeOut' },
                        }),
                    }}
                    transition={{ duration: reduceMotion ? 0 : 0.1, ease: 'easeOut' }}
                    style={{
                        x,
                        y,
                        rotate: reduceMotion ? 0 : tilt,
                        width: floating.bounds.width,
                        height: floating.bounds.height,
                    }}
                    className='pointer-events-none fixed left-0 top-0 z-200 font-mono text-theme-text shadow-lg will-change-transform [contain:layout_paint]'
                >
                    <div
                        className='h-full'
                        ref={(node) => {
                            if (node) {
                                node.replaceChildren(floating.preview);
                            }
                        }}
                    />
                </motion.div>
            )}
        </AnimatePresence>,
        document.body,
    );
};

export default HomeDragPreview;
