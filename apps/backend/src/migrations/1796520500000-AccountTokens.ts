import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AccountTokens1796520500000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "account_token" (
            "tokenHash" varchar(64) PRIMARY KEY,
            "userId" bigint NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
            "purpose" varchar NOT NULL,
            "email" varchar(254) NOT NULL,
            "expiresAt" timestamptz NOT NULL,
            "createdAt" timestamptz NOT NULL,
            CONSTRAINT "UQ_account_token_user_purpose" UNIQUE ("userId", "purpose")
        )`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP TABLE "account_token"');
    }
}
