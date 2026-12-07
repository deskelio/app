import { Entity, Column, CreateDateColumn, UpdateDateColumn, PrimaryGeneratedColumn, OneToMany } from 'typeorm'
import { defaultUserPreferences, type UserPreferences } from '@deskelio/shared'
import { Session } from './session.entity'
import { Todo } from './todo.entity'

@Entity()
export class User {
    @PrimaryGeneratedColumn()
    id: string;

    @Column({ type: 'varchar', nullable: true, default: null })
    displayName: string | null;

    @Column({ type: 'varchar', unique: true })
    username: string;

    @Column({ type: 'varchar', select: false })
    password: string;

    @Column({ type: 'integer', default: 0 })
    flags: number;

    @Column({ type: 'boolean', default: false })
    isDisabled: boolean;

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
