export type NotificationLevel = 'info' | 'warning';

export interface UserNotification {
    id: string;
    title: string;
    message: string;
    level: NotificationLevel;
    showModal: boolean;
    createdAt: string;
    expiresAt: string | null;
    readAt: string | null;
}

export interface NotificationSummary {
    unreadCount: number;
    modal: UserNotification | null;
}

export interface NotificationPage {
    data: UserNotification[];
    meta: {
        page: number;
        totalPages: number;
        total: number
    };
}

export interface CreateNotification {
    title: string;
    message: string;
    level: NotificationLevel;
    showModal: boolean;
    expiresAt: string | null;
}
