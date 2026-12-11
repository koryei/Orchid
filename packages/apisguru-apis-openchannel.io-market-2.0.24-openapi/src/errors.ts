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
