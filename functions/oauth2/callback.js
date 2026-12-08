export function onRequest({ request }) {
  const origin = new URL(request.url).origin;
  const page = `<!DOCTYPE html>
<html>
  <body>
    <script>
      const origin = ${JSON.stringify(origin)};
      (window.opener || window.parent).postMessage(location.hash || location.search, origin);
    </script>
  </body>
</html>`;

  return new Response(page, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'",
      'Content-Type': 'text/html; charset=utf-8',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
