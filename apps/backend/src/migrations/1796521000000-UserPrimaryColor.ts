import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UserPrimaryColor1796521000000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" RENAME COLUMN "profileColor" TO "primaryColor"');
        await queryRunner.query('UPDATE "user" SET "primaryColor" = \'#5865f2\' WHERE "primaryColor" IS NULL');
        await queryRunner.query('ALTER TABLE "user" ALTER COLUMN "primaryColor" SET DEFAULT \'#5865f2\', ALTER COLUMN "primaryColor" SET NOT NULL');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "user" ALTER COLUMN "primaryColor" DROP NOT NULL, ALTER COLUMN "primaryColor" DROP DEFAULT');
        await queryRunner.query('ALTER TABLE "user" RENAME COLUMN "primaryColor" TO "profileColor"');
    }
}
