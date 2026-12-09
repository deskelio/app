import type { Request, Response } from 'express'
import { UserService } from '../services/user.service'
import { AdminPolicy } from '../policies/admin.policy'
import { MonitoringService } from '../services/monitoring.service'
import { searchUsersSchema, type AdminUpdateUserInput } from '../validators/admin.schema'

export class AdminController {
    static async monitoring(_req: Request, res: Response) {
        return res.status(200).json({ data: await MonitoringService.get() });
    }

    static async searchUsers(req: Request, res: Response) {
        const query = searchUsersSchema.safeParse(req.query);
        if (!query.success) {
            return res.status(422).json({ code: 'INVALID_QUERY' });
        }

        return res.status(200).json(await UserService.search(query.data, req.userId));
    }

    static async updateUser(req: Request<{ userId: string; }, {}, AdminUpdateUserInput>, res: Response) {
        if (!req.userId || !AdminPolicy.updateUser(req.userId, req.params.userId, req.body.flags)) {
            return res.status(403).json({ code: 'FORBIDDEN' });
        }
        return res.status(200).json({
            data: await UserService.update(req.params.userId, req.body)
        });
    }
}
