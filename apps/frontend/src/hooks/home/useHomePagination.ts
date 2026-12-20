import { useLayoutEffect, useState } from 'react'
import type { HomeGridLayout } from '@deskelio/shared'
import { useMiniApp } from '@/contexts/MiniAppContext'
import type { HomeGridProps } from '@/components/home/HomeGrid'
import type { HomeScrollRef } from './shared'

export function useHomePagination({ scroll: scrollRef, layout, pageLayout, reduceMotion, miniAppState, appRefs }: {
    scroll: HomeScrollRef;
    layout: HomeGridLayout;
    pageLayout: HomeGridLayout;
    reduceMotion: boolean | null;
    miniAppState: HomeGridProps['miniAppState'];
    appRefs: HomeGridProps['appRefs'];
}) {
    const { updateMiniAppOrigin } = useMiniApp();
    const [page, setPage] = useState(0);
    const pageCount = Math.max(1, ...pageLayout.map(({ page }) => page + 1));
    const currentPage = Math.min(page, pageCount - 1);
    const returnPath = miniAppState && !miniAppState.isOpen ? miniAppState.path : null;
    const returnPage = returnPath ? layout.find((slot) => slot.id === returnPath)?.page : undefined;

    useLayoutEffect(() => {
        const element = scrollRef.current;
        if (!element || !returnPath || returnPage === undefined || !miniAppState) return;
        element.scrollLeft = returnPage * element.clientWidth;
        const origin = appRefs.current[returnPath]?.getBoundingClientRect();
        if (origin && (origin.x !== miniAppState.origin.x || origin.y !== miniAppState.origin.y)) {
            updateMiniAppOrigin(origin);
        }
    }, [scrollRef, appRefs, miniAppState, returnPage, returnPath, updateMiniAppOrigin]);

    const showPage = (index: number, smooth = true) => {
        const element = scrollRef.current;
        if (!element) return;
        element.scrollTo({
            left: index * element.clientWidth,
            behavior: smooth && !reduceMotion ? 'smooth' : 'instant',
        });
    };

    return { pageCount, currentPage, setPage, showPage };
}
