export interface CodeRange {
  kind: 'fence' | 'span'
  from: number
  to: number
  text: string
}
