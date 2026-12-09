import { useEffect, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { useUnsavedChangesGuard } from '@/contexts/UnsavedChangesContext'

export default function UnsavedChangesGuard({ children }: { children: ReactNode }) {
    const { confirmDiscard } = useUnsavedChangesGuard();
    const blocker = useBlocker(({ currentLocation, nextLocation }) =>
        (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search) && !confirmDiscard()
    );
    useEffect(() => {
        // A cancelled native confirmation must not leave the router stuck in a blocked state.
        if (blocker.state === 'blocked') blocker.reset();
    }, [blocker]);
    return children;
}
