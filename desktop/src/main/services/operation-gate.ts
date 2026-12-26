import { DesktopServiceError } from './errors'

export class OperationGate {
  private readonly active = new Set<string>()

  async run<T>(operation: string, action: () => T | Promise<T>): Promise<T> {
    if (this.active.has(operation)) {
      throw new DesktopServiceError(
        'BUSY',
        `${operation} is already in progress. Wait for it to finish.`,
        true,
      )
    }
    this.active.add(operation)
    try {
      return await action()
    } finally {
      this.active.delete(operation)
    }
  }
}
