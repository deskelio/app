import type { MigrationInterface, QueryRunner } from 'typeorm'

export class TodoOrder1796521100000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "todo" ADD COLUMN IF NOT EXISTS "position" double precision NOT NULL DEFAULT 0');
        await queryRunner.query(`WITH ranked AS (
            SELECT id, row_number() OVER (PARTITION BY "userId" ORDER BY "createdAt" DESC, id DESC) * 1024.0 AS rank FROM todo
        ) UPDATE todo SET position = ranked.rank FROM ranked WHERE todo.id = ranked.id`);
        await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_todo_user_position" ON "todo" ("userId", "position", "id")');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP INDEX IF EXISTS "IDX_todo_user_position"');
        await queryRunner.query('ALTER TABLE "todo" DROP COLUMN "position"');
    }
}
