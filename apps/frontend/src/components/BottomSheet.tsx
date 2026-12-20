import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { cn } from '@/utils/cn'
import { useOverlayDismiss } from '@/hooks/useOverlayDismiss'

export default function BottomSheet({ label, onClose, compact = false, closeOnBackdrop = false, children }: {
    label: string;
    onClose: () => void;
    compact?: boolean;
    closeOnBackdrop?: boolean;
    children: ReactNode;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const animationRef = useRef<{ stop: () => void } | null>(null);
    const closing = useRef(false);
    const reduceMotion = useReducedMotion();
    const y = useMotionValue(window.innerHeight);
    const close = useCallback(() => {
        if (closing.current) return;
        closing.current = true;
        animationRef.current?.stop();
        const animation = animate(y, window.innerHeight, { duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' });
        animationRef.current = animation;
        void animation.then(onClose);
    }, [onClose, reduceMotion, y]);
    useOverlayDismiss({ layerRef: dialogRef, onDismiss: close, outside: closeOnBackdrop, escape: false, nativeBackdrop: true });

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        const previousFocus = document.activeElement;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closing.current = false;
        dialog?.showModal();
        y.set(reduceMotion ? 0 : window.innerHeight);
        animationRef.current = animate(y, 0, { duration: reduceMotion ? 0 : 0.25, ease: 'easeOut' });
        return () => {
            animationRef.current?.stop();
            dialog?.close();
            document.body.style.overflow = overflow;
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
                previousFocus.focus({ preventScroll: true });
            }
        };
    }, [reduceMotion, y]);

    useEffect(() => {
        const scroll = scrollRef.current;
        if (!scroll) return;
        let gesture: { x: number; y: number; at: number; dragging: boolean } | null = null;
        const start = (event: TouchEvent) => {
            if (closing.current || event.touches.length !== 1 || scroll.scrollTop > 0) return;
            if (event.target instanceof Element && event.target.closest('button, a, input, textarea, select')) return;
            const touch = event.touches[0];
            gesture = { x: touch.clientX, y: touch.clientY, at: performance.now(), dragging: false };
        };
        const move = (event: TouchEvent) => {
            if (!gesture || event.touches.length !== 1 || closing.current) return;
            const touch = event.touches[0];
            const distance = touch.clientY - gesture.y;
            if (!gesture.dragging) {
                if (scroll.scrollTop > 0 || distance < -8 || Math.abs(touch.clientX - gesture.x) > Math.max(12, distance)) {
                    gesture = null;
                    return;
                }
                if (distance < 8) return;
                gesture.dragging = true;
                animationRef.current?.stop();
            }
            if (event.cancelable) event.preventDefault();
            y.set(Math.max(0, distance));
        };
        const finish = (event: TouchEvent) => {
            if (!gesture) return;
            const { dragging, at } = gesture;
            gesture = null;
            if (!dragging || closing.current) return;
            const distance = y.get();
            const velocity = distance / Math.max(1, performance.now() - at);
            if (event.type !== 'touchcancel' && (distance > Math.min(160, compact ? (dialogRef.current?.clientHeight ?? window.innerHeight) * 0.3 : window.innerHeight * 0.2) || (distance > 50 && velocity > 0.6))) {
                close();
            } else {
                animationRef.current = animate(y, 0, { duration: reduceMotion ? 0 : 0.2, ease: 'easeOut' });
            }
        };
        scroll.addEventListener('touchstart', start, { passive: true });
        scroll.addEventListener('touchmove', move, { passive: false });
        scroll.addEventListener('touchend', finish);
        scroll.addEventListener('touchcancel', finish);
        return () => {
            scroll.removeEventListener('touchstart', start);
            scroll.removeEventListener('touchmove', move);
            scroll.removeEventListener('touchend', finish);
            scroll.removeEventListener('touchcancel', finish);
        };
    }, [close, compact, reduceMotion, y]);

    return createPortal(<motion.dialog ref={dialogRef} aria-label={label} aria-modal='true' tabIndex={-1}
        onCancel={(event) => { event.preventDefault(); close(); }} style={{ y }}
        className={cn('fixed inset-x-0 bottom-0 top-5 m-0 h-[calc(100dvh-20px)] max-h-[calc(100dvh-20px)] w-screen max-w-none overflow-hidden border-0 bg-theme-surface p-0 text-theme-text outline-none backdrop:bg-black/70', compact && 'top-auto h-auto')}>
        <div ref={scrollRef} className={cn('overflow-y-auto overscroll-contain', compact ? 'max-h-[calc(100dvh-20px)]' : 'h-full')}>{children}</div>
    </motion.dialog>, document.body);
}
