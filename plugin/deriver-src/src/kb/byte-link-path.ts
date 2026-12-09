import { decodeLinkPath } from '@/kb/decode-link-path'

export function byteLinkPath(target: string): string {
  const written = Buffer.from(target.replace(/[#?].*$/s, ''), 'latin1').toString('utf8')
  return Buffer.from(decodeLinkPath(written), 'utf8').toString('latin1')
}
