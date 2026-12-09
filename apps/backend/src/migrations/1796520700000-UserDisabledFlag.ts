import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UserDisabledFlag1796520700000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('UPDATE "user" SET "flags" = "flags" | 4 WHERE "isDisabled" = true');
        await queryRunner.query('ALTER TABLE "user" DROP COLUMN "isDisabled"');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" ADD COLUMN "isDisabled" boolean NOT NULL DEFAULT false');
        await queryRunner.query('UPDATE "user" SET "isDisabled" = ("flags" & 4) <> 0, "flags" = "flags" & ~4');
    }
}
