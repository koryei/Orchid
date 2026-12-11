/**
 * Zero-dependency TypeScript SDK for the Jellyfin API v1.
 *
 * Pure Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is described by
 * one row of the endpoint table and exposed through {@link SDK_ENDPOINTS}.
 */
import { ENDPOINT_ROWS } from "./endpoints";
import { pathParamNames, type EndpointRow } from "./endpoints/rows";

export { pathParamNames } from "./endpoints/rows";
export type { EndpointRow } from "./endpoints/rows";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A fully resolved endpoint: manifest entry plus its path parameter names. */
export interface EndpointSpec extends SdkEndpoint {
  readonly paramNames: readonly string[];
}

/** Any value accepted in a query string slot. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number | boolean)[];

/** Query string bag; array values are joined with commas. */
export interface QueryInput {
  readonly [key: string]: QueryValue;
}

/** Minimal structural type of `fetch`, so tests can inject a mock. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Per-request options accepted by {@link OrchidClient.request}. */
export interface OperationInput {
  readonly pathParams?: Readonly<Record<string, string | number | boolean>>;
  readonly query?: QueryInput;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Alias kept for callers that prefer the transport-oriented name. */
export type RequestOptions = OperationInput;

/** Configuration for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `http://jellyfin.local`. */
  readonly baseUrl?: string;
  /** Jellyfin API key, sent as the `api_key` query parameter. */
  readonly apiKey?: string;
  /** Jellyfin access token, sent as `Authorization: MediaBrowser Token="..."`. */
  readonly token?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Custom fetch implementation, defaults to `globalThis.fetch`. */
  readonly fetch?: FetchLike;
  /** Maximum retries for retryable failures, defaults to 2. */
  readonly maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  readonly baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  readonly timeoutMs?: number;
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://jellyfin.local";

/** Error thrown for any non-2xx response or transport failure. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Converts one table row into a manifest entry. */
export function parseRow(row: EndpointRow): EndpointSpec {
  const [method, path, operationId] = row;
  return { method, path, operationId, paramNames: pathParamNames(path) };
}

function dedupeOperationIds(rows: readonly EndpointRow[]): readonly EndpointRow[] {
  const seen = new Map<string, number>();
  return rows.map((row): EndpointRow => {
    const count = seen.get(row[2]) ?? 0;
    seen.set(row[2], count + 1);
    return count === 0 ? row : [row[0], row[1], `${row[2]}_${count + 1}`];
  });
}

/**
 * Machine-readable manifest of every operation implemented by this SDK, one
 * entry per `(METHOD, path)` pair of the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = dedupeOperationIds(ENDPOINT_ROWS).map(parseRow);

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..")) {
    throw new Error("Path parameter must not contain a parent directory segment");
  }
  return encodeURIComponent(raw);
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

function isRetryable(error: unknown): boolean {
  if (error instanceof ApiError) {
    return RETRYABLE_STATUS.has(error.status);
  }
  return error instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Jellyfin API v1. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey?: string;
  private readonly token?: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly fetchFn: FetchLike;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * Resolves a templated path against the configured base URL, rejecting any
   * input that could escape the origin.
   */
  buildUrl(pathTemplate: string, input: OperationInput = {}): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "http:" && base.protocol !== "https:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = input.pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(String(value));
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Resolved URL escaped the configured origin");
    }
    if (this.apiKey) {
      url.searchParams.set("api_key", this.apiKey);
    }
    for (const [key, value] of Object.entries(input.query ?? {})) {
      if (value === undefined || value === null) {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    return url.toString();
  }

  /** JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, input: OperationInput = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, input);
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.attempt<T>(method, url, input);
      } catch (error) {
        if (attempt >= this.maxRetries || !isRetryable(error)) {
          throw error;
        }
        const hint =
          error instanceof ApiError && error.retryAfterMs !== undefined
            ? error.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hint);
      }
    }
  }

  private async attempt<T>(method: string, url: string, input: OperationInput): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(input.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (this.token) {
      headers.set("Authorization", rejectHeaderInjection(`MediaBrowser Token="${this.token}"`));
    }
    let payload: BodyInit | undefined;
    if (input.body !== undefined) {
      if (typeof input.body === "string" || input.body instanceof FormData) {
        payload = input.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(input.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Creates an {@link OrchidClient}. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
