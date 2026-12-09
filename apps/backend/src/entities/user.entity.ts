import { Entity, Column, CreateDateColumn, UpdateDateColumn, OneToMany, Unique, Index } from 'typeorm'
import { SnowflakePrimaryColumn } from '../decorators/snowflake.decorator'
import { defaultUserPreferences, type UserPreferences } from '@deskelio/shared'
import { Session } from './session.entity'
import { Todo } from './todo.entity'

@Entity()
export class User {
    @SnowflakePrimaryColumn()
    id: string;

    @Column({ type: 'varchar', nullable: true, default: null })
    displayName: string | null;

    @Column({ type: 'varchar', length: 40, nullable: true, default: null })
    avatar: string | null;

    @Column({ type: 'varchar', length: 40, nullable: true, default: null })
    banner: string | null;

    @Column({ type: 'varchar', length: 7, default: '#5865f2' })
    primaryColor: string;

    @Column({ type: 'varchar', length: 500, nullable: true, default: null })
    bio: string | null;

    @Column({ type: 'varchar', length: 40, nullable: true, default: null })
    pronouns: string | null;

    @Index()
    @Column({ type: 'varchar', unique: true })
    username: string;

    @Index()
    @Column({ type: 'varchar', length: 254, nullable: true, select: false })
    email: string | null;

    @Column({ type: 'varchar', select: false })
    password: string;

    @Column({ type: 'integer', default: 0 })
    flags: number;

    @Column({ type: 'jsonb', default: () => `'${JSON.stringify(defaultUserPreferences)}'::jsonb` })
    preferences: UserPreferences;

    @Column({ type: 'timestamptz', nullable: true, select: false })
    termsAcceptedAt: Date | null;

    @Column({ type: 'timestamptz', nullable: true, select: false })
    lastActiveAt: Date | null;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt: Date;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;

    @OneToMany(() => Session, (session) => session.user)
    sessions: Session[];

    @OneToMany(() => Todo, (todo) => todo.user)
    todos: Todo[];
}
