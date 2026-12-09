import type { Request, Response } from 'express'
import { AccountTokenService } from '../services/account-token.service'
import type { ForgotPasswordInput, ResetPasswordInput, VerifyEmailInput } from '../validators/account-token.schema'

export class AccountTokenController {
    static async forgotPassword(req: Request<{}, {}, ForgotPasswordInput>, res: Response) {
        await AccountTokenService.request('reset', req.body.email);
        return res.sendStatus(204);
    }

    static async resetPassword(req: Request<{}, {}, ResetPasswordInput>, res: Response) {
        await AccountTokenService.consume('reset', req.body.token, req.body.password);
        return res.sendStatus(204);
    }

    static async requestVerification(req: Request, res: Response) {
        await AccountTokenService.request('verify', req.userId);
        return res.sendStatus(204);
    }

    static async verifyEmail(req: Request<{}, {}, VerifyEmailInput>, res: Response) {
        await AccountTokenService.consume('verify', req.body.token);
        return res.sendStatus(204);
    }
}
