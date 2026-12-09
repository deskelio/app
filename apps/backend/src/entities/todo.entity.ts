import type { Relation } from 'typeorm'
import { Entity, Column, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn, PrimaryGeneratedColumn } from 'typeorm'
import { User } from './user.entity'

@Entity()
@Index(['userId', 'createdAt'])
@Index('IDX_todo_user_position', ['userId', 'position', 'id'])
export class Todo {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'bigint' })
    userId: string;

    @Column({ type: 'bool', default: false })
    isCompleted: boolean;

    @Column({ type: 'varchar' })
    title: string;

    @Column({ type: 'double precision', default: 0 })
    position: number;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt: Date;
    
    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;

    @ManyToOne(() => User, (user) => user.todos, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: Relation<User>;
}
