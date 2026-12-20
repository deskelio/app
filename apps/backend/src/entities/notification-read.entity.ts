import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm'
import { User } from './user.entity'
import { Notification } from './notification.entity'

@Entity()
export class NotificationRead {
    @PrimaryColumn({ type: 'bigint' })
    userId: string;
    @PrimaryColumn({ type: 'uuid' })
    notificationId: string;
    @Column({ type: 'timestamptz' })
    readAt: Date;
    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: Relation<User>;
    @ManyToOne(() => Notification, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'notificationId' })
    notification: Relation<Notification>;
}
