import { In } from 'typeorm'
import { AppDataSource } from '../db'
import { Notification } from '../entities/notification.entity'
import { NotificationRead } from '../entities/notification-read.entity'
import type { CreateNotificationInput } from '../validators/notification.schema'

export class NotificationRepository {
    private get notifications() { return AppDataSource.getRepository(Notification); }
    private get reads() { return AppDataSource.getRepository(NotificationRead); }

    private visible(userId: string, activeOnly = true) {
        const query = this.notifications.createQueryBuilder('notification')
            .leftJoin(NotificationRead, 'read', 'read.notificationId = notification.id AND read.userId = :userId', { userId });
        if (activeOnly) query.where('(notification.expiresAt IS NULL OR notification.expiresAt > CURRENT_TIMESTAMP)');
        return query;
    }
    list(userId: string, page: number, unread: boolean) {
        const query = this.visible(userId, unread);
        if (unread) query.andWhere('read.userId IS NULL');
        return query.orderBy('notification.createdAt', 'DESC').addOrderBy('notification.id', 'DESC').skip((page - 1) * 30).take(30).getManyAndCount();
    }
    listAdmin(page: number) {
        return this.notifications.findAndCount({ order: { createdAt: 'DESC', id: 'DESC' }, skip: (page - 1) * 30, take: 30 });
    }
    readDates(userId: string, ids: string[]) { return ids.length ? this.reads.findBy({ userId, notificationId: In(ids) }) : Promise.resolve([]); }
    unreadCount(userId: string) { return this.visible(userId).andWhere('read.userId IS NULL').getCount(); }
    nextModal(userId: string) {
        return this.visible(userId).andWhere('read.userId IS NULL').andWhere('notification.showModal = true')
            .orderBy('notification.createdAt', 'ASC').addOrderBy('notification.id', 'ASC').getOne();
    }
    async markRead(userId: string, notificationId: string) {
        // Insert from the source row to avoid a race with administrator deletion.
        const rows = await AppDataSource.query(`INSERT INTO notification_read ("userId", "notificationId", "readAt")
            SELECT $1, id, CURRENT_TIMESTAMP FROM notification WHERE id = $2
            ON CONFLICT ("userId", "notificationId") DO NOTHING RETURNING "notificationId"`, [userId, notificationId]);
        return rows;
    }
    markAllRead(userId: string) {
        return AppDataSource.query(`INSERT INTO notification_read ("userId", "notificationId", "readAt")
            SELECT $1, id, CURRENT_TIMESTAMP FROM notification WHERE "expiresAt" IS NULL OR "expiresAt" > CURRENT_TIMESTAMP
            ON CONFLICT ("userId", "notificationId") DO NOTHING`, [userId]);
    }
    create(input: CreateNotificationInput) {
        return this.notifications.save(this.notifications.create({ ...input, expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }));
    }
    remove(id: string) { return this.notifications.delete({ id }); }
}
