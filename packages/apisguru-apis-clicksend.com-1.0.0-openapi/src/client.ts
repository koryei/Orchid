/**
 * Zero-dependency TypeScript SDK for the ClickSend REST API v3.
 * Web Standards only: fetch, URL, Headers, AbortController, TextEncoder, btoa.
 */
import { ROUTES_1 } from "./routes/part-1";
import { ROUTES_2 } from "./routes/part-2";

/** HTTP verbs used by the ClickSend API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Every `{placeholder}` name appearing in a path template. */
export type PathParams<P extends string> = P extends `${string}{${infer Head}}${infer Tail}`
  ? (Head extends `${infer Name}?${string}`
      ? Name
      : Head extends `${infer Name}&${string}`
        ? Name
        : Head) | PathParams<Tail>
  : never;

/** Arguments accepted by {@link OrchidClient.call} for a given path template. */
export type OperationArgs<P extends string> = {
  query?: Record<string, QueryValue>;
  body?: unknown;
} & ([PathParams<P>] extends [never]
  ? { pathParams?: Record<string, string | number> }
  : { pathParams: Record<PathParams<P> & string, string | number> });

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  username?: string;
  apiKey?: string;
  token?: string;
  refreshToken?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

/** Error thrown when a request exceeds the configured AbortController timeout. */
export class RequestTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request aborted: timed out after ${timeoutMs}ms`);
    this.name = "AbortError";
    this.timeoutMs = timeoutMs;
  }
}

const BASE_URL = "https://rest.clicksend.com/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const REDACTED = "[REDACTED]";
const MAX_SEGMENT_LENGTH = 1024;
const UNSAFE_SEGMENT = /[/\\%\u0000-\u001f\u007f]/;
const CONTROL_CHARS = /[\r\n\u0000]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Keys that could rewrite a prototype when copied into a plain object. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Reject object keys that could pollute a prototype chain. */
export function assertSafeKey(key: string, where = "input"): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe key "${key}" rejected in ${where}`);
  }
  return key;
}

/** Reject CRLF / NUL characters that could split a header or status line. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate an HTTP header name (RFC 7230 `token`). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Percent-encode one path segment, refusing traversal and origin overrides. */
export function safePathSegment(value: string, name = "value"): string {
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (UNSAFE_SEGMENT.test(value) || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Serialize one query value, refusing control characters. */
export function safeQueryValue(value: QueryValue, key: string): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const text = String(value);
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return text;
}

/** Strip credentials (`Basic`/`Bearer` schemes and known secrets) from text. */
export function redactSecrets(
  text: string,
  secrets: readonly (string | undefined)[] = []
): string {
  let out = text.replace(
    /\b(Basic|Bearer)\s+[A-Za-z0-9._~+/=-]+/gi,
    (_match, scheme: string) => `${scheme} ${REDACTED}`
  );
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/** A standard abort error, matching what fetch rejects with. */
export function abortError(): Error {
  return new DOMException("The operation was aborted.", "AbortError");
}

/** Sleep for `ms`, rejecting early (with an AbortError) when `signal` fires. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function basicAuth(username: string, apiKey: string): string {
  const bytes = new TextEncoder().encode(`${username}:${apiKey}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(header: string | null, cap: number): number | undefined {
  if (header === null || header.trim().length === 0) {
    return undefined;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, cap);
  }
  const date = Date.parse(header);
  if (Number.isFinite(date)) {
    return Math.min(Math.max(date - Date.now(), 0), cap);
  }
  return undefined;
}

/** Typed client for the ClickSend REST API v3. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly staticToken: string | undefined;
  private readonly refreshTokenFn: (() => Promise<string>) | undefined;
  private token: string | undefined;
  private refreshInFlight: Promise<string> | undefined;
  private refreshCount = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.username = options.username;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.staticToken = options.token;
    this.refreshTokenFn = options.refreshToken;
    this.token = options.token;
  }

  /** Number of credential refreshes actually issued (never more than the races). */
  get refreshCountValue(): number {
    return this.refreshCount;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key, "query");
      const text = safeQueryValue(value, key);
      if (text !== undefined) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Substitute `{placeholder}` segments of an OpenAPI path template. */
  static expandPath(template: string, values: Record<string, string | number> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
      const name = rawName.trim();
      const value = values[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return safePathSegment(String(value), name);
    });
  }

  /** Redact credentials from text before it reaches an error message or log. */
  redact(text: string): string {
    return redactSecrets(text, [this.apiKey, this.username, this.token, this.staticToken]);
  }

  /** Dispatch any OpenAPI operation by method and path template. */
  async call<P extends string>(
    method: HttpMethod,
    path: P,
    ...rest: [PathParams<P>] extends [never] ? [args?: OperationArgs<P>] : [args: OperationArgs<P>]
  ): Promise<unknown> {
    const args = (rest[0] ?? {}) as OperationArgs<P>;
    const expanded = OrchidClient.expandPath(path, args.pathParams ?? {});
    return this.request(method, expanded, args.query ?? {}, args.body);
  }

  /**
   * Single-flight OAuth/Basic credential refresh: concurrent callers share one
   * in-flight refresh and only one network round-trip is ever issued.
   */
  refreshCredentials(): Promise<string> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }
    const refresh = this.refreshTokenFn;
    if (!refresh) {
      return Promise.resolve(this.token ?? "");
    }
    this.refreshCount += 1;
    const pending = refresh()
      .then((fresh) => {
        if (typeof fresh !== "string" || fresh.length === 0) {
          throw new Error("Token refresh returned an empty credential");
        }
        this.token = fresh;
        return fresh;
      })
      .finally(() => {
        this.refreshInFlight = undefined;
      });
    this.refreshInFlight = pending;
    return pending;
  }

  /** Low-level request helper returning the parsed JSON payload. */
  async request<T = unknown>(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload =
      body !== undefined && method !== "GET" && method !== "HEAD" ? JSON.stringify(body) : undefined;
    const signal = options.signal;
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      if (signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        } else if (this.username !== undefined && this.apiKey !== undefined) {
          headers.set(
            "Authorization",
            basicAuth(sanitizeHeaderValue(this.username), sanitizeHeaderValue(this.apiKey))
          );
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        // 401: refresh the credential once (single-flight) and replay the call.
        if (response.status === 401 && this.refreshTokenFn && !refreshed) {
          refreshed = true;
          await this.refreshCredentials();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          clearTimeout(timer);
          signal?.removeEventListener("abort", forward);
          await sleep(delay, signal);
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw abortError();
        }
        if (timedOut) {
          // A timeout is a transport failure: surface it distinctly, and only
          // retry while attempts remain.
          if (attempt >= this.maxRetries) {
            throw new RequestTimeoutError(this.timeoutMs);
          }
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1), signal);
        continue;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const parsed = parseRetryAfter(header, this.maxRetryDelayMs);
    if (parsed !== undefined) {
      return parsed;
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = `${ROUTES_1}\n${ROUTES_2}`
  .split("\n")
  .filter((row) => row.length > 0)
  .map((row) => {
    const space = row.indexOf(" ");
    const method = row.slice(0, space) as HttpMethod;
    const path = row.slice(space + 1);
    return { method, path, operationId: path };
  });
