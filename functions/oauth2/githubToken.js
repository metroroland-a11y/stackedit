import { exchangeGithubCode } from '../_shared/githubOAuth.mjs';

export async function onRequest(context) {
  if (context.request.method !== 'POST') {
    return new Response('Method not allowed.', {
      status: 405,
      headers: {
        Allow: 'POST',
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8',
      },
    });
  }

  return exchangeGithubCode(context.request, context.env);
}
