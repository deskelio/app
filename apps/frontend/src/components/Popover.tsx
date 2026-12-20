import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/utils/cn'
import { useOverlayDismiss } from '@/hooks/useOverlayDismiss'
import { useOverlayFocus } from '@/hooks/useOverlayFocus'
import { usePopoverPosition } from '@/hooks/usePopoverPosition'

export default function Popover({ anchor, label, onClose, className, children }: {
    anchor: DOMRect;
    label: string;
    onClose: () => void;
    className?: string;
    children: ReactNode;
}) {
    const layerRef = useRef<HTMLDivElement>(null);
    usePopoverPosition(layerRef, anchor, onClose);
    useOverlayFocus({ layerRef, autoFocus: false });
    useEffect(() => {
        const frame = requestAnimationFrame(() => layerRef.current?.focus({ preventScroll: true }));
        return () => cancelAnimationFrame(frame);
    }, []);
    useOverlayDismiss({ layerRef, onDismiss: onClose, focusOutside: true });

    return createPortal(<div ref={layerRef} role='dialog' aria-label={label} tabIndex={-1}
        className={cn('fixed z-150 max-h-[calc(100dvh_-_24px)] max-w-[calc(100vw_-_24px)] overflow-y-auto overscroll-contain shadow-2xl outline-none', className)}>
        {children}
    </div>, document.body);
}
