/**
 * Transport engine of the Amazon ECS SDK: one generic request function shared
 * by every operation, plus `Retry-After` parsing and the HTTP error type.
 */
import { assertSafePath, assertSafeQueryValue, inspectPayload, redactError, sanitizeHeaders } from "./security";
import type { SingleFlightTokenProvider } from "./auth";
import type { FetchLike, QueryValue } from "./types";

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** Cap applied to a single backoff sleep. */
export const MAX_BACKOFF_MS = 2_000;

/** Default per-attempt timeout in milliseconds. */
export const DEFAULT_TIMEOUT_MS = 15_000;

/** Default number of retries for transient failures. */
export const DEFAULT_RETRIES = 2;

/** Default base backoff delay in milliseconds. */
export const DEFAULT_DELAY_MS = 50;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * The header is either a delay in seconds or an HTTP date; negative and
 * non-numeric values are ignored so a hostile server cannot make the client
 * sleep forever or spin immediately.
 */
export function parseRetryAfter(header: string | null, now = Date.now()): number {
  if (!header) {
    return 0;
  }
  const text = header.trim();
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return Math.max(0, Number(text) * 1000);
  }
  const at = Date.parse(text);
  if (Number.isNaN(at)) {
    return 0;
  }
  return Math.max(0, at - now);
}

/** Parse a JSON body, falling back to the raw text when it is not JSON. */
export function parseBody(text: string): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Error thrown for non-2xx responses. */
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

/** Everything one request needs, resolved by the caller. */
export interface RequestSpec {
  readonly baseUrl: string;
  readonly operationId: string;
  readonly targetPrefix: string;
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>> | undefined;
  readonly signal?: AbortSignal | undefined;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: FetchLike;
  readonly tokenProvider: SingleFlightTokenProvider | null;
}

/**
 * Build a same-origin URL for a known endpoint path.
 *
 * OpenAPI paths here carry a `#X-Amz-Target=...` marker; the fragment is
 * dropped from the request target because the operation travels in the
 * `X-Amz-Target` header. Path traversal, backslash origin-override and
 * control-character injection are rejected before the URL is built.
 */
export function buildUrl(
  baseUrl: string,
  path: string,
  query?: Readonly<Record<string, QueryValue>>
): URL {
  assertSafePath(path);
  const base = baseUrl.replace(/\/+$/, "");
  const origin = new URL(base);
  if (origin.protocol !== "https:" && origin.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${origin.protocol}`);
  }
  const url = new URL((path.split("#")[0] ?? path).replace(/^\/+/, ""), `${base}/`);
  if (url.origin !== origin.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      const text = String(value);
      assertSafeQueryValue(key, text);
      url.searchParams.set(key, text);
    }
  }
  return url;
}

/**
 * Execute one operation with retries, timeouts, abort forwarding, credential
 * refresh and hostile-input hardening.
 */
export async function executeRequest<TOut>(spec: RequestSpec): Promise<TOut> {
  const { operationId, tokenProvider, timeoutMs, maxRetries, baseDelayMs, fetchFn } = spec;
  const url = buildUrl(spec.baseUrl, `/#X-Amz-Target=${spec.targetPrefix}.${operationId}`, spec.query);
  inspectPayload(spec.body);
  const payload = JSON.stringify(spec.body ?? {});
  const secure = tokenProvider ? await tokenProvider.getToken() : undefined;
  const headers = sanitizeHeaders({
    ...spec.headers,
    ...(secure === undefined ? {} : { "X-Amz-Security-Token": secure }),
    "Content-Type": "application/x-amz-json-1.1",
    Accept: "application/json",
    "X-Amz-Target": `${spec.targetPrefix}.${operationId}`,
  });

  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const forwardAbort = (): void => controller.abort();
    spec.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const response = await fetchFn(url, {
        method: "POST",
        headers,
        body: payload,
        signal: controller.signal,
      });
      const data = parseBody(await response.text());

      if (response.ok) {
        return (data ?? {}) as TOut;
      }
      if (response.status === 403 && tokenProvider) {
        tokenProvider.invalidate();
      }
      if (RETRYABLE.has(response.status) && attempt < maxRetries) {
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        await wait(retryAfter > 0 ? Math.min(retryAfter, MAX_BACKOFF_MS) : baseDelayMs * (attempt + 1));
        continue;
      }
      throw new ApiError(
        `HTTP ${response.status} for POST ${spec.targetPrefix}.${operationId}`,
        response.status,
        data
      );
    } catch (error) {
      if (error instanceof ApiError || attempt >= maxRetries) {
        if (timedOut) {
          throw redactError(new Error(`Request timed out after ${timeoutMs}ms`));
        }
        throw redactError(error);
      }
      await wait(baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
      spec.signal?.removeEventListener("abort", forwardAbort);
    }
  }
}
