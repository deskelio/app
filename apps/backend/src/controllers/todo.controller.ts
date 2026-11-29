import type { Request, Response } from 'express'
import { CreateTodoInput, DuplicateTodoDateInput, UpdateTodoInput } from '../validators/todo.schema'
import { TodoService } from '../services/todo.service'

export class TodoController {
    static async list(req: Request, res: Response) {
        return res.status(200).json({
            data: await TodoService.repo.findBy({ userId: req.userId })
        });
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

    static async remove(req: Request<{ userId: string; todoId: string; }>, res: Response) {
        await TodoService.remove(req.params.userId, req.params.todoId);

        return res.sendStatus(204);
    }
}
