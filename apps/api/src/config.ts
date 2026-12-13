export function readHttpConfig(env: NodeJS.ProcessEnv = process.env) {
  const hosted = env.VERCEL !== undefined || env.VERCEL_ENV !== undefined || env.APP_ENV === 'demo';
  const origin = URL.parse(env.APP_ORIGIN ?? (hosted ? '' : 'http://localhost:5173'));
  if (!origin || !['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
    origin.pathname !== '/' || origin.search || origin.hash || (hosted && origin.protocol !== 'https:')) {
    throw new Error('APP_ORIGIN must be the app origin. Use HTTPS for hosted runs.');
  }

  const port = Number(env.API_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('API_PORT must be an integer between 1 and 65535.');
  }

  return { origin: origin.origin, secureCookie: origin.protocol === 'https:', port };
}
