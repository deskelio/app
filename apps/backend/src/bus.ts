import { EventEmitter } from 'events'

export type SessionRevocationCode = 'SESSION_EXPIRED' | 'USER_DISABLED' | 'LOGGED_OUT';

export type ServiceEvent =
    | { type: 'TODOS_CHANGED'; userId: string }
    | { type: 'NOTIFICATIONS_CHANGED'; userId: string }
    | { type: 'SESSIONS_CHANGED'; userId: string }
    | { type: 'USER_CHANGED'; userId: string }
    | { type: 'PROFILE_PERMISSIONS_CHANGED'; userId: string }
    | { type: 'SESSION_REVOKED'; userId: string; sessionId?: string; code?: SessionRevocationCode };

const emitter = new EventEmitter();

type Listener<Event = ServiceEvent> = (event: Event) => void | Promise<void>;

const reportListenerError = (event: ServiceEvent, error: unknown) => {
    console.error(`Event listener failed (${event.type}):`, error);
};

const subscribeAll = (listener: Listener) => {
    const safeListener = (event: ServiceEvent) => {
        try {
            const result = listener(event);
            if (result) {
                void Promise.resolve(result).catch((error) => reportListenerError(event, error));
            }
        } catch (error) {
            reportListenerError(event, error);
        }
    };

    emitter.on('change', safeListener);

    return () => {
        emitter.off('change', safeListener);
    };
};

// Process-local, fire-and-forget notifications: no persistence or automatic retries.
export const eventBus = {
    publish(event: ServiceEvent) {
        emitter.emit('change', event);
    },
    subscribe<Type extends ServiceEvent['type']>(
        type: Type,
        listener: Listener<Extract<ServiceEvent, { type: Type }>>
    ) {
        return subscribeAll((event) => {
            if (event.type === type) {
                return listener(event as Extract<ServiceEvent, { type: Type }>);
            }
            return;
        });
    },
    subscribeAll
};