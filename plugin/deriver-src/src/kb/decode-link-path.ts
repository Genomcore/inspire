const punctuation = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'
const hex = /^[0-9A-Fa-f]{2}$/

export function decodeLinkPath(written: string): string {
  let unescaped = ''
  for (let index = 0; index < written.length; index++) {
    const next = written[index + 1] ?? ''
    if (written[index] === '\\' && next !== '' && punctuation.includes(next)) {
      unescaped += next
      index++
    } else unescaped += written[index] ?? ''
  }
  const bytes: number[] = []
  const encoder = new TextEncoder()
  for (let index = 0; index < unescaped.length; index++) {
    const pair = unescaped.slice(index + 1, index + 3)
    if (unescaped[index] === '%' && hex.test(pair)) {
      bytes.push(Number.parseInt(pair, 16))
      index += 2
    } else bytes.push(...encoder.encode(unescaped[index] ?? ''))
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}
