import { afterEach, describe, expect, it, vi } from 'vitest'

import { defaultMaintenanceState, gatewayVersion } from '@deskelio/shared'
import { eventBus } from '../src/bus'
import { GatewayDispatcher } from '../src/wss/dispatcher'
import { GatewaySession } from '../src/wss/session'
import type { GatewayHandler } from '../src/wss/handlers/handler'

vi.mock('../src/wss/handlers/user.handler', () => ({ UserGatewayHandler: class { } }));
vi.mock('../src/wss/handlers/todo.handler', () => ({ TodoGatewayHandler: class { } }));
vi.mock('../src/wss/handlers/devices.handler', () => ({ DevicesGatewayHandler: class { } }));

const dispatchers: GatewayDispatcher[] = [];

afterEach(() => {
    for (const dispatcher of dispatchers.splice(0)) {
        dispatcher.dispose();
    }
});

const session = (userId: string | null = 'owner', ready = true) => {
    const result = new GatewaySession({ userId, authSessionId: null, authExpiresAt: Infinity, onError: vi.fn() });

    if (ready) {
        result.dispatch('READY', {
            v: gatewayVersion,
            maintenanceState: defaultMaintenanceState,
            user: null,
            users: [],
            sessions: []
        });
    }

    return result;
}

const handler = (subscriptions?: GatewayHandler['subscriptions']): GatewayHandler => {
    return {
        events: ['TODOS_CHANGED'],
        subscriptions,
        snapshot: vi.fn(async () => ({})),
        onChange: vi.fn()
    };
}

const dispatcher = (handlers: GatewayHandler[], sessions: GatewaySession[] = []) => {
    const result = new GatewayDispatcher({
        sessions: () => sessions,
        invalidate: vi.fn(),
        reset: vi.fn()
    }, handlers);

    dispatchers.push(result);

    return result;
}

describe('gateway subscription registry', () => {
    it('registers any topic declared by a handler, without a todos special case', async () => {
        const subscribe = vi.fn(async (client: GatewaySession) => {
            expect(client.isSubscribed('custom')).toBe(true);
        });

        const gateway = dispatcher([handler({ custom: subscribe })]);
        const client = session();

        expect(gateway.hasSubscription('custom')).toBe(true);
        expect(await gateway.subscribe(client, 'custom')).toBe(true);
        expect(subscribe).toHaveBeenCalledWith(client);
        expect(gateway.unsubscribe(client, 'custom')).toBe(true);
        expect(client.isSubscribed('custom')).toBe(false);
    });

    it('rejects unknown topics', async () => {
        const gateway = dispatcher([handler()]);
        const client = session();

        expect(gateway.hasSubscription('unknown')).toBe(false);
        expect(await gateway.subscribe(client, 'unknown')).toBe(false);
        expect(gateway.unsubscribe(client, 'unknown')).toBe(false);
        expect(client.isSubscribed('unknown')).toBe(false);
    });

    it('rejects anonymous, unready and destroyed sessions', async () => {
        const subscribe = vi.fn(async () => { });
        const gateway = dispatcher([handler({ todos: subscribe })]);
        const destroyed = session();

        destroyed.destroy();
        
        for (const client of [session(null), session('owner', false), destroyed]) {
            expect(await gateway.subscribe(client, 'todos')).toBe(false);
            expect(client.isSubscribed('todos')).toBe(false);
        }
        
        expect(subscribe).not.toHaveBeenCalled();
    });

    it('rejects duplicate topic registrations', () => {
        const feature = handler({ todos: async () => { } });

        expect(() => dispatcher([feature, feature])).toThrow('Duplicate gateway subscription: todos');
    });

    it('disables subscriptions after disposal', async () => {
        const subscribe = vi.fn(async () => { });
        const gateway = dispatcher([handler({ todos: subscribe })]);

        gateway.dispose();
        
        expect(gateway.hasSubscription('todos')).toBe(false);
        expect(await gateway.subscribe(session(), 'todos')).toBe(false);
        expect(subscribe).not.toHaveBeenCalled();
    });
});

describe('gateway service events', () => {
    it('routes events only to interested handlers and authenticated live sessions', () => {
        const interested = handler();
        const unrelated = { ...handler(), events: ['USER_CHANGED'] as const };
        const live = session();
        const destroyed = session();

        destroyed.destroy();
        
        dispatcher([interested, unrelated], [live, session(null), destroyed]);

        const event = {
            type: 'TODOS_CHANGED' as const,
            userId: 'owner'
        };
        
        eventBus.publish(event);

        expect(interested.onChange).toHaveBeenCalledExactlyOnceWith(live, event);
        expect(unrelated.onChange).not.toHaveBeenCalled();
    });

    it('unsubscribes from the bus when disposed, including repeated disposal', () => {
        const feature = handler();
        const gateway = dispatcher([feature], [session()]);

        gateway.dispose();
        gateway.dispose();
        
        eventBus.publish({ type: 'TODOS_CHANGED', userId: 'owner' });
        
        expect(feature.onChange).not.toHaveBeenCalled();
    });
});
