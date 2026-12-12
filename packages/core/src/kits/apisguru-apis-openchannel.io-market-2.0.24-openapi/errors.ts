/**
 * Error types shared by the OpenChannel Market SDK client and its MCP server.
 */

/**
 * Error raised for locally validated input problems (bad tokens, headers,
 * path parameters, query keys). These messages never contain credentials, so
 * they are surfaced verbatim instead of being passed through redaction.
 */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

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
