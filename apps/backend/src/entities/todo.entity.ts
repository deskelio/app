import type { Relation } from 'typeorm'
import { Entity, Column, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn, PrimaryGeneratedColumn } from 'typeorm'
import { User } from './user.entity'

@Entity()
@Index('IDX_todo_user_created', ['userId', 'createdAt'])
export class Todo {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'varchar' })
    userId: string;

    @Column({ type: 'bool', default: false })
    isCompleted: boolean;

    @Column({ type: 'varchar' })
    title: string;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt: Date;
    
    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;

    @ManyToOne(() => User, (user) => user.todos, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: Relation<User>;
}
