import { useEffect } from 'react'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { Gateway } from '@/utils/gateway'
import { useGateway } from './useGateway'

export function useAdminPresence() {
    const enabled = useGateway((state) => {
        return state.status === 'ready'
            && !!state.user
            && hasFlag(state.user.flags, UserFlags.ADMIN)
            && !hasFlag(state.user.flags, UserFlags.DISABLED);
    });

    const presence = useGateway((state) => state.presence);

    useEffect(() => {
        if (enabled) {
            return Gateway.subscribeTopic('admin-presence');
        }
    }, [enabled]);

    return enabled ? presence : null;
}
