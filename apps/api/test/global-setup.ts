import { execSync } from 'node:child_process';

export default function globalSetup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://ozelders:ozelders_dev@localhost:5432/ozelders_test?schema=public';
  const env = { ...process.env, DATABASE_URL: url, SEED_DEMO: 'false', SEED_ADMIN_EMAIL: '', SEED_ADMIN_PASSWORD: '' };
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env, cwd: __dirname + '/..' });
  execSync('npx tsx prisma/seed.ts', { stdio: 'inherit', env, cwd: __dirname + '/..' });
}
