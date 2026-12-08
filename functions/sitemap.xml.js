export function onRequest({ request }) {
  return Response.redirect(new URL('/static/sitemap.xml', request.url), 302);
}
