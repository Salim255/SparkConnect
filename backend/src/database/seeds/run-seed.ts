/**
 * Seeds fictional adult demo accounts for local development.
 * Usage: npm run db:seed   (refuses to run when NODE_ENV=production)
 *
 * All people and addresses below are fictional. The `.test` TLD is reserved
 * (RFC 2606) and can never receive email.
 */
import 'reflect-metadata';
import bcrypt from 'bcryptjs';
import dataSource from '../data-source';
import { AccountStatus } from '../../users/account-status.enum';
import { User } from '../../users/entities/user.entity';

export const DEMO_PASSWORD = 'SparkDemo-2026';

const demoUsers = [
  { firstName: 'Ava', lastName: 'Sterling', email: 'ava.demo@sparkconnect.test' },
  { firstName: 'Noah', lastName: 'Rivers', email: 'noah.demo@sparkconnect.test' },
];

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo accounts in production');
  }

  await dataSource.initialize();
  await dataSource.runMigrations();
  const users = dataSource.getRepository(User);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  for (const demo of demoUsers) {
    if (await users.exist({ where: { email: demo.email } })) {
      console.log(`• ${demo.email} already exists`);
      continue;
    }
    await users.save(users.create({ ...demo, passwordHash, status: AccountStatus.Active }));
    console.log(`✓ Created ${demo.email}`);
  }

  console.log(`\nDemo password for all seeded accounts: ${DEMO_PASSWORD}`);
  await dataSource.destroy();
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
