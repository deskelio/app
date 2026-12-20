import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { HomeWidgetKind } from '@deskelio/shared'
import { widgetDragType } from '@/utils/widgets'

export function useWidgetCatalogDrag(onDragStart: (kind: HomeWidgetKind) => void, onDragEnd: () => void) {
    const [dragging, setDragging] = useState(false);
    const preview = useRef<HTMLElement | null>(null);

    useEffect(() => {
        return () => preview.current?.remove();
    }, []);

    const startDrag = (event: DragEvent<HTMLElement>, kind: HomeWidgetKind, disabled: boolean) => {
        if (disabled || (event.target instanceof Element && event.target.closest('button'))) {
            return event.preventDefault();
        }

        event.dataTransfer.setData(widgetDragType, kind);
        event.dataTransfer.effectAllowed = 'copy';
        preview.current?.remove();

        const ghost = event.currentTarget.cloneNode(true) as HTMLElement;
        Object.assign(ghost.style, { position: 'fixed', left: '-10000px', top: '0', width: '360px', opacity: '1', pointerEvents: 'none' });
        ghost.classList.add('bg-theme-surface', 'text-theme-text', 'font-mono');
        document.body.appendChild(ghost);
        preview.current = ghost;
        event.dataTransfer.setDragImage(ghost, 180, 40);
        
        setDragging(true);
        onDragStart(kind);
    };

    const endDrag = () => {
        preview.current?.remove();
        preview.current = null;
        setDragging(false);
        onDragEnd();
    };

    return { dragging, startDrag, endDrag };
}
