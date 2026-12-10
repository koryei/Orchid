/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer portal
 * configuration API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-2`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_CONFIGS_PATH = `${SERVICE_PATH}/portalconfigs`;
const PORTAL_CONFIG_PATH = `${PORTAL_CONFIGS_PATH}/{portalConfigId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PORTAL_CONFIGS_PATH, operationId: "PortalConfig_ListByService" },
  { method: "HEAD", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_GetEntityTag" },
  { method: "GET", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_Get" },
  { method: "PATCH", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_Update" },
  { method: "PUT", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_CreateOrUpdate" },
];

/** Default API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2021-12-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A developer portal configuration property bag. */
export interface PortalConfigProperties {
  readonly enableBasicAuth?: boolean;
  readonly signin?: Record<string, unknown>;
  readonly signup?: Record<string, unknown>;
  readonly delegations?: Record<string, unknown>;
  readonly cors?: Record<string, unknown>;
  readonly csp?: Record<string, unknown>;
}

/** Developer portal configuration contract. */
export interface PortalConfigContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalConfigProperties;
}

/** Paged collection of developer portal configurations. */
export interface PortalConfigCollection {
  readonly value?: readonly PortalConfigContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Error payload returned by the management plane. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Address of one API Management service instance. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Address of one developer portal configuration. */
export interface PortalConfigParams extends ServiceParams {
  portalConfigId: string;
}

/** Parameters for list operations. */
export interface ListParams extends ServiceParams {
  top?: number;
  skip?: number;
}

/** Parameters for mutable operations requiring optimistic concurrency. */
export interface MutationParams extends PortalConfigParams {
  ifMatch: string;
  body: PortalConfigContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management plane root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Result of a HEAD request carrying the entity tag. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Result of a GET/PATCH/PUT returning the contract plus its entity tag. */
export interface PortalConfigResult {
  readonly etag: string | null;
  readonly config: PortalConfigContract;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RawResult {
  readonly etag: string | null;
  readonly body: unknown;
}

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, QueryValue>;
  readonly headers: Record<string, string>;
  readonly body: unknown;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (/[/\\?#]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      return match;
    }
    return pathSegment(key, value);
  });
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

function asContract(value: unknown): PortalConfigContract {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as PortalConfigContract;
  }
  return {};
}

function asCollection(value: unknown): PortalConfigCollection {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as PortalConfigCollection;
  }
  return {};
}

/**
 * Typed client for the Azure API Management developer portal configuration API.
 *
 * @example
 * const client = new OrchidClient();
 * const list = await client.listPortalConfigs({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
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

  /** `GET /portalconfigs` — lists the developer portal configurations. */
  async listPortalConfigs(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<PortalConfigCollection> {
    const result = await this.request({
      method: "GET",
      path: fillPath(PORTAL_CONFIGS_PATH, this.address(params)),
      query: { "api-version": this.apiVersion, $top: params.top, $skip: params.skip },
      headers: {},
      body: undefined,
      options,
    });
    return asCollection(result.body);
  }

  /** `HEAD /portalconfigs/{portalConfigId}` — gets the entity tag of a configuration. */
  async getPortalConfigEntityTag(
    params: PortalConfigParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const result = await this.request({
      method: "HEAD",
      path: fillPath(PORTAL_CONFIG_PATH, this.portalConfigAddress(params)),
      query: { "api-version": this.apiVersion },
      headers: {},
      body: undefined,
      options,
    });
    return { etag: result.etag };
  }

  /** `GET /portalconfigs/{portalConfigId}` — gets a developer portal configuration. */
  async getPortalConfig(
    params: PortalConfigParams,
    options: RequestOptions = {}
  ): Promise<PortalConfigResult> {
    const result = await this.request({
      method: "GET",
      path: fillPath(PORTAL_CONFIG_PATH, this.portalConfigAddress(params)),
      query: { "api-version": this.apiVersion },
      headers: {},
      body: undefined,
      options,
    });
    return { etag: result.etag, config: asContract(result.body) };
  }

  /** `PATCH /portalconfigs/{portalConfigId}` — updates a developer portal configuration. */
  async updatePortalConfig(
    params: MutationParams,
    options: RequestOptions = {}
  ): Promise<PortalConfigResult> {
    const result = await this.request({
      method: "PATCH",
      path: fillPath(PORTAL_CONFIG_PATH, this.portalConfigAddress(params)),
      query: { "api-version": this.apiVersion },
      headers: {
        "If-Match": sanitizeHeaderValue(params.ifMatch),
        "Content-Type": "application/json",
      },
      body: params.body,
      options,
    });
    return { etag: result.etag, config: asContract(result.body) };
  }

  /** `PUT /portalconfigs/{portalConfigId}` — creates or updates a developer portal configuration. */
  async createOrUpdatePortalConfig(
    params: MutationParams,
    options: RequestOptions = {}
  ): Promise<PortalConfigResult> {
    const result = await this.request({
      method: "PUT",
      path: fillPath(PORTAL_CONFIG_PATH, this.portalConfigAddress(params)),
      query: { "api-version": this.apiVersion },
      headers: {
        "If-Match": sanitizeHeaderValue(params.ifMatch),
        "Content-Type": "application/json",
      },
      body: params.body,
      options,
    });
    return { etag: result.etag, config: asContract(result.body) };
  }

  private address(params: ServiceParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private portalConfigAddress(params: PortalConfigParams): Record<string, string> {
    return { ...this.address(params), portalConfigId: params.portalConfigId };
  }

  private async request(spec: RequestSpec): Promise<RawResult> {
    const url = this.buildUrl(spec.path, spec.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(spec.headers)) {
          headers.set(key, value);
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          init.body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { etag, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed
        );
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
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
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
