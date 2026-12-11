/** Error thrown when a request exceeds the configured per-attempt timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number, message = `Request timed out after ${timeoutMs}ms`) {
    super(message);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}
