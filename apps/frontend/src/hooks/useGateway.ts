import { useSyncExternalStore } from 'react'
import { Gateway as gateway, type GatewayState } from '@/utils/gateway'

export const useGateway = <Value>(selector: (state: GatewayState) => Value) => {
    return useSyncExternalStore(gateway.subscribe, () => selector(gateway.getSnapshot()));
}
