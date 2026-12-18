import { useEffect, useEffectEvent } from 'react'

interface useOverlayDismissProps {
    layerRef: React.RefObject<HTMLElement | null>;
    onDismiss: () => void;
    outside?: boolean;
    escape?: boolean;
    focusOutside?: boolean;
    nativeBackdrop?: boolean;
}

export function useOverlayDismiss({
    layerRef,
    onDismiss,
    outside = true,
    escape = true,
    focusOutside = false,
    nativeBackdrop = false
}: useOverlayDismissProps) {
    const dismiss = useEffectEvent(onDismiss);

    useEffect(() => {
        const layer = layerRef.current;
        if (!layer) return;

        let backdropPress = false;
        const isOutside = (event: PointerEvent) => {
            if (!(event.target instanceof Node)) {
                return false;
            }

            if (!layer.contains(event.target)) {
                return true;
            }

            if (!nativeBackdrop || event.target !== layer) {
                return false;
            }

            const bounds = layer.getBoundingClientRect();
            return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
        };

        const pointerdown = (event: PointerEvent) => {
            backdropPress = isOutside(event);
            if (outside && !nativeBackdrop && backdropPress) {
                dismiss();
            }
        };

        const pointerup = (event: PointerEvent) => {
            if (outside && nativeBackdrop && backdropPress && isOutside(event)) {
                dismiss();
            }
        
            backdropPress = false;
        };
        
        const pointercancel = () => { backdropPress = false; };
        const keydown = (event: KeyboardEvent) => {
            if (!escape || event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            dismiss();
        };
        
        const focusout = (event: FocusEvent) => {
            if (focusOutside && event.relatedTarget instanceof Node && !layer.contains(event.relatedTarget)) {
                dismiss();
            }
        };

        document.addEventListener('pointerdown', pointerdown);
        document.addEventListener('pointerup', pointerup);
        document.addEventListener('pointercancel', pointercancel);
        document.addEventListener('keydown', keydown);
        layer.addEventListener('focusout', focusout);
        
        return () => {
            document.removeEventListener('pointerdown', pointerdown);
            document.removeEventListener('pointerup', pointerup);
            document.removeEventListener('pointercancel', pointercancel);
            document.removeEventListener('keydown', keydown);
            layer.removeEventListener('focusout', focusout);
        };
    }, [layerRef, outside, escape, focusOutside, nativeBackdrop]);
}
