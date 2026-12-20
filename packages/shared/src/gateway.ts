import type { MaintenanceState } from './maintenance.js';

export const GatewayOpcode = {
    Dispatch: 0,
    Heartbeat: 1,
    Identify: 2,
    Subscribe: 3,
    Unsubscribe: 4,
    Hello: 10,
    HeartbeatAck: 11
} as const;

export const GatewayCloseCode = {
    UnknownError: 4000,
    UnknownOpcode: 4001,
    DecodeError: 4002,
    NotAuthenticated: 4003,
    AuthenticationFailed: 4004,
    AlreadyAuthenticated: 4005,
    RateLimited: 4008,
    SessionTimedOut: 4009,
    InvalidVersion: 4012
} as const;

export const gatewayVersion = 3;

export const fatalGatewayCloseCodes: readonly number[] = [GatewayCloseCode.AuthenticationFailed, GatewayCloseCode.InvalidVersion];

export type SessionIssue = 'expired' | 'disabled' | null;

export interface GatewaySession {
    id: string;
    userAgent: string | null;
    ipAddress: string | null;
    isCurrent: boolean;
    onlineConnections?: number;
    lastActiveAt?: string | null;
}

export interface GatewayUserProfile {
    id: string;
    username: string;
    displayName: string | null;
    avatar: string | null;
    banner: string | null;
    primaryColor: string;
    bio: string | null;
    pronouns: string | null;
}

export interface GatewayReady<User> {
    v: number;
    maintenanceState: MaintenanceState;
    user: User | null;
    users: GatewayUserProfile[];
    sessions: GatewaySession[];
}

export interface GatewayDispatchData<User = unknown> {
    READY: GatewayReady<User>;
    MAINTENANCE_UPDATE: MaintenanceState;
    CURRENT_USER_UPDATE: User;
    USER_UPDATE: GatewayUserProfile;
    PRESENCE_SNAPSHOT: { onlineUserIds: string[] };
    PRESENCE_UPDATE: { userId: string; isOnline: boolean };
    TODO_LIST_INVALIDATED: null;
    NOTIFICATIONS_INVALIDATED: null;
    SESSIONS_UPDATE: GatewaySession[];
    SESSION_REVOKED: {
        code: 'SESSION_EXPIRED' | 'USER_DISABLED' | 'LOGGED_OUT';
    };
}

export type GatewayDispatch<User = unknown> = {
    [Name in keyof GatewayDispatchData<User>]: {
        op: 0;
        d: GatewayDispatchData<User>[Name];
        t: Name;
    };
}[keyof GatewayDispatchData<User>];

export type GatewayServerPacket<User = unknown> =
    | GatewayDispatch<User>
    | {
          op: 10;
          d: {
              heartbeat_interval: number;
          };
          t: null;
      }
    | {
          op: 11;
          d: null;
          t: null;
      };
