/**
 * Error types and credential redaction for the AWS Security Hub SDK.
 *
 * Every error message and body passes through {@link redactSecrets} so a
 * hostile or chatty upstream response can never leak an authorization header,
 * session token or API key into logs or test output.
 */
import { redactSecrets, redactText } from "./guards";

/** Error thrown for every non-2xx response. */
export class SecurityHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactText(message));
    this.name = "SecurityHubApiError";
    this.status = status;
    this.body = redactSecrets(body);
  }
}

/** Creates a redacted error for a failed transport or protocol step. */
export function toSafeError(error: unknown): Error {
  if (error instanceof SecurityHubApiError) return error;
  if (error instanceof Error) {
    const safe = new Error(redactText(error.message));
    safe.name = error.name;
    return safe;
  }
  return new Error(redactText(String(error)));
}
