export interface ScannedLink {
  form: 'md' | 'embed' | 'wiki'
  target: string
  text: string
  written: string
  path: string
  inner: string
  line: number
  start: number
  end: number
}
