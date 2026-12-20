import { eventBus } from '../bus'

interface PresenceSession {
    userId: string | null;
    isConnected: boolean;
    isReady: boolean;
}

export class PresenceService {
    private static readonly sources = new Set<() => Iterable<PresenceSession>>();
    private static readonly published = new Set<string>();

    static register(source: () => Iterable<PresenceSession>) {
        this.sources.add(source);
        
        return () => {
            this.sources.delete(source);
            for (const userId of [...this.published]) {
                this.refresh(userId);
            }
        };
    }

    static refresh(userId: string) {
        const online = this.onlineUserIds().has(userId);
        if (this.published.has(userId) === online) return;

        if (online) {
            this.published.add(userId);
        } else {
            this.published.delete(userId);
        }
        eventBus.publish({ type: 'PRESENCE_CHANGED', userId });
    }

    static onlineUserIds() {
        const ids = new Set<string>();
        
        for (const source of this.sources) {
            for (const session of source()) {
                if (session.userId && session.isConnected && session.isReady) {
                    ids.add(String(session.userId));
                }
            }
        }

        return ids;
    }
}
