import type { Relation } from 'typeorm'
import { Entity, Column, CreateDateColumn, Index, PrimaryColumn, ManyToOne, JoinColumn } from 'typeorm'
import { User } from './user.entity'

@Entity()
@Index(['userId', 'expiresAt'])
export class Session {
    @PrimaryColumn({ type: 'uuid' })
    id: string;

    @Column({ type: 'bigint' })
    userId: string;

    @Column({ type: 'varchar', length: 97, select: false })
    tokenHash: string;

    @Column({ type: 'text', nullable: true })
    userAgent: string | null;

    @Column({ type: 'inet', nullable: true })
    ipAddress: string | null;
    
    @Index()
    @Column({ type: 'timestamptz' })
    expiresAt: Date;
    
    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;

    @Column({ type: 'timestamptz', nullable: true, default: () => 'CURRENT_TIMESTAMP' })
    lastActiveAt: Date | null;

    @ManyToOne(() => User, (user) => user.sessions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: Relation<User>;
}
