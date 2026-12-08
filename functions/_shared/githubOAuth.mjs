const TOKEN_ENDPOINT = 'https://github.com/login/oauth/access_token';
const RESPONSE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Type': 'text/plain; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
};

function textResponse(status, message) {
  return new Response(message, {
    status,
    headers: RESPONSE_HEADERS,
  });
}

export async function exchangeGithubCode(request, env, fetchImpl = fetch) {
  if (request.method !== 'POST') {
    return textResponse(405, 'Method not allowed.');
  }

  if (!env || !env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return textResponse(503, 'GitHub sign-in is not configured.');
  }

  let payload;
  try {
    payload = await request.json();
  } catch (error) {
    return textResponse(400, 'Invalid OAuth request.');
  }

  const clientId = payload && payload.clientId;
  const code = payload && payload.code;
  if (clientId !== env.GITHUB_CLIENT_ID
    || typeof code !== 'string'
    || !code
    || code.length > 2048) {
    return textResponse(400, 'Invalid OAuth request.');
  }

  const form = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    client_secret: env.GITHUB_CLIENT_SECRET,
    code,
  });

  let upstream;
  try {
    upstream = await fetchImpl(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
  } catch (error) {
    return textResponse(502, 'GitHub authorization failed.');
  }

  let result;
  try {
    result = await upstream.json();
  } catch (error) {
    return textResponse(502, 'GitHub authorization failed.');
  }

  if (!upstream.ok || !result || typeof result.access_token !== 'string'
    || !result.access_token) {
    const status = upstream.status >= 500 ? 502 : 400;
    return textResponse(status, 'GitHub authorization failed.');
  }

  return textResponse(200, result.access_token);
}
