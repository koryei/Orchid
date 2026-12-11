/**
 * Credential hygiene: redaction of secrets before they reach logs or error
 * messages, and a mutex that collapses concurrent OAuth refreshes so a slow
 * token endpoint cannot be raced into issuing several tokens.
 */

const BEARER = /(Bearer\s+)[\w\-._~+/=]+/gi;
const ASSIGNED = /((?:token|secret|password|key|authorization)["']?\s*[:=]\s*["']?)[^\s"',}]+/gi;

/** Redact anything that looks like a credential before it reaches a log. */
export function redact(value: string): string {
  return value.replace(BEARER, "$1[REDACTED]").replace(ASSIGNED, "$1[REDACTED]");
}

/** One in-flight refresh shared by every concurrent caller. */
export interface RefreshMutex {
  run<T>(factory: () => Promise<T>): Promise<T>;
}

/** Create a mutex that collapses concurrent refreshes into a single call. */
export function createRefreshMutex(): RefreshMutex {
  let inFlight: Promise<unknown> | null = null;
  return {
    run<T>(factory: () => Promise<T>): Promise<T> {
      if (inFlight) {
        return inFlight as Promise<T>;
      }
      const started = factory().finally(() => {
        inFlight = null;
      });
      inFlight = started;
      return started;
    },
  };
}
