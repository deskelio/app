import { MigrationInterface, QueryRunner } from "typeorm"

export class Migrations1796516796447 implements MigrationInterface {
    name = 'Migrations1796516796447'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "todo" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" integer NOT NULL, "isCompleted" boolean NOT NULL DEFAULT false, "title" character varying NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d429b7114371f6a35c5cb4776a7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_todo_user_created" ON "todo"  ("userId", "createdAt") `);
        await queryRunner.query(`CREATE TABLE "user" ("id" SERIAL NOT NULL, "displayName" character varying, "username" character varying NOT NULL, "password" character varying NOT NULL, "flags" integer NOT NULL DEFAULT '0', "isDisabled" boolean NOT NULL DEFAULT false, "preferences" jsonb NOT NULL DEFAULT '{"language":"en","themeColor":"green","themeFromWallpaper":true,"transitionDuration":1,"homeWallpaper":null,"homeWallpaperBlur":0,"homeShowClock":true,"homeShowWeather":false,"homeWeatherLocation":null,"homeWidgets":[{"id":"clock"}],"appOrder":["/apps/admin","/apps/todos","/apps/settings","/apps/rythm"],"homeDesktopGrid":null,"homeTabletGrid":null,"homeMobileGrid":null,"homeClockSize":"3x2","homeWeatherSize":"2x2"}'::jsonb, "termsAcceptedAt" TIMESTAMP WITH TIME ZONE, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_78a916df40e02a9deb1c4b75edb" UNIQUE ("username"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "session" ("id" uuid NOT NULL, "userId" integer NOT NULL, "tokenHash" character varying(97) NOT NULL, "userAgent" text, "ipAddress" inet, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f55da76ac1c3ac420f444d2ff11" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_session_expires" ON "session"  ("expiresAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_session_user_expires" ON "session"  ("userId", "expiresAt") `);
        await queryRunner.query(`ALTER TABLE "todo" ADD CONSTRAINT "FK_1e982e43f63a98ad9918a86035c" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "session" ADD CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "session" DROP CONSTRAINT "FK_3d2f174ef04fb312fdebd0ddc53"`);
        await queryRunner.query(`ALTER TABLE "todo" DROP CONSTRAINT "FK_1e982e43f63a98ad9918a86035c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_session_user_expires"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_session_expires"`);
        await queryRunner.query(`DROP TABLE "session"`);
        await queryRunner.query(`DROP TABLE "user"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_todo_user_created"`);
        await queryRunner.query(`DROP TABLE "todo"`);
    }

}
