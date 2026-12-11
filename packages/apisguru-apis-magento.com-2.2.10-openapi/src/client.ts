/**
 * Zero-dependency TypeScript SDK for the Magento B2B REST API.
 *
 * Every operation of the OpenAPI document is described by one row of the
 * endpoint table (see `src/endpoints/`), and a single generic request function
 * executes all of them. Only Web Standards are used: `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */
import { ENDPOINTS } from "./endpoints/index.js";

export { ENDPOINTS };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type ParamKind = "path" | "query" | "header" | "cookie";

export type ParamType = "string" | "integer" | "number" | "boolean";

export type Scalar = string | number | boolean;

/** One OpenAPI parameter: [name, location, schema type, required]. */
export type EndpointParam = readonly [string, ParamKind, ParamType, boolean];

/** One OpenAPI operation: [method, path, operationId, parameters, hasRequestBody]. */
export type EndpointRow = readonly [
  string,
  string,
  string,
  readonly EndpointParam[],
  boolean,
];

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestOptions {
  readonly path?: Readonly<Record<string, Scalar>>;
  readonly query?: Readonly<Record<string, Scalar | null | undefined>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly fetch?: FetchLike;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

const DEFAULT_BASE_URL = "https://example.com/rest/default";
const RETRYABLE = new Set([429, 502, 503, 504]);
const UNSAFE = /[\r\n\0]/;

/** 100% of the operations declared by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

function assertSafe(name: string, value: string): string {
  if (UNSAFE.test(value)) throw new Error(`Unsafe characters in ${name}`);
  return value;
}

function encodeSegment(name: string, value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE.test(value)
  ) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

export function buildUrl(
  baseUrl: string,
  template: string,
  pathParams?: Readonly<Record<string, Scalar>>,
  query?: Readonly<Record<string, Scalar | null | undefined>>
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeSegment(key, String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MagentoClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    const headers: Record<string, string> = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafe(key, value);
    }
    if (config.token) headers.Authorization = `Bearer ${assertSafe("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  /** Executes any operation of the API by HTTP method and path template. */
  async request(method: string, template: string, options: RequestOptions = {}): Promise<unknown> {
    const url = buildUrl(this.baseUrl, template, options.path, options.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, assertSafe(key, value));
      }
      let body: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", forwardAbort, { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 5_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Magento request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Executes an operation by its endpoint row. */
  call(row: EndpointRow, options: RequestOptions = {}): Promise<unknown> {
    return this.request(row[0], row[1], options);
  }

  /** Finds the single endpoint row for an operation id. */
  static endpoint(operationId: string): EndpointRow {
    const row = ENDPOINTS.find((candidate) => candidate[2] === operationId);
    if (!row) throw new Error(`Unknown operation: ${operationId}`);
    return row;
  }
}

export function createClient(config: ClientConfig = {}): MagentoClient {
  return new MagentoClient(config);
}
