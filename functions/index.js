export function onRequest({ request }) {
  return Response.redirect(new URL('/static/landing/index.html', request.url), 302);
}
