#!/usr/bin/env node
/**
 * Generates a TypeORM migration by diffing entities against the database.
 * Usage: npm run db:generate -- AddProfiles
 * Remember to register the new class in src/database/migrations/index.ts.
 */
import { spawnSync } from 'node:child_process';

const name = process.argv[2];
if (!name || !/^[A-Za-z][A-Za-z0-9]*$/.test(name)) {
  console.error('Usage: npm run db:generate -- <PascalCaseMigrationName>');
  process.exit(1);
}

const result = spawnSync(
  'npx',
  [
    'typeorm-ts-node-commonjs',
    '-d',
    'src/database/data-source.ts',
    'migration:generate',
    `src/database/migrations/${name}`,
  ],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);
if (result.status === 0) {
  console.log(`\nNext: add the generated class to src/database/migrations/index.ts`);
}
process.exit(result.status ?? 1);
