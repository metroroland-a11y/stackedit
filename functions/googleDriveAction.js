export function onRequest({ request }) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const encodedState = encodeURIComponent(state === null ? undefined : state);
  const destination = new URL(`/app#providerId=googleDrive&state=${encodedState}`, url.origin);

  return Response.redirect(destination, 302);
}
