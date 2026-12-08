import assert from 'node:assert/strict';
import test from 'node:test';
import { exchangeGithubCode } from '../../functions/_shared/githubOAuth.mjs';
import { buildPublicConfig } from '../../functions/_shared/publicConfig.mjs';
import { onRequest as githubTokenRoute } from '../../functions/oauth2/githubToken.js';
import { onRequest as publicConfigRoute } from '../../functions/conf.js';
import { onRequest as oauthCallbackRoute } from '../../functions/oauth2/callback.js';
import { onRequest as landingRoute } from '../../functions/index.js';
import { onRequest as sitemapRoute } from '../../functions/sitemap.xml.js';
import { onRequest as googleDriveActionRoute } from '../../functions/googleDriveAction.js';

const env = {
  GITHUB_CLIENT_ID: 'test-client-id',
  GITHUB_CLIENT_SECRET: 'test-client-secret',
};

function makeRequest(payload) {
  return new Request('https://stackedit.test/oauth2/githubToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

test('exchanges a valid authorization code and returns only the access token', async () => {
  let upstreamCall;
  const response = await exchangeGithubCode(
    makeRequest({ clientId: env.GITHUB_CLIENT_ID, code: 'one-time-code' }),
    env,
    async (url, options) => {
      upstreamCall = { url, options };
      return new Response(JSON.stringify({
        access_token: 'test-access-token',
        token_type: 'bearer',
        scope: 'public_repo,gist',
      }), { status: 200 });
    },
  );

  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'test-access-token');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(upstreamCall.url, 'https://github.com/login/oauth/access_token');
  assert.equal(upstreamCall.options.method, 'POST');
  assert.match(upstreamCall.options.headers.Accept, /application\/json/);
  const form = new URLSearchParams(upstreamCall.options.body);
  assert.equal(form.get('client_id'), env.GITHUB_CLIENT_ID);
  assert.equal(form.get('client_secret'), env.GITHUB_CLIENT_SECRET);
  assert.equal(form.get('code'), 'one-time-code');
});

test('rejects a client ID that does not match the configured app without contacting GitHub', async () => {
  let called = false;
  const response = await exchangeGithubCode(
    makeRequest({ clientId: 'another-app', code: 'one-time-code' }),
    env,
    async () => {
      called = true;
      return new Response('{}');
    },
  );

  assert.equal(response.status, 400);
  assert.equal(called, false);
});

test('rejects malformed JSON and missing authorization codes', async () => {
  const malformed = new Request('https://stackedit.test/oauth2/githubToken', {
    method: 'POST',
    body: '{',
  });
  assert.equal((await exchangeGithubCode(malformed, env)).status, 400);

  const missingCode = await exchangeGithubCode(
    makeRequest({ clientId: env.GITHUB_CLIENT_ID }),
    env,
  );
  assert.equal(missingCode.status, 400);
});

test('reports missing server credentials without exposing or forwarding them', async () => {
  let called = false;
  const response = await exchangeGithubCode(
    makeRequest({ clientId: env.GITHUB_CLIENT_ID, code: 'one-time-code' }),
    { GITHUB_CLIENT_ID: env.GITHUB_CLIENT_ID },
    async () => {
      called = true;
      return new Response('{}');
    },
  );

  assert.equal(response.status, 503);
  assert.equal(await response.text(), 'GitHub sign-in is not configured.');
  assert.equal(called, false);
});

test('does not return GitHub error details to the browser', async () => {
  const response = await exchangeGithubCode(
    makeRequest({ clientId: env.GITHUB_CLIENT_ID, code: 'bad-code' }),
    env,
    async () => new Response(JSON.stringify({
      error: 'bad_verification_code',
      error_description: 'sensitive upstream detail',
    }), { status: 200 }),
  );

  assert.equal(response.status, 400);
  const text = await response.text();
  assert.equal(text, 'GitHub authorization failed.');
  assert.equal(text.includes('sensitive upstream detail'), false);
  assert.equal(text.includes(env.GITHUB_CLIENT_SECRET), false);
});

test('public runtime config includes provider IDs but never the GitHub secret', () => {
  const config = buildPublicConfig({
    ...env,
    GOOGLE_CLIENT_ID: 'google-client-id',
    DROPBOX_APP_KEY: 'dropbox-app-key',
  });

  assert.equal(config.githubClientId, env.GITHUB_CLIENT_ID);
  assert.equal(config.googleClientId, 'google-client-id');
  assert.equal(config.dropboxAppKey, 'dropbox-app-key');
  assert.equal(Object.hasOwn(config, 'allowSponsorship'), false);
  assert.equal(Object.hasOwn(config, 'githubClientSecret'), false);
  assert.equal(JSON.stringify(config).includes(env.GITHUB_CLIENT_SECRET), false);
});

test('Pages OAuth route rejects methods other than POST', async () => {
  const response = await githubTokenRoute({
    request: new Request('https://stackedit.test/oauth2/githubToken'),
    env,
  });

  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('Pages OAuth route forwards a valid request to the GitHub exchange', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://github.com/login/oauth/access_token');
    const form = new URLSearchParams(options.body);
    assert.equal(form.get('code'), 'route-test-code');
    assert.equal(form.get('client_secret'), env.GITHUB_CLIENT_SECRET);
    return new Response(JSON.stringify({ access_token: 'route-test-token' }), {
      status: 200,
    });
  };

  try {
    const response = await githubTokenRoute({
      request: makeRequest({ clientId: env.GITHUB_CLIENT_ID, code: 'route-test-code' }),
      env,
    });

    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'route-test-token');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Pages config route returns provider settings but does not expose the secret', async () => {
  const response = await publicConfigRoute({
    env: {
      ...env,
      GOOGLE_CLIENT_ID: 'google-client-id',
      DROPBOX_APP_KEY: 'dropbox-app-key',
    },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(body.githubClientId, env.GITHUB_CLIENT_ID);
  assert.equal(body.googleClientId, 'google-client-id');
  assert.equal(body.dropboxAppKey, 'dropbox-app-key');
  assert.equal(Object.hasOwn(body, 'githubClientSecret'), false);
});

test('Pages OAuth callback returns a no-store page that posts only to its own origin', async () => {
  const response = await oauthCallbackRoute({
    request: new Request('https://stackedit.test/oauth2/callback'),
  });
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.match(html, /const origin = "https:\/\/stackedit\.test";/);
  assert.match(html, /postMessage\(location\.hash \|\| location\.search, origin\)/);
});

test('Pages root preserves the landing page entry route', async () => {
  const response = await landingRoute({
    request: new Request('https://stackedit.test/'),
  });

  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), 'https://stackedit.test/static/landing/index.html');
});

test('Pages sitemap route points at the copied static sitemap', async () => {
  const response = await sitemapRoute({
    request: new Request('https://stackedit.test/sitemap.xml'),
  });

  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), 'https://stackedit.test/static/sitemap.xml');
});

test('Pages Google Drive action preserves the state redirect into the app', async () => {
  const response = await googleDriveActionRoute({
    request: new Request('https://stackedit.test/googleDriveAction?state=read%20file'),
  });

  assert.equal(response.status, 302);
  assert.equal(
    response.headers.get('location'),
    'https://stackedit.test/app#providerId=googleDrive&state=read%20file',
  );
});
