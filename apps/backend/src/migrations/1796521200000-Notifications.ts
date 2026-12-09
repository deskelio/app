import type { MigrationInterface, QueryRunner } from 'typeorm'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { SiteStatusService } from '../services/site-status.service'

export class Notifications1796521200000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "notification" (
            "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" varchar(120) NOT NULL, "message" text NOT NULL,
            "level" varchar(10) NOT NULL DEFAULT 'info', "showModal" boolean NOT NULL DEFAULT false,
            "expiresAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now(), PRIMARY KEY ("id")
        )`);
        await queryRunner.query('CREATE INDEX "IDX_notification_created" ON "notification" ("createdAt", "id")');
        await queryRunner.query(`CREATE TABLE "notification_read" (
            "userId" bigint NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
            "notificationId" uuid NOT NULL REFERENCES "notification"("id") ON DELETE CASCADE,
            "readAt" timestamptz NOT NULL, PRIMARY KEY ("userId", "notificationId")
        )`);
        await queryRunner.query(`INSERT INTO notification (title, message, level, "showModal", "expiresAt", "createdAt")
            SELECT 'Annonce', "announcementMessage", "announcementLevel", true, "announcementExpiresAt", "updatedAt"
            FROM site_state WHERE "announcementMessage" <> ''`);
        const [legacy] = await queryRunner.query('SELECT "maintenanceEnabled", "maintenanceMessage", "updatedAt" FROM site_state WHERE id = 1');
        if (legacy) {
            await mkdir(dirname(SiteStatusService.file), { recursive: true });
            try {
                await writeFile(SiteStatusService.file, JSON.stringify({
                    maintenance: { enabled: legacy.maintenanceEnabled, message: legacy.maintenanceMessage },
                    updatedAt: new Date(legacy.updatedAt).toISOString()
                }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
            } catch (error) {
                if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
            }
        }
    }
    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP TABLE "notification_read"');
        await queryRunner.query('DROP TABLE "notification"');
        // Leave the operational maintenance file intact, even on application rollback.
    }
}
