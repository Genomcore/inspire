export class TaskQueue {
  private active = 0
  private readonly waiting: (() => void)[] = []

  constructor(private readonly concurrency: number) {
    if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
      throw new Error('Concurrency must be a positive integer')
    }
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active < this.concurrency) {
      this.active += 1
    } else {
      const slot = Promise.withResolvers<undefined>()
      this.waiting.push(slot.resolve.bind(null, undefined))
      await slot.promise
    }

    try {
      return await task()
    } finally {
      const next = this.waiting.shift()
      if (next) next()
      else this.active -= 1
    }
  }
}
