import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UserAvatar1796520600000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "avatar" varchar(40) DEFAULT NULL');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" DROP COLUMN "avatar"');
    }
}
