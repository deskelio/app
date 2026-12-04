import { useSyncExternalStore } from 'react';
import { Gateway as gateway, type GatewayState } from '@/utils/gateway';

// Select a primitive or an existing reference, not a freshly allocated object.
export const useGateway = <Value,>(selector: (state: GatewayState) => Value) =>
    useSyncExternalStore(gateway.subscribe, () => selector(gateway.getSnapshot()));
