import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UserProfileColor1796520900000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "profileColor" varchar(7) DEFAULT NULL');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" DROP COLUMN "profileColor"');
    }
}
