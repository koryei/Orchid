/**
 * Zero-dependency TypeScript SDK for the AlloyDB API (`v1beta`).
 *
 * Every operation is one row of the route table in `./endpoints`; the typed
 * methods are built from that table at construction time, so the shipped
 * bundle stays tiny while keeping 100% OpenAPI endpoint parity.
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, expandPath, hasBody, methodName, wireName, type EndpointSpec } from "./endpoints";
import { assertSafePath, isDangerousKey, payloadProblem, redactSecrets, sanitizeJson } from "./safety";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters of one call. */
export type Params = Readonly<Record<string, QueryValue>>;

/** Decoded JSON response payload. */
export interface Json {
  [key: string]: unknown;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter when not overridden per call. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Uniform shape of every table-driven SDK method. */
export type Method = (pathValue: string, a?: unknown, b?: unknown, c?: unknown) => Promise<Json>;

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

const DEFAULT_BASE_URL = "https://alloydb.googleapis.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Reject header names/values that could inject a second header. */
function headerValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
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

/**
 * Typed client for the AlloyDB API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_ACCESS_TOKEN });
 * const page = await client.projectsLocationsList("projects/demo", { pageSize: 10 });
 */
export class OrchidClient {
  declare readonly projectsLocationsOperationsDelete: Method;
  declare readonly projectsLocationsOperationsGet: Method;
  declare readonly projectsLocationsClustersUsersPatch: Method;
  declare readonly projectsLocationsList: Method;
  declare readonly projectsLocationsOperationsList: Method;
  declare readonly projectsLocationsOperationsCancel: Method;
  declare readonly projectsLocationsClustersInstancesFailover: Method;
  declare readonly projectsLocationsClustersInstancesInjectFault: Method;
  declare readonly projectsLocationsClustersPromote: Method;
  declare readonly projectsLocationsClustersInstancesRestart: Method;
  declare readonly projectsLocationsBackupsList: Method;
  declare readonly projectsLocationsBackupsCreate: Method;
  declare readonly projectsLocationsClustersList: Method;
  declare readonly projectsLocationsClustersCreate: Method;
  declare readonly projectsLocationsClustersCreatesecondary: Method;
  declare readonly projectsLocationsClustersRestore: Method;
  declare readonly projectsLocationsClustersInstancesGetConnectionInfo: Method;
  declare readonly projectsLocationsClustersInstancesList: Method;
  declare readonly projectsLocationsClustersInstancesCreate: Method;
  declare readonly projectsLocationsClustersInstancesCreatesecondary: Method;
  declare readonly projectsLocationsSupportedDatabaseFlagsList: Method;
  declare readonly projectsLocationsClustersUsersList: Method;
  declare readonly projectsLocationsClustersUsersCreate: Method;
  declare readonly projectsLocationsClustersGenerateClientCertificate: Method;

  readonly baseUrl: string;
  private readonly cfg: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.cfg = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const table = this as unknown as Record<string, Method>;
    for (const endpoint of SDK_ENDPOINTS) {
      table[methodName(endpoint.operationId)] = this.methodFor(endpoint);
    }
  }

  /** Same-origin base of the configured API root. */
  private origin(): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    return base.origin;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, search?: Params): URL {
    assertSafePath(path);
    const origin = this.origin();
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(search ?? {})) {
      if (value === undefined || value === null || value === "" || isDangerousKey(key)) {
        continue;
      }
      url.searchParams.set(wireName(key), String(value));
    }
    return url;
  }

  /** Secrets that must never appear in an error message. */
  private secrets(): readonly (string | undefined)[] {
    return [this.cfg.accessToken, this.cfg.apiKey];
  }

  /**
   * Perform one API call.
   *
   * @param method HTTP verb of the operation.
   * @param path Concrete path, already expanded.
   * @param params Query parameters.
   * @param body JSON request body, when the operation accepts one.
   * @param options Abort signal for the whole call.
   */
  async call(
    method: string,
    path: string,
    params: Params = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<Json> {
    const search: Record<string, QueryValue> = { ...params };
    if (this.cfg.apiKey !== undefined && search.key === undefined) {
      search.key = this.cfg.apiKey;
    }
    const url = this.buildUrl(path, search);
    let sanitized: unknown;
    if (body !== undefined) {
      const problem = payloadProblem(body);
      if (problem !== null) {
        throw new Error(problem);
      }
      sanitized = sanitizeJson(body);
    }
    const max = this.cfg.maxRetries ?? 2;
    const delay = this.cfg.baseDelayMs ?? 50;
    let last: unknown;

    for (let attempt = 0; attempt <= max; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.cfg.timeoutMs ?? 15_000);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
          headers.set(headerName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.cfg.accessToken !== undefined) {
          headers.set("Authorization", headerValue(`Bearer ${this.cfg.accessToken}`));
        }
        let payload: string | undefined;
        if (sanitized !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(sanitized);
        }

        const response = await (this.cfg.fetch ?? globalThis.fetch)(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as Json;
        }
        if (RETRYABLE.has(response.status) && attempt < max) {
          await sleep(this.retryDelay(response, attempt, delay));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        last = error;
        if (attempt < max) {
          await sleep(delay * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(message, this.secrets()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    const fallback = last instanceof Error ? redactSecrets(last.message, this.secrets()) : "Request failed";
    throw new Error(`${fallback}: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number, delay: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return delay * (attempt + 1);
  }

  /**
   * Bind one route-table row to the uniform method signature.
   *
   * Write operations use `(pathValue, body, params, options)`; read
   * operations use `(pathValue, params, options)`.
   */
  private methodFor(endpoint: EndpointSpec): Method {
    const withBody = hasBody(endpoint.method, endpoint.path);
    return async (pathValue, a, b, c) =>
      this.call(
        endpoint.method,
        expandPath(endpoint.path, pathValue),
        (withBody ? b : a) as Params | undefined,
        withBody ? a : undefined,
        (withBody ? c : b) as RequestOptions | undefined
      );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
