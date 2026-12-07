interface PresenceSession {
    userId: string | null;
    isConnected: boolean;
}

export class PresenceService {
    private static readonly sources = new Set<() => Iterable<PresenceSession>>();

    static register(source: () => Iterable<PresenceSession>) {
        this.sources.add(source);
        
        return () => {
            this.sources.delete(source);
        };
    }

    static onlineUserIds() {
        const ids = new Set<string>();
        
        for (const source of this.sources) {
            for (const session of source()) {
                if (session.userId && session.isConnected) {
                    ids.add(String(session.userId));
                }
            }
        }

        return ids;
    }
}
