/**
 * Error types raised by the GitLab v3 SDK.
 */

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when the per-attempt timeout (or the caller signal) aborts a request. */
export class TimeoutError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut: boolean) {
    super(message);
    this.name = "TimeoutError";
    this.timedOut = timedOut;
  }
}
