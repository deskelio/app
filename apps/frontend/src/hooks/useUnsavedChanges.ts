import { useId, useLayoutEffect } from 'react'
import { useUnsavedChangesGuard } from '@/contexts/UnsavedChangesContext'

export function useUnsavedChanges(dirty: boolean) {
    const id = useId();
    const { register } = useUnsavedChangesGuard();
    
    useLayoutEffect(() => {
        if (dirty) {
            return register(id);
        }
    }, [dirty, id, register]);
}
