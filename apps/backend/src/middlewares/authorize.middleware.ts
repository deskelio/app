import type { Request, Response, NextFunction } from 'express'
import { hasFlag, UserFlags } from '@deskelio/shared'
import type { User } from '../entities/user.entity'
import { UserService } from '../services/user.service'
import { HttpForbiddenError, HttpUnauthorizedError } from '../utils/http-errors'

export type Policy<Resource> = (actor: User, resource: Resource) => boolean | Promise<boolean>;

export function authorizeUser(policy: Policy<User>) {
    return authorize(policy, (req) => UserService.findById(String(req.params.userId)));
}

export function authorize<Resource>(policy: Policy<Resource>, resolveResource?: (req: Request) => Resource | Promise<Resource>) {
    return async (req: Request, _res: Response, next: NextFunction) => {
        if (!req.userId) {
            throw new HttpUnauthorizedError();
        }

        const actor = await UserService.findForAuthentication(req.userId);
        if (!actor) {
            throw new HttpUnauthorizedError();
        }

        if (hasFlag(actor.flags, UserFlags.DISABLED)) {
            throw new HttpForbiddenError('USER_DISABLED');
        }

        const resource = resolveResource && (await resolveResource(req));
        if (!(await policy(actor, resource))) {
            throw new HttpForbiddenError();
        }

        return next();
    };
}
