import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import type { DatabaseConfig } from '../config/configuration';
import { entities } from './entities';
import { migrations } from './migrations';

/**
 * Builds the TypeORM options shared by the Nest application and the CLI.
 *
 * SQLite is accessed through sql.js (SQLite compiled to WebAssembly) so that
 * installation never needs a native build toolchain or binary download. The
 * database lives in memory and is persisted to `path` after every write
 * (`autoSave`). The resulting file is a standard SQLite database.
 */
export function buildTypeOrmOptions(config: DatabaseConfig): DataSourceOptions {
  if (config.path) {
    const directory = dirname(config.path);
    if (!existsSync(directory)) mkdirSync(directory, { recursive: true });
  }

  return {
    type: 'sqljs',
    location: config.path ?? undefined,
    autoSave: config.path !== null,
    entities,
    migrations,
    migrationsTableName: 'migrations',
    migrationsRun: config.migrationsRun,
    synchronize: false,
    logging: config.logging,
  };
}
