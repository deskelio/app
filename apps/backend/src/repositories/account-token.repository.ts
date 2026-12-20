import type { EntityManager } from 'typeorm'
import { AppDataSource } from '../db'
import { AccountToken } from '../entities/account-token.entity'

type CreateAccountTokenData = Pick<AccountToken, 'tokenHash' | 'userId' | 'purpose' | 'email' | 'createdAt' | 'expiresAt'>;

export class AccountTokenRepository {
    constructor(
        private readonly manager: EntityManager = AppDataSource.manager
    ) {}

    private get repo() {
        return this.manager.getRepository(AccountToken);
    }

    create(data: CreateAccountTokenData) {
        return this.repo.save(this.repo.create(data));
    }

    findByHash(tokenHash: string, purpose: AccountToken['purpose']) {
        return this.repo.findOneBy({ tokenHash, purpose });
    }

    deleteByHash(tokenHash: string) {
        return this.repo.delete({ tokenHash });
    }

    deleteByUserId(userId: string, purpose?: AccountToken['purpose']) {
        return this.repo.delete(purpose === undefined ? { userId } : { userId, purpose });
    }
}
