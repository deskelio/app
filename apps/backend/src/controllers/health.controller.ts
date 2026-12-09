import type { Request, Response } from 'express'

export class HealthController {
    static show(_req: Request, res: Response) {
        return res.status(200).json({ status: 'OK' });
    }
}
