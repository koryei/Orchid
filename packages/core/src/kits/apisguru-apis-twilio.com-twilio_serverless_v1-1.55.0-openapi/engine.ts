/**
 * Table-driven request engine for the Twilio Serverless SDK.
 *
 * One generic dispatch loop serves every operation: it expands `{slot}` path
 * parameters, encodes GET query strings and POST form bodies, attaches basic or
 * bearer authentication, enforces a per-attempt timeout and retries throttling
 * and transient server errors with a bounded `Retry-After` backoff.
 */
import {
  MAX_RESPONSE_BYTES,
  assertNoTraversal,
  assertSafeBaseUrl,
  assertSameOrigin,
  assertSafePathSegment,
  sanitizeCredential,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  safeRecord,
} from "./guards";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a form-urlencoded body field. */
export type FormValue = string | number | boolean | readonly string[] | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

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

/** Credentials resolved for one attempt. */
export interface AuthHeader {
  readonly header: string;
  readonly token: string | null;
}

/** Everything the dispatch loop needs, normalised once per client. */
export interface RequestEngineConfig {
  readonly baseUrl: string;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetch: FetchLike;
  readonly authHeader?: () => Promise<AuthHeader | undefined>;
  readonly onUnauthorized?: (token: string) => void;
  readonly redact?: (message: string) => string;
}

/** Per-call options accepted by every generated method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Optional inputs of one dispatch. */
export interface DispatchInput {
  readonly query?: Record<string, QueryValue>;
  readonly form?: Record<string, FormValue>;
  readonly signal?: AbortSignal;
}

const SLOT = /\{([^}]+)\}/g;

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Build a same-origin URL for a known endpoint path. */
export function buildEndpointUrl(
  baseUrl: string,
  path: string,
  query: Record<string, QueryValue> = {}
): URL {
  const root = baseUrl.replace(/\/$/, "");
  const base = assertSafeBaseUrl(root);
  const relative = path.startsWith("/") ? path : `/${path}`;
  assertNoTraversal(relative);
  const url = new URL(`${root}${relative}`);
  assertSameOrigin(url, base.origin);
  for (const [key, value] of Object.entries(safeRecord(query))) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Expand `{slot}` placeholders from positional arguments. */
export function expandSlots(path: string, args: unknown[]): string {
  const rest = [...args];
  return path.replace(SLOT, (_match, name: string) => {
    const value = rest.shift();
    if (typeof value !== "string") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathSegment(name, value));
  });
}

/** Encode a form body, dropping nullish fields and repeating array values. */
export function encodeForm(form: Record<string, FormValue>): string | undefined {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(safeRecord(form))) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        params.append(key, String(entry));
      }
    } else {
      params.append(key, String(value));
    }
  }
  return params.toString() || undefined;
}

function base64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  return btoa(String.fromCharCode(...bytes));
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

/**
 * Dispatch one request with authentication, timeouts, retries and redaction.
 */
export async function dispatchRequest(
  cfg: RequestEngineConfig,
  method: string,
  path: string,
  input: DispatchInput = {}
): Promise<Record<string, unknown>> {
  const url = buildEndpointUrl(cfg.baseUrl, path, input.query ?? {});
  const payload = input.form === undefined ? undefined : encodeForm(input.form);
  const redact = cfg.redact ?? ((message: string): string => message);

  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    const forward = (): void => controller.abort();
    input.signal?.addEventListener("abort", forward, { once: true });
    let sent: string | null = null;
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(cfg.headers)) {
        headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (cfg.authHeader) {
        const auth = await cfg.authHeader();
        if (auth) {
          sent = auth.token;
          headers.set("Authorization", auth.header);
        }
      } else {
        sent = null;
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }

      const response = await cfg.fetch(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      if (text.length > MAX_RESPONSE_BYTES) {
        throw new ApiError(`Response too large for ${method} ${path}`, response.status, undefined);
      }
      const body = parseBody(text, response.ok);
      const status = response.status;
      if (response.ok) {
        return body as Record<string, unknown>;
      }
      if (status === 401 && sent !== null) {
        cfg.onUnauthorized?.(sent);
      }
      if (isRetryable(status) && attempt < cfg.maxRetries) {
        const after = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(
          Number.isFinite(after) && after > 0
            ? Math.min(after * 1000, 2_000)
            : cfg.baseDelayMs * (attempt + 1)
        );
        continue;
      }
      throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, body);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      if (
        error instanceof Error &&
        (error.name === "AbortError" || error.name === "TimeoutError") &&
        input.signal?.aborted === true
      ) {
        throw new Error(redact(message));
      }
      if (attempt >= cfg.maxRetries) {
        throw new Error(redact(message));
      }
      await sleep(cfg.baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
      input.signal?.removeEventListener("abort", forward);
    }
  }
}

/** Build the `Authorization` header for basic credentials. */
export function basicAuth(accountSid: string, authToken: string): AuthHeader {
  const raw = `${sanitizeCredential(accountSid)}:${sanitizeCredential(authToken)}`;
  return { header: `Basic ${base64(raw)}`, token: null };
}
