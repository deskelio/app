import { useEffect, useEffectEvent, useRef, type PointerEvent, type RefObject } from 'react'
import { holdDuration, type HomeScrollRef, type TileGesture } from './shared'

interface BackgroundPress {
    pointer: number;
    x: number;
    y: number;
    held: boolean;
    timer: ReturnType<typeof setTimeout>;
}

export function useHomeGridGestures({ scroll, gesture, resizing, suppressClickUntil: suppressClickUntilRef, customizing, blocked, catalogOpen,
    floating, setCustomizing, exitCustomization, endResize, finishDrag }: {
    scroll: HomeScrollRef;
    gesture: RefObject<TileGesture | null>;
    resizing: RefObject<{ pointer: number } | null>;
    suppressClickUntil: RefObject<number>;
    customizing: boolean;
    blocked: boolean;
    catalogOpen: boolean;
    floating: boolean;
    setCustomizing: (value: boolean) => void;
    exitCustomization: () => void;
    endResize: (cancel?: boolean) => void;
    finishDrag: (event?: PointerEvent<HTMLDivElement>, cancel?: boolean) => void;
}) {
    const backgroundPress = useRef<BackgroundPress | null>(null);
    const clearBackgroundPress = (pointer?: number) => {
        const press = backgroundPress.current;
        if (!press || (pointer !== undefined && press.pointer !== pointer)) return;
        clearTimeout(press.timer);
        backgroundPress.current = null;
        if (press.held) {
            suppressClickUntilRef.current = Date.now() + 150;
        }
    };
    const startBackgroundPress = (event: PointerEvent<HTMLDivElement>) => {
        if (customizing || blocked || floating || gesture.current || backgroundPress.current ||
            !event.isPrimary || event.button !== 0 || !(event.target instanceof Element) ||
            event.target.closest('[data-home-tile], [data-home-controls]')) return;
        const press: BackgroundPress = {
            pointer: event.pointerId, x: event.clientX, y: event.clientY, held: false,
            timer: setTimeout(() => {
                if (backgroundPress.current !== press) return;
                press.held = true;
                suppressClickUntilRef.current = Infinity;
                setCustomizing(true);
            }, holdDuration),
        };
        backgroundPress.current = press;
    };
    const cancelOnBlur = useEffectEvent(() => {
        clearBackgroundPress();
        endResize(true);
        finishDrag(undefined, true);
    });
    const cancelOnEscape = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== 'Escape' || blocked || catalogOpen) return;
        clearBackgroundPress();
        if (resizing.current) {
            endResize(true);
        }
        else if (gesture.current) {
            finishDrag(undefined, true);
        }
        else if (customizing) {
            exitCustomization();
        }
    });

    useEffect(() => {
        const element = scroll.current;
        if (!element) return;
        const stopSwipe = (event: TouchEvent) => {
            if (gesture.current?.active || resizing.current) {
                event.preventDefault();
            }
        };
        const blur = () => cancelOnBlur();
        const keydown = (event: KeyboardEvent) => cancelOnEscape(event);
        element.addEventListener('touchmove', stopSwipe, { passive: false });
        window.addEventListener('blur', blur);
        window.addEventListener('resize', blur);
        window.addEventListener('keydown', keydown);
        return () => {
            element.removeEventListener('touchmove', stopSwipe);
            window.removeEventListener('blur', blur);
            window.removeEventListener('resize', blur);
            window.removeEventListener('keydown', keydown);
            if (backgroundPress.current) {
                clearTimeout(backgroundPress.current.timer);
            }
            backgroundPress.current = null;
        };
    }, [scroll, gesture, resizing]);

    return { backgroundPress, clearBackgroundPress, startBackgroundPress };
}
