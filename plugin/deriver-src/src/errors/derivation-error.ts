export class DerivationError extends Error {
  constructor(readonly exitCode: number, message: string) {
    super(message)
    this.name = 'DerivationError'
  }
}
