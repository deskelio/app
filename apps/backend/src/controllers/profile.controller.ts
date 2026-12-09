import type { Request, Response } from 'express'
import { ProfileService } from '../services/profile.service'
import type { UpdateProfileInput } from '../validators/profile.schema'

export class ProfileController {
    static async update(req: Request<{ userId: string }, {}, UpdateProfileInput>, res: Response) {
        const files = req.files as Record<string, Express.Multer.File[]> | undefined;
        return res.json({ data: await ProfileService.update(req.params.userId, req.body, {
            avatar: files?.avatar?.[0], banner: files?.banner?.[0]
        }) });
    }
}
