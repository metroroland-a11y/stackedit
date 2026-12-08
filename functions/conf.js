import { buildPublicConfig } from './_shared/publicConfig.mjs';

export async function onRequest({ env }) {
  return new Response(JSON.stringify(buildPublicConfig(env)), {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
