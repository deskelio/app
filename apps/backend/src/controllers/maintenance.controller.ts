import type { Request, Response } from 'express'
import { MaintenanceService } from '../services/maintenance.service'
import type { MaintenanceUpdate } from '@deskelio/shared'

export class MaintenanceController {
    static status(_req: Request, res: Response) {
        return res.json({ data: MaintenanceService.get() });
    }

    static async update(req: Request<{}, {}, MaintenanceUpdate>, res: Response) {
        return res.json({ data: await MaintenanceService.update(req.body) });
    }
}
