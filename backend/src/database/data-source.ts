/**
 * Standalone DataSource used by the TypeORM CLI (migrations) and seed scripts.
 * Loads backend/.env itself because it runs outside the Nest application.
 */
import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { databaseConfig } from '../config/configuration';
import { buildTypeOrmOptions } from './typeorm-options';

loadEnv({ quiet: true });

export default new DataSource({
  ...buildTypeOrmOptions(databaseConfig()),
  // The CLI applies migrations explicitly via `migration:run`.
  migrationsRun: false,
});
