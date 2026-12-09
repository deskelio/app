import type { Request, Response } from 'express'
import { SiteStatusService } from '../services/site-status.service'
import type { SiteStatusUpdate } from '@deskelio/shared'

export class SiteController {
    static status(_req: Request, res: Response) {
        return res.set('Cache-Control', 'no-store').json({ data: SiteStatusService.get() });
    }

    static async update(req: Request<{}, {}, SiteStatusUpdate>, res: Response) {
        return res.set('Cache-Control', 'no-store').json({ data: await SiteStatusService.update(req.body) });
    }
}
