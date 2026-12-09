export interface BindingRows {
  parameters: Record<string, unknown>[]
  data: Record<string, unknown>[]
  dispatches: Record<string, string>[]
  navigation: Record<string, unknown>[]
  states: Record<string, string>[]
}
