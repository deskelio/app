import type { ServiceEvent } from '../../bus'
import type { GatewaySession } from '../session'
import type { GatewayHandler } from './handler'

export class TodoGatewayHandler implements GatewayHandler {
    readonly events = ['TODOS_CHANGED'] as const;
    readonly subscriptions = {
        'todo-changes': (session: GatewaySession) => { session.dispatch('TODO_LIST_INVALIDATED', null); }
    };

    async snapshot() { return {}; }

    onChange(session: GatewaySession, change: ServiceEvent) {
        if (change.type !== 'TODOS_CHANGED' || session.userId !== change.userId || !session.isSubscribed('todo-changes')) return;
        session.enqueueChange(`invalidate:${change.userId}`, () => {
            session.dispatch('TODO_LIST_INVALIDATED', null);
        });
    }
}
