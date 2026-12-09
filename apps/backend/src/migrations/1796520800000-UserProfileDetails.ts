import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UserProfileDetails1796520800000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "banner" varchar(40) DEFAULT NULL, ADD COLUMN IF NOT EXISTS "bio" varchar(500) DEFAULT NULL, ADD COLUMN IF NOT EXISTS "pronouns" varchar(40) DEFAULT NULL');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" DROP COLUMN "pronouns", DROP COLUMN "bio", DROP COLUMN "banner"');
    }
}
