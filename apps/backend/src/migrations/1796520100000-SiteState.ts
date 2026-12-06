import type { MigrationInterface, QueryRunner } from 'typeorm'

export class SiteState1796520100000 implements MigrationInterface {
    name = 'SiteState1796520100000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "site_state" (
            "id" integer NOT NULL DEFAULT 1,
            "maintenanceEnabled" boolean NOT NULL DEFAULT false,
            "maintenanceMessage" text NOT NULL DEFAULT '',
            "announcementMessage" text NOT NULL DEFAULT '',
            "announcementLevel" character varying(10) NOT NULL DEFAULT 'info',
            "announcementExpiresAt" TIMESTAMP WITH TIME ZONE,
            "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            CONSTRAINT "PK_site_state" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_site_state_singleton" CHECK ("id" = 1)
        )`);
        await queryRunner.query('INSERT INTO "site_state" ("id") VALUES (1)');
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP TABLE "site_state"');
    }
}
