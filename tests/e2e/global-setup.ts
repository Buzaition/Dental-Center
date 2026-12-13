import { resolve } from 'node:path';
import type { FullConfig } from '@playwright/test';
import { preview } from 'vite';
import { AuthService, systemClock } from '@dental/domain';
import { createAuthPersistence } from '@dental/database';
import { createApp } from '../../apps/api/dist/app.js';
import { createFixture } from '../fixtures/database.js';

export default async function setup(config: FullConfig) {
  const origin = config.projects[0]?.use.baseURL;
  if (!origin) throw new Error('Playwright requires a base URL.');
  const { hostname, port } = new URL(origin);
  const fixture = await createFixture(systemClock);
  const { reader, mutations } = createAuthPersistence(fixture.db);
  const app = await createApp({ auth: new AuthService(reader, mutations, systemClock), origin, secureCookie: false });

  try {
    const api = await app.listen({ host: hostname, port: 0 });
    const web = await preview({
      root: resolve('apps/web'),
      preview: { host: hostname, port: Number(port), strictPort: true, proxy: { '/api': { target: api } } },
    });
    process.env.DENTAL_TEST_RECEPTION_PASSWORD = fixture.passwords.reception;
    process.env.DENTAL_TEST_ADMIN_PASSWORD = fixture.passwords.admin;
    return async () => {
      await web.close();
      await app.close();
      await fixture.close();
    };
  } catch (error) {
    await app.close();
    await fixture.close();
    throw error;
  }
}
