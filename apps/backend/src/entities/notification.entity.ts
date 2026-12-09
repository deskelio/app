import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'
import type { NotificationLevel } from '@deskelio/shared'

@Entity()
@Index('IDX_notification_created', ['createdAt', 'id'])
export class Notification {
    @PrimaryGeneratedColumn('uuid')
    id: string;
    @Column({ type: 'varchar', length: 120 })
    title: string;
    @Column({ type: 'text' })
    message: string;
    @Column({ type: 'varchar', length: 10, default: 'info' })
    level: NotificationLevel;
    @Column({ type: 'boolean', default: false })
    showModal: boolean;
    @Column({ type: 'timestamptz', nullable: true })
    expiresAt: Date | null;
    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;
}
