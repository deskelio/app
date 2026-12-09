import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UserSnowflakeEmail1796520400000 implements MigrationInterface {
    name = 'UserSnowflakeEmail1796520400000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "session" DROP CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53"`);
        await queryRunner.query(`ALTER TABLE "todo" DROP CONSTRAINT "FK_1e982e43f63a98ad9918a86035c"`);
        await queryRunner.query(`ALTER TABLE "user" ALTER COLUMN "id" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "user" ALTER COLUMN "id" TYPE bigint USING "id"::bigint`);
        await queryRunner.query(`ALTER TABLE "session" ALTER COLUMN "userId" TYPE bigint USING "userId"::bigint`);
        await queryRunner.query(`ALTER TABLE "todo" ALTER COLUMN "userId" TYPE bigint USING "userId"::bigint`);
        await queryRunner.query(`ALTER TABLE "session" ADD CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE`);
        await queryRunner.query(`ALTER TABLE "todo" ADD CONSTRAINT "FK_1e982e43f63a98ad9918a86035c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE`);
        // Existing accounts keep their IDs and have no email until manually updated/reset.
        await queryRunner.query(`ALTER TABLE "user" ADD "email" character varying(254)`);
        await queryRunner.query(`ALTER TABLE "user" ADD CONSTRAINT "UQ_user_email" UNIQUE ("email")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const [result] = await queryRunner.query(`SELECT EXISTS (SELECT 1 FROM "user" WHERE "id" > 2147483647 OR "id" < 1) AS "hasSnowflakes"`);
        if (result.hasSnowflakes) {
            throw new Error('Cannot restore integer IDs while Snowflake users exist. Back up and remove/reset those accounts first.');
        }

        await queryRunner.query(`ALTER TABLE "session" DROP CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53"`);
        await queryRunner.query(`ALTER TABLE "todo" DROP CONSTRAINT "FK_1e982e43f63a98ad9918a86035c"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "email"`);
        await queryRunner.query(`ALTER TABLE "session" ALTER COLUMN "userId" TYPE integer USING "userId"::integer`);
        await queryRunner.query(`ALTER TABLE "todo" ALTER COLUMN "userId" TYPE integer USING "userId"::integer`);
        await queryRunner.query(`ALTER TABLE "user" ALTER COLUMN "id" TYPE integer USING "id"::integer`);
        await queryRunner.query(`SELECT setval(pg_get_serial_sequence('"user"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0) FROM "user"`);
        await queryRunner.query(`ALTER TABLE "user" ALTER COLUMN "id" SET DEFAULT nextval('user_id_seq'::regclass)`);
        await queryRunner.query(`ALTER TABLE "session" ADD CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE`);
        await queryRunner.query(`ALTER TABLE "todo" ADD CONSTRAINT "FK_1e982e43f63a98ad9918a86035c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE`);
    }
}
