import 'bun'

declare module 'bun' {
  export const YAML: { parse(source: string): unknown }
}
