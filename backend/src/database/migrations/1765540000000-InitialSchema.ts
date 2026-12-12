import { MigrationInterface, QueryRunner } from 'typeorm';

/** Creates the users and refresh_tokens tables. */
export class InitialSchema1765540000000 implements MigrationInterface {
  name = 'InitialSchema1765540000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" (
        "id" varchar PRIMARY KEY NOT NULL,
        "first_name" varchar(50) NOT NULL,
        "last_name" varchar(50) NOT NULL,
        "email" varchar(254) NOT NULL,
        "password_hash" varchar(60) NOT NULL,
        "status" varchar CHECK( "status" IN ('active','suspended','deactivated') ) NOT NULL DEFAULT ('active'),
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "updated_at" datetime NOT NULL DEFAULT (datetime('now'))
      )`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_users_email" ON "users" ("email") `);

    await queryRunner.query(
      `CREATE TABLE "refresh_tokens" (
        "id" varchar PRIMARY KEY NOT NULL,
        "user_id" varchar(36) NOT NULL,
        "family_id" varchar(36) NOT NULL,
        "token_hash" varchar(64) NOT NULL,
        "expires_at" datetime NOT NULL,
        "revoked_at" datetime,
        "revoked_reason" varchar(32),
        "replaced_by_token_id" varchar(36),
        "user_agent" varchar(255),
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_refresh_tokens_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_refresh_tokens_user_id" ON "refresh_tokens" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_refresh_tokens_family_id" ON "refresh_tokens" ("family_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_refresh_tokens_token_hash" ON "refresh_tokens" ("token_hash") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_refresh_tokens_token_hash"`);
    await queryRunner.query(`DROP INDEX "IDX_refresh_tokens_family_id"`);
    await queryRunner.query(`DROP INDEX "IDX_refresh_tokens_user_id"`);
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(`DROP INDEX "UQ_users_email"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
