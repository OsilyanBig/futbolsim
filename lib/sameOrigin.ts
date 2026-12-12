/** Next can normalize request.url to localhost behind a reverse proxy. */
export function sameOrigin(request:Request) {
  const origin=request.headers.get("origin");
  const host=request.headers.get("host");
  if(!origin || !host) return false;
  try {
    const source=new URL(origin);
    return source.host===host && source.protocol===new URL(request.url).protocol;
  } catch { return false; }
}
