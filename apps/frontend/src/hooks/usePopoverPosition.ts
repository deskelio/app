import { useLayoutEffect, useEffectEvent, type RefObject } from 'react'

export function usePopoverPosition(layerRef: RefObject<HTMLElement | null>, anchor: DOMRect, onResize: () => void) {
    const closeOnResize = useEffectEvent(onResize);

    useLayoutEffect(() => {
        const layer = layerRef.current;
        if (!layer) return;
    
        const position = () => {
            const gap = 12;
            const { width, height } = layer.getBoundingClientRect();
            const right = anchor.right + gap;
            const left = right + width <= window.innerWidth - gap ? right : anchor.left - width - gap;
    
            layer.style.left = `${Math.max(gap, Math.min(left, window.innerWidth - width - gap))}px`;
            layer.style.top = `${Math.max(gap, Math.min(anchor.top, window.innerHeight - height - gap))}px`;
        };
    
        position();
    
        const observer = new ResizeObserver(position);
        observer.observe(layer);
    
        const resize = () => closeOnResize();
        window.addEventListener('resize', resize);
    
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', resize);
        };
    }, [layerRef, anchor]);
}
