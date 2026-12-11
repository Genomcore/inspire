import { TaskQueue } from '@/solver/task-queue'

export function createTaskQueue(concurrency: number): <T>(task: () => Promise<T>) => Promise<T> {
  const queue = new TaskQueue(concurrency)
  return queue.run.bind(queue)
}
