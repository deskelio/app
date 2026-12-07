import type { MigrationInterface, QueryRunner } from 'typeorm'

export class SessionActivity1796520200000 implements MigrationInterface {
    name = 'SessionActivity1796520200000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "session" ADD "lastActiveAt" TIMESTAMP WITH TIME ZONE');
        await queryRunner.query('ALTER TABLE "session" ALTER COLUMN "lastActiveAt" SET DEFAULT now()');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "session" DROP COLUMN "lastActiveAt"');
    }
}
