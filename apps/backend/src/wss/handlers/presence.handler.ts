import { PresenceService } from '../../services/presence.service'
import type { ServiceEvent } from '../../bus'
import type { GatewaySession } from '../session'
import type { GatewayHandler } from './handler'

export class PresenceGatewayHandler implements GatewayHandler {
    readonly events = ['PRESENCE_CHANGED'] as const;
    readonly subscriptions = {
        'admin-presence': (session: GatewaySession) => {
            if (!session.isAdmin) {
                return false;
            }
            session.dispatch('PRESENCE_SNAPSHOT', { onlineUserIds: [...PresenceService.onlineUserIds()] });
            return true;
        }
    };

    async snapshot() {
        return {};
    }

    onChange(session: GatewaySession, change: ServiceEvent) {
        if (change.type !== 'PRESENCE_CHANGED' || !session.isReady || !session.isAdmin || !session.isSubscribed('admin-presence')) return;
        session.enqueueChange(`presence:${change.userId}`, () => {
            if (!session.isAdmin || !session.isSubscribed('admin-presence')) return;
            session.dispatch('PRESENCE_UPDATE', {
                userId: change.userId,
                isOnline: PresenceService.onlineUserIds().has(change.userId)
            });
        });
    }

    onConnected(session: GatewaySession) {
        if (session.userId) {
            PresenceService.refresh(session.userId);
        }
    }

    onDisconnected(session: GatewaySession) {
        if (session.userId) {
            PresenceService.refresh(session.userId);
        }
    }
}
