/**
 * Hardened {@link DirectoryClient} wrapper.
 *
 * Applies the hostile-input defences from `./security` on top of the base
 * client: the base URL cannot be origin-overridden, path parameters cannot
 * traverse, query/header names cannot pollute prototypes or smuggle CRLF,
 * request bodies are sanitized, error messages are redacted, and concurrent
 * OAuth token refreshes are collapsed into a single in-flight request.
 */
import { DirectoryApiError } from "./client";
import type { DirectoryClientOptions, QueryValue, RequestOptions } from "./client";
import { DirectoryClient } from "./operations";
import {
  assertSafeBaseUrlString,
  assertSafeHeader,
  assertSafePathParam,
  assertSafeQueryKey,
  redactSecrets,
  sanitizePayload,
} from "./security";

/**
 * Collapses concurrent token refreshes: while one refresh is in flight every
 * caller awaits the same promise, so N parallel requests perform one refresh
 * instead of N racing refreshes.
 */
export function singleFlightToken(
  getToken: () => Promise<string | undefined> | string | undefined
): () => Promise<string | undefined> {
  let inflight: Promise<string | undefined> | null = null;
  return async (): Promise<string | undefined> => {
    if (inflight === null) {
      const pending: Promise<string | undefined> = Promise.resolve()
        .then(() => getToken())
        .finally(() => {
          if (inflight === pending) {
            inflight = null;
          }
        });
      inflight = pending;
    }
    return inflight;
  };
}

/**
 * A {@link DirectoryClient} that validates every untrusted input before the
 * request leaves the process.
 *
 * ```ts
 * const client = new HardenedDirectoryClient({ getToken: refresh });
 * ```
 */
export class HardenedDirectoryClient extends DirectoryClient {
  constructor(o: DirectoryClientOptions = {}) {
    super({
      ...o,
      baseUrl: o.baseUrl === undefined ? undefined : assertSafeBaseUrlString(o.baseUrl),
      getToken: o.getToken === undefined ? undefined : singleFlightToken(o.getToken),
    });
  }

  /** Validates path/query/header/body inputs, then delegates to the transport. */
  override async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const pathParams: Record<string, string> = {};
    for (const [name, value] of Object.entries(opts.pathParams ?? {})) {
      pathParams[name] = assertSafePathParam(String(value));
    }
    const query: Record<string, QueryValue> = {};
    for (const [name, value] of Object.entries(opts.query ?? {})) {
      assertSafeQueryKey(name);
      query[name] = value;
    }
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(opts.headers ?? {})) {
      headers[name] = assertSafeHeader(name, value);
    }
    const body = opts.body === undefined ? undefined : sanitizePayload(opts.body);
    try {
      return await super.request<T>(method, pathTemplate, { pathParams, query, headers, body });
    } catch (err) {
      if (err instanceof DirectoryApiError) {
        throw new DirectoryApiError(redactSecrets(err.message), err.status, err.body);
      }
      throw err;
    }
  }
}
