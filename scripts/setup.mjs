#!/usr/bin/env node
/**
 * Local first-run helper.
 *
 * - Creates backend/.env and frontend/.env from their .env.example templates
 *   when they do not exist yet (existing files are never overwritten).
 * - Replaces the JWT secret placeholder with a freshly generated random value,
 *   so no real secret is ever committed to the repository.
 * - Ensures the SQLite data directory exists.
 *
 * Works fully offline and only uses Node.js built-ins.
 */
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const [major] = process.versions.node.split('.').map(Number);
if (major < 22) {
  console.warn(
    `⚠️  Node.js ${process.versions.node} detected. SparkConnect targets Node.js 22 (see .nvmrc).`,
  );
}

function ensureEnvFile(app, transform) {
  const example = join(root, app, '.env.example');
  const target = join(root, app, '.env');
  if (existsSync(target)) {
    console.log(`✓ ${app}/.env already exists — left untouched`);
    return;
  }
  copyFileSync(example, target);
  if (transform) {
    writeFileSync(target, transform(readFileSync(target, 'utf8')));
  }
  console.log(`✓ Created ${app}/.env from ${app}/.env.example`);
}

ensureEnvFile('backend', (content) =>
  content.replace(
    /^JWT_ACCESS_SECRET=.*$/m,
    `JWT_ACCESS_SECRET=${randomBytes(48).toString('base64url')}`,
  ),
);
ensureEnvFile('frontend');

mkdirSync(join(root, 'backend', 'data'), { recursive: true });
console.log('✓ Ensured backend/data directory exists');
console.log(
  '\nNext steps:\n  npm run db:migrate\n  npm run db:seed   (optional demo account)\n  npm run dev',
);
