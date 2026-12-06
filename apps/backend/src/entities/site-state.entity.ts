import { Check, Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm'
import type { AnnouncementLevel } from '@deskelio/shared'

@Entity('site_state')
@Check('CHK_site_state_singleton', '"id" = 1')
export class SiteState {
    @PrimaryColumn({ type: 'integer', default: 1, primaryKeyConstraintName: 'PK_site_state' })
    id: number;

    @Column({ type: 'boolean', default: false })
    maintenanceEnabled: boolean;

    @Column({ type: 'text', default: '' })
    maintenanceMessage: string;

    @Column({ type: 'text', default: '' })
    announcementMessage: string;

    @Column({ type: 'varchar', length: 10, default: 'info' })
    announcementLevel: AnnouncementLevel;

    @Column({ type: 'timestamptz', nullable: true })
    announcementExpiresAt: Date | null;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt: Date;
}
