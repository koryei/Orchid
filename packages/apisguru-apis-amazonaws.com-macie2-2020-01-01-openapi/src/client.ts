import { ENDPOINTS, type Endpoint } from "./endpoints";
import type { OperationMethods } from "./operations";
import {
  assertSafeBaseUrl,
  encodePathSegment,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeader,
  sanitizeQueryEntry,
  serializeJsonBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version of the Amazon Macie 2 API. */
export const API_VERSION = "2020-01-01";

/** Service name used to derive the default endpoint host. */
export const SERVICE_NAME = "macie2";

/** 100% of the operations defined in the OpenAPI document, in document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Every operation identifier of the API. */
export const OPERATION_IDS: readonly string[] = ENDPOINTS.map((entry) => entry.operationId);

/** Operation identifier of an OpenAPI operation. */
export type OperationId = string;

/** Decoded JSON object returned by most operations. */
export type Json = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Query parameters of a request. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameters of a request, keyed by template placeholder name. */
export type PathParams = Readonly<Record<string, string | number | boolean>>;

/** Constructor options for {@link MacieClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional Macie 2 endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Options accepted by {@link MacieClient.request}. */
export interface DispatchOptions extends RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

/** Positional arguments of a generated operation method. */
export type OperationArgs = readonly unknown[];

/** Generated method for one operation (see `./operations` for typed signatures). */
export type OperationMethod = (...args: OperationArgs) => Promise<Json>;

/** Generated operation methods, keyed by camelCase operation name. */
export type Operations = OperationMethods;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

/** Build the outgoing header list, validating every name and value. */
function buildHeaders(
  base: Readonly<Record<string, string>>,
  extra: Readonly<Record<string, string>>,
  hasPayload: boolean
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries({ ...base, ...extra })) {
    const [name, safeValue] = sanitizeHeader(key, value);
    headers.set(name, safeValue);
  }
  headers.set("Accept", "application/json");
  if (hasPayload) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

function findEndpoint(operationId: string): Endpoint {
  const endpoint = ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
}

/**
 * Generated operation methods merged into the {@link MacieClient} instance
 * type (declaration merging: the interface is erased at runtime).
 */
export interface MacieClient extends OperationMethods {}

/**
 * Typed client for the Amazon Macie 2 API.
 *
 * Every operation of the OpenAPI document is available as a camelCase method
 * (`client.getMacieSession()`, `client.getMember({ id })`, ...) and through the
 * generic {@link MacieClient.request} dispatcher. Methods are built lazily on
 * first access, so construction stays cheap and the bundle stays small.
 */
export class MacieClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://${SERVICE_NAME}.${this.region}.amazonaws.com`;
    assertSafeBaseUrl(this.baseUrl);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    return new Proxy(this, {
      get: (target, property, receiver) => {
        if (typeof property !== "string" || property in target) {
          return Reflect.get(target, property, receiver) as unknown;
        }
        const endpoint = ENDPOINTS.find((entry) => entry.name === property);
        if (!endpoint) {
          return undefined;
        }
        const method: OperationMethod = (...args) => {
          let index = 0;
          const hasPath = /[#{]/.test(endpoint.path.split("#")[0] ?? "");
          const pathParams = hasPath ? (args[index++] as PathParams | undefined) : undefined;
          const body = endpoint.body ? (args[index++] as Json | undefined) : undefined;
          const query = endpoint.query ? (args[index++] as Query | undefined) : undefined;
          const options = args[index] as RequestOptions | undefined;
          return target.send(endpoint, pathParams, body, query, options);
        };
        Object.defineProperty(target, property, { value: method });
        return method;
      },
    });
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path templates are expanded with {@link encodePathSegment} and any
   * `#fragment` marker carried by the OpenAPI path is dropped from the request
   * target (its values travel as query parameters).
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const rawPath = pathTemplate.split("#")[0] ?? pathTemplate;
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin || url.hostname !== base.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname !== relative && decodeURIComponent(url.pathname) !== relative) {
      throw new Error("URL path escaped the endpoint template (traversal blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          const [safeKey, safeValue] = sanitizeQueryEntry(key, String(item));
          url.searchParams.append(safeKey, safeValue);
        }
      } else {
        const [safeKey, safeValue] = sanitizeQueryEntry(key, String(value));
        url.searchParams.set(safeKey, safeValue);
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request(operationId: OperationId, options: DispatchOptions = {}): Promise<Json> {
    const endpoint = findEndpoint(operationId);
    const body = options.body === undefined ? undefined : (options.body as Json);
    return this.send(endpoint, options.pathParams, body, options.query, options);
  }

  /** Run one operation: build the URL, send it, retry, and parse the reply. */
  private async send(
    endpoint: Endpoint,
    pathParams?: PathParams,
    body?: Json,
    query?: Query,
    options?: RequestOptions
  ): Promise<Json> {
    const { operationId, method } = endpoint;
    const url = this.buildUrl(endpoint.path, pathParams, query);
    const payload = body === undefined ? undefined : serializeJsonBody(body);
    const headers = options?.headers ?? {};
    const signal = options?.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: buildHeaders(this.headers, headers, payload !== undefined),
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed !== null && typeof parsed === "object" ? (parsed as Json) : {};
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${operationId}`);
  }
}

/** Convenience factory mirroring `new MacieClient(options)`. */
export function createClient(options: ClientOptions = {}): MacieClient {
  return new MacieClient(options);
}
