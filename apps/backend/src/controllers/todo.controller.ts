import type { Request, Response } from 'express'
import { CreateTodoInput, DuplicateTodoDateInput, UpdateTodoInput, TodoScopeInput, ReorderTodoInput, listTodoQuerySchema, todoScopeSchema, todayTodoQuerySchema } from '../validators/todo.schema'
import { TodoService } from '../services/todo.service'

export class TodoController {
    static async list(req: Request, res: Response) {
        const query = listTodoQuerySchema.safeParse(req.query);
        if (!query.success) {
            return res.status(422).json({ code: 'INVALID_QUERY' });
        }

        if (req.query.page !== undefined || req.query.limit !== undefined) {
            return res.status(200).json(await TodoService.listPage(req.userId, query.data));
        }

        return res.status(200).json({
            data: await TodoService.list(req.userId)
        });
    }

    static async today(req: Request, res: Response) {
        const range = todayTodoQuerySchema.safeParse(req.query);
        if (!range.success) return res.status(422).json({ code: 'INVALID_QUERY' });
        return res.status(200).json({ data: await TodoService.today(req.userId, range.data.start, range.data.end) });
    }

    static async create(req: Request<{ userId: string; }, {}, CreateTodoInput>, res: Response) {
        return res.status(201).json({
            data: await TodoService.create(req.params.userId, req.body)
        });
    }

    static async duplicateDate(req: Request<{ userId: string }, {}, DuplicateTodoDateInput>, res: Response) {
        return res.status(201).json({
            data: await TodoService.duplicateDate(req.params.userId, req.body)
        });
    }

    static async update(req: Request<{ userId: string; todoId: string; }, {}, UpdateTodoInput>, res: Response) {
        return res.status(200).json({
            data: await TodoService.update(req.params.userId, req.params.todoId, req.body)
        });
    }

    static async reorder(req: Request<{ userId: string }, {}, ReorderTodoInput>, res: Response) {
        return res.status(200).json({ data: await TodoService.reorder(req.params.userId, req.body) });
    }

    static async count(req: Request, res: Response) {
        const scope = todoScopeSchema.safeParse(req.query);
        if (!scope.success) return res.status(422).json({ code: 'INVALID_QUERY' });
        return res.status(200).json({ data: { count: await TodoService.count(req.userId, scope.data) } });
    }

    static async removeScope(req: Request<{ userId: string }, {}, TodoScopeInput>, res: Response) {
        return res.status(200).json({ data: await TodoService.removeScope(req.params.userId, req.body) });
    }

    static async remove(req: Request<{ userId: string; todoId: string; }>, res: Response) {
        await TodoService.remove(req.params.userId, req.params.todoId);
        return res.sendStatus(204);
    }
}
