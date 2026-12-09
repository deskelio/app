import { eventBus, type ServiceEvent } from '../bus'
import type { GatewaySession } from './session'
import type { GatewayHandler, GatewayHandlerContext, GatewaySnapshot } from './handlers/handler'
import { UserGatewayHandler } from './handlers/user.handler'
import { TodoGatewayHandler } from './handlers/todo.handler'
import { DevicesGatewayHandler } from './handlers/devices.handler'
import { NotificationGatewayHandler } from './handlers/notification.handler'
import { PresenceGatewayHandler } from './handlers/presence.handler'

export class GatewayDispatcher {
    private readonly handlers: GatewayHandler[];
    private readonly routes = new Map<ServiceEvent['type'], GatewayHandler[]>();
    private readonly context: GatewayHandlerContext;
    private readonly subscriptions = new Map<string, (session: GatewaySession) => void | boolean | Promise<void | boolean>>();
    private readonly unsubscribeEvents: () => void;
    private readonly onServiceEvent = (change: ServiceEvent) => this.dispatch(change);

    private disposed = false;

    constructor(context: GatewayHandlerContext, handlers: GatewayHandler[] = [
        new UserGatewayHandler(context),
        new TodoGatewayHandler(),
        new DevicesGatewayHandler(context),
        new NotificationGatewayHandler(),
        new PresenceGatewayHandler()
    ]) {
        this.context = context;
        this.handlers = handlers;

        for (const handler of this.handlers) {
            for (const event of handler.events) {
                const route = this.routes.get(event) ?? [];

                route.push(handler);

                this.routes.set(event, route);
            }

            for (const [topic, subscribe] of Object.entries(handler.subscriptions ?? {})) {
                if (this.subscriptions.has(topic)) {
                    throw new Error(`Duplicate gateway subscription: ${topic}`);
                }

                this.subscriptions.set(topic, (session) => subscribe.call(handler, session));
            }
        }

        this.unsubscribeEvents = eventBus.subscribeAll(this.onServiceEvent);
    }

    async snapshot(session: GatewaySession): Promise<GatewaySnapshot> {
        const initial: GatewaySnapshot = {
            user: null,
            users: [],
            sessions: []
        };

        if (!session.userId) {
            return initial;
        }

        if (this.context.canUseApplication?.(session) === false) {
            const users = this.handlers.find((handler) => handler instanceof UserGatewayHandler);
            const current = await users?.snapshot(session);
            return { ...initial, user: current?.user ?? null };
        }

        return Object.assign(
            initial,
            ...(await Promise.all(this.handlers.map((handler) => handler.snapshot(session))))
        );
    }

    hasSubscription(topic: string) {
        return !this.disposed && this.subscriptions.has(topic);
    }

    async subscribe(session: GatewaySession, topic: string) {
        const subscribe = this.subscriptions.get(topic);
        if (this.disposed || !subscribe || session.isDestroyed || !session.isReady || !session.userId || this.context.canUseApplication?.(session) === false) {
            return false;
        }

        session.subscribe(topic);
        if (await subscribe(session) === false) {
            session.unsubscribe(topic);
            return false;
        }

        return true;
    }

    unsubscribe(session: GatewaySession, topic: string) {
        if (!this.hasSubscription(topic)) {
            return false;
        }

        session.unsubscribe(topic);
        return true;
    }

    onConnected(session: GatewaySession) {
        if (!this.disposed) {
            for (const handler of this.handlers) {
                handler.onConnected?.(session);
            }
        }
    }

    onDisconnected(session: GatewaySession) {
        if (!this.disposed) {
            for (const handler of this.handlers) {
                handler.onDisconnected?.(session);
            }
        }
    }

    dispose() {
        if (this.disposed) {
            return;
        }

        this.disposed = true;

        this.unsubscribeEvents();

        this.routes.clear();
        this.subscriptions.clear();
    }

    dispatch(change: ServiceEvent) {
        if (this.disposed) return;

        change = {
            ...change,
            userId: String(change.userId)
        };

        const handlers = this.routes.get(change.type);
        if (!handlers) return;

        for (const session of this.context.sessions()) {
            if (session.isDestroyed || !session.userId) {
                continue;
            }

            for (const handler of handlers) {
                if (this.context.canUseApplication?.(session) === false
                    && !(handler instanceof UserGatewayHandler && change.userId === session.userId)
                    && change.type !== 'SESSION_REVOKED') {
                    continue;
                }
                handler.onChange(session, change);
            }
        }
    }
}
