export interface DocumentReading {
  metadata: Record<string, unknown>
  sections: { name: string, text: string }[]
}
