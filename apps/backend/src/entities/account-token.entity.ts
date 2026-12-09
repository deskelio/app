import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn, Unique } from 'typeorm'
import type { Relation } from 'typeorm'
import { User } from './user.entity'

@Entity()
@Unique(['userId', 'purpose'])
export class AccountToken {
    @PrimaryColumn({ type: 'varchar', length: 64 })
    tokenHash: string;

    @Column({ type: 'bigint' })
    userId: string;

    @Column({ type: 'varchar' })
    purpose: 'reset' | 'verify';

    @Column({ type: 'varchar', length: 254 })
    email: string;

    @Column({ type: 'timestamptz' })
    expiresAt: Date;

    @Column({ type: 'timestamptz' })
    createdAt: Date;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: Relation<User>;
}
