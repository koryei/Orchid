/**
 * Zero-dependency TypeScript SDK for the IBM Containers API
 * (`apisguru-apis-bluemix.net-containers-3.0.0-openapi`).
 *
 * Every operation comes from the compact {@link ROUTES} table and is executed
 * by one generic request function built on Web Standards only: `fetch`,
 * `URL`, `Headers` and `AbortController`. No runtime npm dependencies.
 */
import { inspectPayload, isSafeKey, redactSecret, sanitizeJsonValue, sanitizePathParam } from "./security";
import { ROUTES, pathParams } from "./routes";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: route.method,
  path: route.path,
  operationId: route.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Anything the API can return in a JSON payload. */
export type JsonResult = JsonObject | readonly unknown[] | string | number | boolean | null;

/** Request payload accepted by mutating operations. */
export type RequestBody = string | Blob | JsonObject | readonly unknown[] | number | boolean;

/** Per-call input of a generic operation: path, query, body and options. */
export interface CallInput {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: RequestBody;
  contentType?: string;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bluemix JSON web token sent as `X-Auth-Token`. */
  authToken?: string;
  /** Organization space id sent as `X-Auth-Project-Id`. */
  projectId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Single-flight token refresh invoked once when the API answers 401. */
  refreshAuth?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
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

/** TLS certificate bundle returned by `GET /tlskey`. */
export interface Certificate {
  ca_cert?: string;
  server_cert?: string;
  user_cert?: string;
  user_key?: string;
}

/** Namespace of the private Bluemix registry. */
export interface Namespace {
  namespace?: string;
}

/** Container volume descriptor. */
export interface Volume {
  volName?: string;
  fsID?: string;
  hostPath?: string;
  spaceGuid?: string;
  otherSpaceVisibility?: readonly string[];
}

/** Current state of a single container. */
export interface ContainerStatus {
  NameOrId: string;
  Status?: string;
  Transient?: boolean;
}

/** API and microservice version information. */
export interface ContainersVersion {
  Version?: string;
  ApiVersion?: string;
  Os?: string;
  Arch?: string;
  BuildTime?: string;
  GoVersion?: string;
  KernelVersion?: string;
}

/** Organization and space quota information. */
export interface ContainersQuota {
  account_type?: string;
  country_code?: string;
  org_quota?: JsonObject;
  space_quota?: JsonObject;
}

/** Container sizes plus quota limit and usage. */
export interface ContainersUsage {
  Environment?: string;
  AvailableSizes?: readonly JsonObject[];
  Limits?: JsonObject;
  Usage?: JsonObject;
}

const DEFAULT_BASE_URL = "https://containers-api.ng.bluemix.net/v3";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const CRLF = /[\r\n]/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonResult {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonResult;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function serializeBody(body: RequestBody, contentType: string | undefined): { value: BodyInit; type: string } {
  if (typeof body === "string" || body instanceof Blob) {
    return { value: body, type: contentType ?? "application/json" };
  }
  const issue = inspectPayload(body);
  if (issue !== null) {
    throw new Error(issue);
  }
  return { value: JSON.stringify(sanitizeJsonValue(body)), type: contentType ?? "application/json" };
}

/**
 * Typed client for the IBM Containers API.
 *
 * @example
 * const client = new OrchidClient({ authToken, projectId });
 * const version = await client.call("getVersion");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private authToken: string | undefined;
  private readonly projectId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly refreshAuth: (() => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authToken = options.authToken;
    this.projectId = options.projectId;
    this.headers = options.headers ?? {};
    this.timeoutMs = Math.min(Math.max(options.timeoutMs ?? 15_000, 1), 600_000);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), 10);
    this.baseDelayMs = Math.min(Math.max(options.baseDelayMs ?? 50, 0), 60_000);
    this.refreshAuth = options.refreshAuth;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Current auth token (updated by a successful refresh). */
  get token(): string | undefined {
    return this.authToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    template: string,
    params?: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = params?.[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(sanitizePathParam(key, value));
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!isSafeKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute one operation of the API by its `operationId` (see
   * {@link SDK_ENDPOINTS}) with path parameters, query values and an optional
   * request body.
   */
  async call<T = JsonResult>(operationId: string, input: CallInput = {}): Promise<T> {
    const route = ROUTES.find((entry) => entry.operationId === operationId);
    if (route === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const query: Record<string, QueryValue> = {};
    for (const name of route.query) {
      const value = input.query?.[name];
      if (value !== undefined) {
        query[name] = value;
      }
    }
    let contentType = input.contentType;
    if (route.body === "raw") {
      contentType = contentType ?? "application/tar";
    }
    return this.request<T>(route.method, route.path, {
      pathParams: input.path,
      query,
      body: route.body === null ? undefined : input.body,
      contentType,
      options: { signal: input.signal },
    });
  }

  /** Query parameter names accepted by an operation. */
  queryParams(operationId: string): readonly string[] {
    return ROUTES.find((entry) => entry.operationId === operationId)?.query ?? [];
  }

  /** Path parameter names required by an operation. */
  pathParams(operationId: string): readonly string[] {
    const route = ROUTES.find((entry) => entry.operationId === operationId);
    return route === undefined ? [] : pathParams(route.path);
  }

  private buildHeaders(method: string, body: RequestBody | undefined, contentType: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    }
    if (this.authToken !== undefined) {
      headers.set("X-Auth-Token", sanitizeHeaderValue(this.authToken));
    }
    if (this.projectId !== undefined) {
      headers.set("X-Auth-Project-Id", sanitizeHeaderValue(this.projectId));
    }
    headers.set("Accept", "application/json");
    if (body !== undefined) {
      headers.set("Content-Type", serializeBody(body, contentType).type);
    }
    if (method !== "GET" && method !== "HEAD") {
      headers.set("X-CSRF-Token", "orchid-sdk");
    }
    return headers;
  }

  /**
   * Single-flight auth refresh: concurrent 401 responses share one refresh
   * promise, so the token endpoint is never raced by parallel requests.
   */
  private async refreshToken(): Promise<string> {
    if (this.refreshAuth === undefined) {
      throw new Error("Unauthorized: no token refresh handler configured");
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = this.refreshAuth()
        .then((token) => {
          this.authToken = token;
          return token;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private errorMessage(method: string, template: string, status: number): string {
    const raw = `HTTP ${status} for ${method} ${template}`;
    return redactSecret(redactSecret(raw, this.authToken), this.projectId);
  }

  private async request<T>(
    method: string,
    template: string,
    config: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: RequestBody;
      contentType?: string;
      options?: RequestOptions;
    }
  ): Promise<T> {
    const url = this.buildUrl(template, config.pathParams, config.query);
    const signal = config.options?.signal;
    let retries = 0;
    let refreshed = false;

    while (retries <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const serialized = config.body === undefined ? undefined : serializeBody(config.body, config.contentType);
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(method, config.body, config.contentType),
          signal: controller.signal,
        };
        if (serialized !== undefined) {
          init.body = serialized.value;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.refreshAuth !== undefined) {
          refreshed = true;
          try {
            await this.refreshToken();
          } catch (error) {
            throw new ApiError(
              this.errorMessage(method, template, 401),
              401,
              error instanceof Error ? error.message : null
            );
          }
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && retries < this.maxRetries) {
          retries += 1;
          await sleep(this.retryDelay(response, retries));
          continue;
        }
        throw new ApiError(this.errorMessage(method, template, response.status), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || signal?.aborted) {
          throw error;
        }
        if (retries < this.maxRetries) {
          retries += 1;
          await sleep(this.baseDelayMs * retries);
          continue;
        }
        throw error instanceof Error
          ? new Error(redactSecret(error.message, this.authToken))
          : new Error(`Request failed: ${method} ${template}`);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = (response.headers.get("Retry-After") ?? "").trim();
    const seconds = /^\d{1,4}$/.test(header) ? Number(header) : 0;
    const backoff = this.baseDelayMs * Math.min(2 ** (attempt - 1), 32);
    const jitter = Math.floor(Math.random() * Math.max(this.baseDelayMs, 1));
    return Math.min(seconds > 0 ? seconds * 1000 : backoff + jitter, 30_000);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
