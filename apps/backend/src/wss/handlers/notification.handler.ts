import type { ServiceEvent } from '../../bus'
import type { GatewaySession } from '../session'
import type { GatewayHandler } from './handler'

export class NotificationGatewayHandler implements GatewayHandler {
    readonly events = ['NOTIFICATIONS_CHANGED'] as const;
    readonly subscriptions = {
        notifications: (session: GatewaySession) => { session.dispatch('NOTIFICATIONS_INVALIDATED', null); }
    };
    async snapshot() { return {}; }
    onChange(session: GatewaySession, event: ServiceEvent) {
        if (event.type !== 'NOTIFICATIONS_CHANGED' || !session.isSubscribed('notifications') ||
            (event.userId !== '*' && event.userId !== session.userId)) return;
        session.enqueueChange('notifications', () => { session.dispatch('NOTIFICATIONS_INVALIDATED', null); });
    }
}
