export const inspireLock = (version = '0.29.0'): Record<string, string> => ({
  '.inspire.lock': `${JSON.stringify({ inspire_version: version, released: '2026-11-06', template_sha: 'unknown', installed_at: '2026-11-06T00:00:00Z' }, null, 2)}\n`,
})
