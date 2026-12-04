import { And, LessThan, MoreThanOrEqual, type EntityManager } from 'typeorm'
import { AppDataSource } from '../db'
import { Todo } from '../entities/todo.entity'

type CreateTodoData = Pick<Todo, 'title'> & Partial<Pick<Todo, 'createdAt' | 'isCompleted'>>;
type UpdateTodoData = Partial<Pick<Todo, 'title' | 'createdAt' | 'isCompleted'>>;

export class TodoRepository {
    constructor(
        private readonly manager: EntityManager = AppDataSource.manager
    ) {}

    private get repo() {
        return this.manager.getRepository(Todo);
    }

    findByUserId(userId: string) {
        return this.repo.find({ where: { userId }, order: { createdAt: 'DESC', id: 'DESC' } });
    }

    findPageByUserId(userId: string, page: number, limit: number) {
        return this.repo.findAndCount({
            where: { userId },
            order: { createdAt: 'DESC', id: 'DESC' },
            skip: (page - 1) * limit,
            take: limit
        });
    }

    findByDateRange(userId: string, start: Date, end: Date) {
        return this.repo.findBy({ userId, createdAt: And(MoreThanOrEqual(start), LessThan(end)) });
    }

    create(userId: string, data: CreateTodoData) {
        return this.repo.save(this.repo.create({ ...data, userId }));
    }

    createMany(userId: string, data: CreateTodoData[]) {
        return this.repo.save(data.map((item) => this.repo.create({ ...item, userId })));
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
