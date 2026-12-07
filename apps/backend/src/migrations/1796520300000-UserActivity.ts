import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UserActivity1796520300000 implements MigrationInterface {
    name = 'UserActivity1796520300000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" ADD "lastActiveAt" TIMESTAMP WITH TIME ZONE');
        await queryRunner.query(`UPDATE "user" AS u SET "lastActiveAt" = activity.latest
            FROM (SELECT "userId", MAX("lastActiveAt") AS latest FROM "session" GROUP BY "userId") AS activity
            WHERE CAST(u.id AS TEXT) = CAST(activity."userId" AS TEXT)`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" DROP COLUMN "lastActiveAt"');
    }
}
