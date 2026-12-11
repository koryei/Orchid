/**
 * Redacts every known secret from a message, keeping the original error
 * instance when nothing needed redaction.
 */
import { redactSecrets } from "./security";

export function redactError(error: Error, secrets: readonly (string | undefined)[]): Error {
  const message = redactSecrets(error.message, secrets);
  return message === error.message ? error : new Error(message);
}
