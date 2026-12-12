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

/** Error thrown when the API rejects the bearer token (HTTP 401). */
export class AuthError extends ApiError {
  constructor(message: string, body: unknown) {
    super(message, 401, body);
    this.name = "AuthError";
  }
}
