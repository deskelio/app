import type { GatewayReady } from '@deskelio/shared'
import type { ServiceEvent, SessionRevocationCode } from '../../bus'
import type { GatewaySession } from '../session'

export type GatewaySnapshot = Omit<GatewayReady<unknown>, 'v' | 'maintenanceState'>;

export interface GatewayHandlerContext {
    sessions: () => Iterable<GatewaySession>;
    invalidate: (session: GatewaySession, code: SessionRevocationCode) => void;
    reset: (session: GatewaySession) => void;
    canUseApplication?: (session: GatewaySession) => boolean;
}

export interface GatewayHandler {
    readonly events: readonly ServiceEvent['type'][];
    readonly subscriptions?: Readonly<Record<string, (session: GatewaySession) => void | boolean | Promise<void | boolean>>>;
    snapshot(session: GatewaySession): Promise<Partial<GatewaySnapshot>>;
    onChange(session: GatewaySession, change: ServiceEvent): void;
    onConnected?(session: GatewaySession): void;
    onDisconnected?(session: GatewaySession): void;
}
