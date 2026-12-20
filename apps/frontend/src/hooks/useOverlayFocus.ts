import { useLayoutEffect, useEffectEvent, type KeyboardEvent, type RefObject } from 'react'

interface UseOverlayFocusProps {
    layerRef: RefObject<HTMLElement | null>;
    initialFocus?: () => HTMLElement | null;
    autoFocus?: boolean;
    trap?: boolean;
}

export function useOverlayFocus({
    layerRef,
    initialFocus,
    autoFocus = true,
    trap = false
}: UseOverlayFocusProps) {
    const focusInitial = useEffectEvent(() => {
        return (initialFocus?.() ?? layerRef.current)?.focus({ preventScroll: true })
    });

    useLayoutEffect(() => {
        const layer = layerRef.current;
        const previous = document.activeElement;

        if (autoFocus) {
            focusInitial();
        }

        return () => {
            const active = document.activeElement;
            
            if (
                previous instanceof HTMLElement && previous.isConnected
                && (active === document.body || (active instanceof Node && layer?.contains(active)))
            ) {
                previous.focus({ preventScroll: true });
            }
        };
    }, [layerRef, autoFocus]);

    const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (!trap || event.key !== 'Tab') return;

        const layer = layerRef.current;
        if (!layer) return;
        
        const controls = [...layer.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        )].filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0);
        
        const first = controls[0];
        const last = controls[controls.length - 1];

        if (!first) {
            event.preventDefault();
            layer.focus();
        } else if (event.shiftKey && (document.activeElement === first || document.activeElement === layer)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };
    
    return { onKeyDown };
}
