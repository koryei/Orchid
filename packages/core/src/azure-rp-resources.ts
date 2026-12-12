/**
 * Shared transport and wire helpers for Azure Resource Manager style SDKs.
 *
 * Every generated `apisguru-apis-azure.com-resources-*` package needs the same
 * request pipeline: positional `{placeholder}` filling that understands
 * multi-segment resource paths, origin-locked URL building, bounded JSON
 * payloads, per-attempt timeouts with abort forwarding, retry with
 * `Retry-After` (numeric or HTTP-date) and bearer-token redaction. Keeping it in
 * `@factory/core` lets each package own only its endpoint table and types.
 */
import { ApiError } from "./index";

export * from "./azure-rp-resources-types";

/** Value accepted as a query-string parameter. */
export type ResourceQueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the transport depends on (Web Standard subset). */
export type ResourceFetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/** Configuration of a {@link ResourceTransport}. */
export interface ResourceTransportConfig {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly token?: string;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: ResourceFetchLike;
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Status and decoded payload of one response. */
export interface ResourceRawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Per-request settings of {@link ResourceTransport.send}. */
export interface ResourceSendOptions {
  readonly query?: Record<string, ResourceQueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameter names whose value is itself a multi-segment resource path. */
export const RESOURCE_PATH_PARAMS: ReadonlySet<string> = new Set<string>([
  "parentResourcePath",
  "resourceType",
  "policyAssignmentId",
  "scope",
]);

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const POLLUTION_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_RETRY_DELAY_MS = 2_000;
const MAX_JSON_DEPTH = 64;

/** Rejects header names and values carrying CRLF, which would split the block. */
export function resourceHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Rejects `../`, `..%2f` and encoded-dot traversal inside one path segment. */
export function assertSafeSegment(value: string): void {
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();
  for (const candidate of [value, decoded]) {
    if (/(^|[/\\])\.\.?([/\\]|$)/.test(candidate) || candidate.split(/[/\\]/).some((part) => part === "..")) {
      throw new Error("Path traversal segment rejected");
    }
  }
}

/** Encodes a multi-segment resource path, validating every segment. */
export function encodeResourcePath(value: string): string {
  const parts = value.split("/").filter((part) => part.length > 0);
  if (parts.length === 0) {
    throw new Error("Missing path parameter");
  }
  return `/${parts
    .map((part) => {
      assertSafeSegment(part);
      return encodeURIComponent(part);
    })
    .join("/")}`;
}

/** Fill `{placeholders}` of a path template from positional parameter values. */
export function fillResourcePath(template: string, values: readonly string[]): string {
  let index = 0;
  return template
    .replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = values[index++];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      if (RESOURCE_PATH_PARAMS.has(key)) {
        return encodeResourcePath(value);
      }
      assertSafeSegment(value);
      return encodeURIComponent(value);
    })
    .replace(/\/{2,}/g, "/");
}

/** Reject prototype-polluting keys and overly deep payloads. */
export function assertSafeJsonPayload(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeJsonPayload(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe object key rejected: ${key}`);
      }
      assertSafeJsonPayload((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** True when the key would rewrite an object prototype. */
export function isPollutingKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Decodes a response body, keeping non-JSON text for error payloads. */
export function parseResponseBody(text: string, ok: boolean): unknown {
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

/** Delay before the next attempt, honouring numeric or HTTP-date `Retry-After`. */
export function retryDelayMs(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    const seconds = Number(trimmed);
    if (trimmed.length > 0 && Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    }
    const date = Date.parse(trimmed);
    if (Number.isFinite(date)) {
      return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_DELAY_MS);
    }
  }
  return baseDelayMs * (attempt + 1);
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(): Error {
  return new DOMException("The operation was aborted.", "AbortError");
}

/**
 * Web-Standards transport for one Azure Resource Manager API version.
 *
 * Holds the credentials, retry budget and timeout of a client instance and
 * exposes `call`, `exists` and `buildUrl` so generated methods stay one-liners.
 */
export class ResourceTransport {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: ResourceFetchLike;
  private readonly sleepFn: (ms: number) => Promise<void>;

  constructor(config: ResourceTransportConfig) {
    this.baseUrl = config.baseUrl;
    this.apiVersion = config.apiVersion;
    this.token = config.token;
    this.headers = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.fetchFn = config.fetch ?? globalThis.fetch;
    this.sleepFn = config.sleep ?? defaultSleep;
  }

  /** Strip the bearer token from anything that may surface to a caller. */
  redact(message: string): string {
    const token = this.token;
    if (token === undefined || token.length === 0) {
      return message;
    }
    return message.split(token).join("[redacted]");
  }

  /** Fill a path template with positional values. */
  fillPath(template: string, values: readonly string[]): string {
    return fillResourcePath(template, values);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ResourceQueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, resourceHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Issue one operation returning the decoded payload. */
  async call<T>(
    method: string,
    template: string,
    values: readonly string[],
    options: ResourceSendOptions = {}
  ): Promise<T> {
    const result = await this.send(method, fillResourcePath(template, values), options);
    return result.data as T;
  }

  /** Issue a HEAD probe and report whether the resource exists. */
  async exists(template: string, values: readonly string[], signal?: AbortSignal): Promise<boolean> {
    try {
      const result = await this.send("HEAD", fillResourcePath(template, values), { signal });
      return result.status >= 200 && result.status < 300;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /** Execute one request with timeout, abort forwarding and bounded retries. */
  async send(method: string, path: string, options: ResourceSendOptions = {}): Promise<ResourceRawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafeJsonPayload(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(resourceHeaderValue(key), resourceHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${resourceHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseResponseBody(await response.text(), response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await this.sleepFn(
            retryDelayMs(response.headers.get("Retry-After"), attempt, this.baseDelayMs)
          );
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await this.sleepFn(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          const message = this.redact(error.message);
          if (message !== error.message) {
            throw new Error(message);
          }
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}
