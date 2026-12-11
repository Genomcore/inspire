export function linkCacheName(file: string): string {
  return file.replaceAll('%', '%25').replaceAll('/', '%2F')
}
