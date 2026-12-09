import { And, LessThan, MoreThanOrEqual, type EntityManager } from 'typeorm'
import { AppDataSource } from '../db'
import { Todo } from '../entities/todo.entity'
import type { ReorderTodoInput } from '../validators/todo.schema'

type CreateTodoData = Pick<Todo, 'title'> & Partial<Pick<Todo, 'createdAt' | 'isCompleted'>>;
type UpdateTodoData = Partial<Pick<Todo, 'title' | 'createdAt' | 'isCompleted' | 'position'>>;

export class TodoRepository {
    constructor(
        private readonly manager: EntityManager = AppDataSource.manager
    ) {}

    private get repo() {
        return this.manager.getRepository(Todo);
    }

    findByUserId(userId: string) {
        return this.repo.find({ where: { userId }, order: { position: 'ASC', id: 'ASC' } });
    }

    findPageByUserId(userId: string, page: number, limit: number) {
        return this.repo.findAndCount({
            where: { userId },
            order: { position: 'ASC', id: 'ASC' },
            skip: (page - 1) * limit,
            take: limit
        });
    }

    findTodayByDateRange(userId: string, start: Date, end: Date) {
        return this.repo.find({
            where: { userId, createdAt: And(MoreThanOrEqual(start), LessThan(end)) },
            order: { isCompleted: 'ASC', position: 'ASC', id: 'ASC' }
        });
    }

    findByDateRange(userId: string, start: Date, end: Date) {
        return this.repo.find({ where: { userId, createdAt: And(MoreThanOrEqual(start), LessThan(end)) }, order: { position: 'ASC', id: 'ASC' } });
    }

    async create(userId: string, data: CreateTodoData) {
        return (await this.createMany(userId, [data]))[0];
    }

    createMany(userId: string, data: CreateTodoData[]) {
        return this.manager.transaction(async manager => {
            // Serialize rank allocation with moves and other inserts for this owner.
            await manager.query('SELECT id FROM "user" WHERE id = $1 FOR UPDATE', [userId]);
            const repo = manager.getRepository(Todo);
            const first = await repo.findOne({ where: { userId }, order: { position: 'ASC', id: 'ASC' } });
            const start = (first?.position ?? 0) - 1024 * data.length;
            return repo.save(data.map((item, index) => repo.create({ ...item, userId, position: start + index * 1024 })));
        });
    }

    reorder(userId: string, { id, targetId, placement }: ReorderTodoInput) {
        return this.manager.transaction(async manager => {
            await manager.query('SELECT id FROM "user" WHERE id = $1 FOR UPDATE', [userId]);
            const repo = manager.getRepository(Todo);
            if (!(await repo.findOne({ where: { userId, id }, lock: { mode: 'pessimistic_write' } }))) return null;
            let target = await repo.findOne({ where: { userId, id: targetId }, lock: { mode: 'pessimistic_write' } });
            if (!target) return null;
            const before = placement === 'before';
            const neighborOf = (position: number) => repo.createQueryBuilder('todo')
                .where('todo.userId = :userId', { userId })
                .andWhere('todo.id NOT IN (:...excluded)', { excluded: [id, targetId] })
                .andWhere(`todo.position ${before ? '<=' : '>='} :position`, { position })
                .orderBy('todo.position', before ? 'DESC' : 'ASC')
                .addOrderBy('todo.id', before ? 'DESC' : 'ASC')
                .getOne();
            let neighbor = await neighborOf(target.position);
            if (neighbor && Math.abs(neighbor.position - target.position) < 0.000001) {
                // Rebalance only when repeated fractional moves exhaust the gap.
                await manager.query(`WITH ranked AS (
                    SELECT id, row_number() OVER (ORDER BY position, id) * 1024.0 AS rank FROM todo WHERE "userId" = $1
                ) UPDATE todo SET position = ranked.rank FROM ranked WHERE todo.id = ranked.id`, [userId]);
                target = await repo.findOneBy({ userId, id: targetId });
                if (!target) return null;
                neighbor = await neighborOf(target.position);
            }
            const position = neighbor
                ? target.position + (neighbor.position - target.position) / 2
                : target.position + (before ? -1024 : 1024);
            return new TodoRepository(manager).update(userId, id, { position });
        });
    }

    async update(userId: string, id: string, data: UpdateTodoData) {
        const result = await this.repo.createQueryBuilder()
            .update(Todo)
            .set(data)
            .where('id = :id AND "userId" = :userId', { id, userId })
            .returning('*')
            .execute();

        return result.raw[0] ? this.repo.create(result.raw[0] as Todo) : null;
    }

    count(userId: string, range?: { start: Date; end: Date }) {
        return this.repo.countBy({
            userId,
            ...(range && { createdAt: And(MoreThanOrEqual(range.start), LessThan(range.end)) })
        });
    }

    deleteScope(userId: string, range?: { start: Date; end: Date }) {
        return this.repo.delete({
            userId,
            ...(range && { createdAt: And(MoreThanOrEqual(range.start), LessThan(range.end)) })
        });
    }

    delete(userId: string, id: string) {
        return this.repo.delete({ userId, id });
    }
}

export const todoRepository = new TodoRepository();
