import type { Request, Response } from 'express'
import z from 'zod'
import { NotificationService } from '../services/notification.service'
import { notificationQuerySchema } from '../validators/notification.schema'

export class NotificationController {
    static async list(req: Request, res: Response) {
        const query = notificationQuerySchema.safeParse(req.query);
        if (!query.success) {
            return res.status(422).json({ code: 'INVALID_QUERY' });
        }
        return res.json(await NotificationService.list(req.userId, query.data));
    }
    static async listAdmin(req: Request, res: Response) {
        const query = notificationQuerySchema.safeParse(req.query);
        if (!query.success) {
            return res.status(422).json({ code: 'INVALID_QUERY' });
        }
        return res.json(await NotificationService.list(req.userId, query.data, true));
    }
    static async summary(req: Request, res: Response) { return res.json({ data: await NotificationService.summary(req.userId) }); }
    static async markRead(req: Request<{ id: string }>, res: Response) {
        if (!z.uuid().safeParse(req.params.id).success) {
            return res.status(422).json({ code: 'INVALID_QUERY' });
        }
        return res.json({ data: await NotificationService.markRead(req.userId, req.params.id) });
    }
    static async markAllRead(req: Request, res: Response) { return res.json({ data: await NotificationService.markRead(req.userId) }); }
    static async create(req: Request, res: Response) { return res.status(201).json({ data: await NotificationService.create(req.body) }); }
    static async remove(req: Request<{ id: string }>, res: Response) {
        if (!z.uuid().safeParse(req.params.id).success) {
            return res.status(422).json({ code: 'INVALID_QUERY' });
        }
        await NotificationService.remove(req.params.id);
        return res.sendStatus(204);
    }
}
