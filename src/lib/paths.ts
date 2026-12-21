/** Resolve a site-owned route or asset from the selected deployment base. */
export function sitePath(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  return `${base}/${path.replace(/^\/+/, '')}`;
}
