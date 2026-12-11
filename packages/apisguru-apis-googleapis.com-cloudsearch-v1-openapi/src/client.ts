/**
 * Zero-dependency TypeScript SDK for the Google Cloud Search API v1.
 *
 * Pure Web Standards (`fetch`, `URL`, `Headers`, `AbortController`, `Blob`), no
 * runtime npm dependencies, hardened against origin overrides, encoded path
 * traversal, prototype pollution, CRLF header injection and refresh storms.
 */
import { Ops } from "./ops";
import type { QueryParams, RequestOptions } from "./ops";

export { Ops } from "./ops";
export type { DateRangeParams, QueryParams, RequestOptions } from "./ops";
export { SDK_ENDPOINTS, SDK_ENDPOINTS_BY_KEY } from "./endpoints";
export type { SdkEndpoint } from "./endpoints";

/** Configuration for {@link CloudSearchClient}. */
export interface CloudSearchClientOptions {
  baseUrl?: string;
  token?: string;
  getToken?: () => Promise<string | undefined> | string | undefined;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and transport failures. */
export class CloudSearchApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Backoff hint in milliseconds parsed from a `Retry-After` header. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudSearchApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE = "https://cloudsearch.googleapis.com";
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const MAX_DEPTH = 32;

function noCrlf(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing header value containing CR or LF");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing invalid header name");
  }
  return name;
}

function safeKey(key: string): string {
  if (UNSAFE.has(key)) {
    throw new Error(`Refusing unsafe key: ${key}`);
  }
  return key;
}

/** Rejects prototype-polluting keys and unbounded nesting before serialisation. */
function scanJson(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Refusing deeply nested payload");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      scanJson(entry, depth + 1);
    }
  } else if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      safeKey(key);
      scanJson((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** Encodes one path segment, rejecting traversal, separators and control bytes. */
function encodeSegment(segment: string): string {
  let current = segment;
  for (let i = 0; i < 2; i++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    current = next;
  }
  if (current === "." || current === ".." || /[/\\\u0000\r\n]/.test(current)) {
    throw new Error("Refusing unsafe path segment");
  }
  return encodeURIComponent(segment);
}

/**
 * Resolves a templated path against `baseUrl`, pinning the result to the
 * configured origin and percent-encoding every path segment.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing base URL with embedded credentials");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return String(value)
      .split("/")
      .map((segment) => encodeSegment(segment))
      .join("/");
  });
  const prefix = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
  const url = new URL(`${prefix}${resolved.startsWith("/") ? "" : "/"}${resolved}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(safeKey(key), String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function serializeBody(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined) {
    return undefined;
  }
  if (typeof body === "string") {
    return body;
  }
  if (
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    body instanceof FormData ||
    body instanceof URLSearchParams
  ) {
    return body;
  }
  if (typeof ReadableStream !== "undefined" && body instanceof ReadableStream) {
    return body as BodyInit;
  }
  if (ArrayBuffer.isView(body)) {
    return body as BodyInit;
  }
  scanJson(body);
  headers.set("Content-Type", "application/json");
  return JSON.stringify(body);
}

function isRetryable(err: unknown): boolean {
  if (err instanceof CloudSearchApiError) {
    return RETRYABLE.has(err.status);
  }
  return err instanceof Error && err.name !== "AbortError";
}

/** Typed client for the Google Cloud Search API v1. */
export class CloudSearchClient extends Ops {
  readonly baseUrl: string;
  private readonly options: CloudSearchClientOptions;
  private pendingToken: Promise<string | undefined> | null = null;

  constructor(options: CloudSearchClientOptions = {}) {
    super();
    this.baseUrl = options.baseUrl ?? BASE;
    this.options = options;
  }

  /** Collapses concurrent refreshes into one in-flight `getToken` call. */
  private async bearer(): Promise<string | undefined> {
    const { token, getToken } = this.options;
    if (token !== undefined) {
      return token;
    }
    if (!getToken) {
      return undefined;
    }
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => getToken())
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Transport with retries, timeouts, abort support and JSON parsing. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const maxRetries = this.options.maxRetries ?? 2;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.send<T>(method, url, opts);
      } catch (err) {
        if (attempt >= maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted = err instanceof CloudSearchApiError ? err.retryAfterMs : undefined;
        await new Promise((resolve) => setTimeout(resolve, hinted ?? (this.options.baseDelayMs ?? 50) * (attempt + 1)));
      }
    }
  }

  private async send<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.options.headers, ...opts.headers })) {
      headers.set(headerName(key), noCrlf(value));
    }
    const bearer = await this.bearer();
    if (bearer) {
      headers.set("Authorization", noCrlf(`Bearer ${bearer}`));
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    const payload = serializeBody(opts.body, headers);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 20_000);
    const onAbort = (): void => controller.abort();
    if (opts.signal?.aborted === true) {
      controller.abort();
    } else {
      opts.signal?.addEventListener("abort", onAbort, { once: true });
    }
    try {
      const response = await (this.options.fetch ?? globalThis.fetch)(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new CloudSearchApiError(`HTTP ${response.status} for ${method}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }
}
