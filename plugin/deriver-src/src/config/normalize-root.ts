export function normalizeRoot(path: string): string {
  return path.replace(/\/{2,}/g, '/').replace(/^(\.\/)+/, '').replace(/(.)\/+$/, '$1')
}
