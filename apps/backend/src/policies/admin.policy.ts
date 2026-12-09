import { hasFlag, UserFlags } from '@deskelio/shared'
import type { User } from '../entities/user.entity'

export class AdminPolicy {
    static updateUser(actorId: string, userId: string, flags?: number) {
        return actorId !== userId || flags === undefined ||
            (hasFlag(flags, UserFlags.ADMIN) && !hasFlag(flags, UserFlags.DISABLED));
    }

    static manageUsers(actor: User) {
        return hasFlag(actor.flags, UserFlags.ADMIN);
    }
}
