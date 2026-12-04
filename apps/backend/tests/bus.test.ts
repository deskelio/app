import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { eventBus, type ServiceEvent } from '../src/bus'

describe('event bus', () => {
    it('isolates synchronous listener failures from publishers and other listeners', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const unsubscribeBroken = eventBus.subscribeAll(() => { throw new Error('listener failure'); });
        const healthy = vi.fn();
        const unsubscribeHealthy = eventBus.subscribe('TODOS_CHANGED', healthy);
        const event = { type: 'TODOS_CHANGED' as const, userId: 'owner' };
        try {
            expect(() => eventBus.publish(event)).not.toThrow();
            expect(healthy).toHaveBeenCalledExactlyOnceWith(event);
            expect(log).toHaveBeenCalledOnce();
        } finally {
            unsubscribeBroken();
            unsubscribeHealthy();
        }
    });

    it('handles rejected async listeners without unhandled rejections', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const failure = new Error('notification unavailable');
        const unsubscribeBroken = eventBus.subscribe('USER_CHANGED', async () => { throw failure; });
        const healthy = vi.fn();
        const unsubscribeHealthy = eventBus.subscribeAll(healthy);
        try {
            eventBus.publish({ type: 'USER_CHANGED', userId: 'owner' });
            expect(healthy).toHaveBeenCalledOnce();
            await vi.waitFor(() => expect(log).toHaveBeenCalledWith('Event listener failed (USER_CHANGED):', failure));
        } finally {
            unsubscribeBroken();
            unsubscribeHealthy();
        }
    });

    it('publishes events to all-event listeners and supports independent cleanup', () => {
        const first = vi.fn();
        const second = vi.fn();

        const unsubscribeFirst = eventBus.subscribeAll(first);
        const unsubscribeSecond = eventBus.subscribeAll(second);
        
        const event: ServiceEvent = {
            type: 'SESSION_REVOKED',
            userId: 'owner',
            sessionId: 'session',
            code: 'LOGGED_OUT'
        };

        try {
            eventBus.publish(event);

            expect(first).toHaveBeenCalledExactlyOnceWith(event);
            expect(second).toHaveBeenCalledExactlyOnceWith(event);

            unsubscribeFirst();
            unsubscribeFirst();
            
            eventBus.publish(event);
            
            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(2);
        } finally {
            unsubscribeFirst();
            unsubscribeSecond();
        }
    });

    it('only delivers the requested event type to a specific listener', () => {
        const listener = vi.fn();
        const unsubscribe = eventBus.subscribe('TODOS_CHANGED', listener);
        
        const event = {
            type: 'TODOS_CHANGED' as const,
            userId: 'owner'
        };

        try {
            eventBus.publish({ type: 'USER_CHANGED', userId: 'owner' });
            eventBus.publish(event);
            
            expect(listener).toHaveBeenCalledExactlyOnceWith(event);

            unsubscribe();
            unsubscribe();
            
            eventBus.publish(event);
            
            expect(listener).toHaveBeenCalledTimes(1);
        } finally {
            unsubscribe();
        }
    });

    it('delivers the same event to feature listeners and the WSS listener', () => {
        const notificationListener = vi.fn();
        const wssListener = vi.fn();
        
        const unsubscribeFeature = eventBus.subscribe('USER_CHANGED', notificationListener);
        const unsubscribeWss = eventBus.subscribeAll(wssListener);
        
        const event = {
            type: 'USER_CHANGED' as const,
            userId: 'owner'
        };

        try {
            eventBus.publish(event);

            expect(notificationListener).toHaveBeenCalledExactlyOnceWith(event);
            expect(wssListener).toHaveBeenCalledExactlyOnceWith(event);
        } finally {
            unsubscribeFeature();
            unsubscribeWss();
        }
    });

    it('narrows listener payloads according to their event type', () => {
        const unsubscribe = eventBus.subscribe('SESSION_REVOKED', (event) => {
            expectTypeOf(event).toEqualTypeOf<Extract<ServiceEvent, { type: 'SESSION_REVOKED' }>>();
            expect(event.sessionId).toBe('session');
        });
        
        try {
            eventBus.publish({ type: 'SESSION_REVOKED', userId: 'owner', sessionId: 'session' });
        } finally {
            unsubscribe();
        }
    });
});
