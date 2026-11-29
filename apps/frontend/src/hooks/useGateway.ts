import { useSyncExternalStore } from 'react';
import { Gateway as gateway } from '@/utils/gateway';

export const useGateway = () => useSyncExternalStore(gateway.subscribe, gateway.getSnapshot);
