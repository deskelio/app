import type { MigrationInterface, QueryRunner } from 'typeorm'

export class InitialSchema1796851861346 implements MigrationInterface {
    name = 'InitialSchema1796851861346';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
        await queryRunner.query(`CREATE TABLE "session" ("id" uuid NOT NULL, "userId" bigint NOT NULL, "tokenHash" character varying(97) NOT NULL, "userAgent" text, "ipAddress" inet, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lastActiveAt" TIMESTAMP WITH TIME ZONE DEFAULT now(), CONSTRAINT "PK_f55da76ac1c3ac420f444d2ff11" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_5d97cf9773002b16861b4bb8ae" ON "session"  ("expiresAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_a0b80835e18d19fe988fb99a73" ON "session"  ("userId", "expiresAt") `);
        await queryRunner.query(`CREATE TABLE "todo" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" bigint NOT NULL, "isCompleted" boolean NOT NULL DEFAULT false, "title" character varying NOT NULL, "position" double precision NOT NULL DEFAULT '0', "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d429b7114371f6a35c5cb4776a7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_todo_user_position" ON "todo"  ("userId", "position", "id") `);
        await queryRunner.query(`CREATE INDEX "IDX_454841bd52f801adfa78ccd705" ON "todo"  ("userId", "createdAt") `);
        await queryRunner.query(`CREATE TABLE "user" ("id" bigint NOT NULL, "displayName" character varying, "avatar" character varying(40), "banner" character varying(40), "primaryColor" character varying(7) NOT NULL DEFAULT '#5865f2', "bio" character varying(500), "pronouns" character varying(40), "username" character varying NOT NULL, "email" character varying(254), "password" character varying NOT NULL, "flags" integer NOT NULL DEFAULT '0', "preferences" jsonb NOT NULL DEFAULT '{"language":"en","themeColor":"green","themeFromWallpaper":true,"transitionDuration":1,"homeWallpaper":null,"homeWallpaperBlur":0,"homeWidgets":[{"id":"clock"}],"appOrder":["/apps/admin","/apps/todos","/apps/settings","/apps/rythm","/apps/profile","/apps/notifications"],"homeDesktopGrid":null,"homeTabletGrid":null,"homeMobileGrid":null}'::jsonb, "termsAcceptedAt" TIMESTAMP WITH TIME ZONE, "lastActiveAt" TIMESTAMP WITH TIME ZONE, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_78a916df40e02a9deb1c4b75edb" UNIQUE ("username"), CONSTRAINT "UQ_user_email" UNIQUE ("email"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_78a916df40e02a9deb1c4b75ed" ON "user"  ("username") `);
        await queryRunner.query(`CREATE INDEX "IDX_e12875dfb3b1d92d7d7c5377e2" ON "user"  ("email") `);
        await queryRunner.query(`CREATE TABLE "account_token" ("tokenHash" character varying(64) NOT NULL, "userId" bigint NOT NULL, "purpose" character varying NOT NULL, "email" character varying(254) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_41c5215393b0d23560f5fec06d4" UNIQUE ("userId", "purpose"), CONSTRAINT "PK_1261696c0041394536e91c0a81b" PRIMARY KEY ("tokenHash"))`);
        await queryRunner.query(`CREATE TABLE "notification" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(120) NOT NULL, "message" text NOT NULL, "level" character varying(10) NOT NULL DEFAULT 'info', "showModal" boolean NOT NULL DEFAULT false, "expiresAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_705b6c7cdf9b2c2ff7ac7872cb7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_notification_created" ON "notification"  ("createdAt", "id") `);
        await queryRunner.query(`CREATE TABLE "notification_read" ("userId" bigint NOT NULL, "notificationId" uuid NOT NULL, "readAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_1e23308d0d482e8878c1e8e186a" PRIMARY KEY ("userId", "notificationId"))`);
        await queryRunner.query(`ALTER TABLE "session" ADD CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "todo" ADD CONSTRAINT "FK_1e982e43f63a98ad9918a86035c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "account_token" ADD CONSTRAINT "FK_ca15dea3ff807360bfdd30d9577" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "notification_read" ADD CONSTRAINT "FK_4504a5558a05961b081fdb5492b" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "notification_read" ADD CONSTRAINT "FK_6af7625e18b4acc08274c78d2af" FOREIGN KEY ("notificationId") REFERENCES "notification"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "notification_read" DROP CONSTRAINT "FK_6af7625e18b4acc08274c78d2af"`);
        await queryRunner.query(`ALTER TABLE "notification_read" DROP CONSTRAINT "FK_4504a5558a05961b081fdb5492b"`);
        await queryRunner.query(`ALTER TABLE "account_token" DROP CONSTRAINT "FK_ca15dea3ff807360bfdd30d9577"`);
        await queryRunner.query(`ALTER TABLE "todo" DROP CONSTRAINT "FK_1e982e43f63a98ad9918a86035c"`);
        await queryRunner.query(`ALTER TABLE "session" DROP CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53"`);
        await queryRunner.query(`DROP TABLE "notification_read"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_notification_created"`);
        await queryRunner.query(`DROP TABLE "notification"`);
        await queryRunner.query(`DROP TABLE "account_token"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e12875dfb3b1d92d7d7c5377e2"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_78a916df40e02a9deb1c4b75ed"`);
        await queryRunner.query(`DROP TABLE "user"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_454841bd52f801adfa78ccd705"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_todo_user_position"`);
        await queryRunner.query(`DROP TABLE "todo"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_a0b80835e18d19fe988fb99a73"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5d97cf9773002b16861b4bb8ae"`);
        await queryRunner.query(`DROP TABLE "session"`);
    }
}
