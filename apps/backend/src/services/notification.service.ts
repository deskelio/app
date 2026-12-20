import type { NotificationPage, NotificationSummary, UserNotification } from '@deskelio/shared'
import { NotificationRepository } from '../repositories/notification.repository'
import type { Notification } from '../entities/notification.entity'
import type { CreateNotificationInput, NotificationQuery } from '../validators/notification.schema'
import { eventBus } from '../bus'

const repository = new NotificationRepository();
const serialize = (item: Notification, readAt: Date | null = null): UserNotification => ({
    id: item.id, title: item.title, message: item.message, level: item.level, showModal: item.showModal,
    createdAt: item.createdAt.toISOString(), expiresAt: item.expiresAt?.toISOString() ?? null, readAt: readAt?.toISOString() ?? null
});

export class NotificationService {
    static async list(userId: string, { page, unread }: NotificationQuery, admin = false): Promise<NotificationPage> {
        const [items, total] = admin ? await repository.listAdmin(page) : await repository.list(userId, page, unread);
        const reads = new Map((await repository.readDates(userId, items.map((item) => item.id))).map((read) => [read.notificationId, read.readAt]));
        return { data: items.map((item) => serialize(item, reads.get(item.id) ?? null)), meta: { page, total, totalPages: Math.max(1, Math.ceil(total / 30)) } };
    }
    static async summary(userId: string): Promise<NotificationSummary> {
        const [unreadCount, modal] = await Promise.all([repository.unreadCount(userId), repository.nextModal(userId)]);
        return { unreadCount, modal: modal ? serialize(modal) : null };
    }
    static async markRead(userId: string, id?: string) {
        if (id) {
            await repository.markRead(userId, id);
        }
        else {
            await repository.markAllRead(userId);
        }
        eventBus.publish({ type: 'NOTIFICATIONS_CHANGED', userId });
        return this.summary(userId);
    }
    static async create(input: CreateNotificationInput) {
        const item = await repository.create(input);
        eventBus.publish({ type: 'NOTIFICATIONS_CHANGED', userId: '*' });
        return serialize(item);
    }
    static async remove(id: string) {
        await repository.remove(id);
        eventBus.publish({ type: 'NOTIFICATIONS_CHANGED', userId: '*' });
    }
}
