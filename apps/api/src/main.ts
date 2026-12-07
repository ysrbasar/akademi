import { Logger } from '@nestjs/common';
import { createApp } from './bootstrap';
import { env } from './config/env';

async function main() {
  const app = await createApp();
  await app.listen(env().PORT);
  Logger.log(`Odak API ${env().PORT} portunda çalışıyor (${env().NODE_ENV}).`, 'Başlangıç');
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
