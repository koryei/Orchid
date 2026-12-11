/**
 * Zero-dependency TypeScript SDK for the Azure ApiManagementClient
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-4`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
    operationId: "DeletedServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
    operationId: "DeletedServices_GetByName",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
    operationId: "DeletedServices_Purge",
  },
];

const PATH_DELETED_SERVICES = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices";
const PATH_DELETED_SERVICE_BY_NAME =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}";

/** Default API root taken from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query value for the 2023-03-01-preview ARM surface. */
export const DEFAULT_API_VERSION = "2023-03-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Bearer token or a provider resolving one lazily (e.g. an OAuth refresh). */
export type TokenProvider = string | (() => string | Promise<string>);

/** A soft-deleted API Management service contract. */
export interface DeletedServiceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Pageable collection returned by `DeletedServices_ListBySubscription`. */
export interface DeletedServicesCollection {
  readonly value?: readonly DeletedServiceContract[];
  readonly nextLink?: string;
}

/** Result of the long-running `DeletedServices_Purge` operation. */
export interface PurgeResult {
  readonly status: number;
  readonly location?: string;
  readonly contract?: DeletedServiceContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to 2023-03-01-preview. */
  apiVersion?: string;
  /** Bearer token (or provider) sent as `Authorization: Bearer <token>`. */
  token?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters for the by-name operations. */
export interface DeletedServiceParams {
  subscriptionId: string;
  location: string;
  serviceName: string;
}

/** Path parameters for the subscription-wide list operation. */
export interface SubscriptionParams {
  subscriptionId: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (/[\r\n]/.test(value)) {
      throw new Error("Invalid CRLF sequence in path parameter");
    }
    if (value.includes("/") || value.includes("\\") || value.includes("..")) {
      throw new Error(`Unsafe path parameter (path traversal blocked): ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function asContract(value: unknown): DeletedServiceContract {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as DeletedServiceContract;
  }
  return {};
}

function asCollection(value: unknown): DeletedServicesCollection {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as DeletedServicesCollection;
  }
  return {};
}

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
}

/**
 * Typed client for the Azure API Management ARM control plane.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listDeletedServices({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../providers/Microsoft.ApiManagement/deletedservices` — list one page. */
  async listDeletedServices(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<DeletedServicesCollection> {
    const path = fillPath(PATH_DELETED_SERVICES, { subscriptionId: params.subscriptionId });
    const response = await this.send("GET", path, { "api-version": this.apiVersion }, options);
    return asCollection(response.body);
  }

  /** Follow `nextLink` pages of the list operation, validating every link origin. */
  async listAllDeletedServices(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly DeletedServiceContract[]> {
    const collected: DeletedServiceContract[] = [];
    let page = await this.listDeletedServices(params, options);
    for (const item of page.value ?? []) {
      collected.push(item);
    }
    let guard = 0;
    while (page.nextLink && guard < 100) {
      guard += 1;
      const url = this.assertSameOrigin(page.nextLink);
      const response = await this.send("GET", `${url.pathname}${url.search}`, {}, options);
      page = asCollection(response.body);
      for (const item of page.value ?? []) {
        collected.push(item);
      }
    }
    return collected;
  }

  /** `GET .../locations/{location}/deletedservices/{serviceName}` — get one soft-deleted service. */
  async getDeletedServiceByName(
    params: DeletedServiceParams,
    options: RequestOptions = {}
  ): Promise<DeletedServiceContract> {
    const path = fillPath(PATH_DELETED_SERVICE_BY_NAME, {
      subscriptionId: params.subscriptionId,
      location: params.location,
      serviceName: params.serviceName,
    });
    const response = await this.send("GET", path, { "api-version": this.apiVersion }, options);
    return asContract(response.body);
  }

  /**
   * `DELETE .../locations/{location}/deletedservices/{serviceName}` — purge a
   * soft-deleted service. Accepts 200, 202 (long running) and 204.
   */
  async purgeDeletedService(
    params: DeletedServiceParams,
    options: RequestOptions = {}
  ): Promise<PurgeResult> {
    const path = fillPath(PATH_DELETED_SERVICE_BY_NAME, {
      subscriptionId: params.subscriptionId,
      location: params.location,
      serviceName: params.serviceName,
    });
    const response = await this.send("DELETE", path, { "api-version": this.apiVersion }, options);
    if (response.status !== 200 && response.status !== 202 && response.status !== 204) {
      throw new ApiError(
        `HTTP ${response.status} for DELETE ${path}`,
        response.status,
        response.body
      );
    }
    const location = response.headers.get("location");
    const result: PurgeResult = {
      status: response.status,
      contract: response.body === undefined ? undefined : asContract(response.body),
    };
    return location === null ? result : { ...result, location };
  }

  private assertSameOrigin(link: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(link, `${base}/`);
    if (url.origin !== origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token === undefined) {
      return undefined;
    }
    return typeof this.token === "string" ? this.token : await this.token();
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
