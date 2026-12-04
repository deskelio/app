import { TodoService } from '../../services/todo.service'
import type { ServiceEvent } from '../../bus'
import type { GatewaySession } from '../session'
import type { GatewayHandler, GatewaySnapshot } from './handler'

export class TodoGatewayHandler implements GatewayHandler {
    readonly events = ['TODOS_CHANGED'] as const;
    readonly subscriptions = {
        todos: (session: GatewaySession) => this.subscribe(session),
        'todo-changes': (session: GatewaySession) => session.dispatch('TODO_LIST_INVALIDATED', null)
    };

    async snapshot(session: GatewaySession): Promise<Partial<GatewaySnapshot>> {
        return {
            todos: session.userId && session.isSubscribed('todos') ? await this.list(session.userId) : []
        };
    }

    async subscribe(session: GatewaySession) {
        if (!session.userId) return;

        const todos = await this.list(session.userId);

        if (session.isSubscribed('todos')) {
            session.dispatch('TODO_LIST_UPDATE', todos);
        }
    }

    onChange(session: GatewaySession, change: ServiceEvent) {
        if (change.type !== 'TODOS_CHANGED' || session.userId !== change.userId) return;

        if (session.isSubscribed('todo-changes')) {
            session.enqueueChange(`invalidate:${change.userId}`, () => {
                session.dispatch('TODO_LIST_INVALIDATED', null);
            });
        }

        // Keep full snapshots only for legacy clients subscribed to the old topic.
        if (session.isSubscribed('todos')) {
            session.enqueueChange(`${change.type}:${change.userId}`, async () => {
                session.dispatch('TODO_LIST_UPDATE', await this.list(change.userId));
            });
        }
    }

    private async list(userId: string) {
        return (await TodoService.list(userId)).map((todo) => ({
            id: todo.id,
            title: todo.title,
            isCompleted: todo.isCompleted,
            createdAt: todo.createdAt.toISOString(),
            updatedAt: todo.updatedAt.toISOString()
        }));
    }
}
