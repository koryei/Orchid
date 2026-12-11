/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer portal
 * configuration API (`2023-03-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_CONFIGS_PATH = `${SERVICE_ROOT}/portalconfigs`;
const PORTAL_CONFIG_PATH = `${PORTAL_CONFIGS_PATH}/{portalConfigId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PORTAL_CONFIGS_PATH, operationId: "PortalConfig_ListByService" },
  { method: "HEAD", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_GetEntityTag" },
  { method: "GET", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_Get" },
  { method: "PATCH", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_Update" },
  { method: "PUT", path: PORTAL_CONFIG_PATH, operationId: "PortalConfig_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object as returned by Azure Resource Manager. */
export type JsonObject = Record<string, unknown>;

/** A developer portal configuration resource. */
export interface PortalConfigContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
  readonly [key: string]: unknown;
}

/** Paged collection of developer portal configurations. */
export interface PortalConfigCollection {
  readonly value?: readonly PortalConfigContract[];
  readonly nextLink?: string;
  readonly count?: number;
  readonly [key: string]: unknown;
}

/** ARM resource-path parameters shared by every operation. */
export interface ServicePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters accepted by the single-portal-config operations. */
export interface PortalConfigParams extends ServicePathParams {
  portalConfigId: string;
  /** `If-Match` for PATCH/PUT, `If-None-Match` for entity-tag probes. */
  ifMatch?: string;
  ifNoneMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** ARM api-version, defaults to `2023-03-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  /** `If-None-Match` value for conditional reads. */
  ifNoneMatch?: string;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject header values containing CR/LF (header injection). */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode one ARM path segment, rejecting traversal sequences. */
function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Expand `{name}` placeholders with encoded values. */
function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

/** Parse a body defensively: JSON when possible, text otherwise. */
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function serviceParams(params: ServicePathParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function configParams(params: PortalConfigParams): Record<string, string> {
  return { ...serviceParams(params), portalConfigId: params.portalConfigId };
}

/**
 * Typed client for the Azure API Management developer portal configuration API.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const configs = await client.listPortalConfigs({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../portalconfigs` — list the developer portal configurations. */
  async listPortalConfigs(params: ServicePathParams, options: RequestOptions = {}): Promise<PortalConfigCollection> {
    return this.request<PortalConfigCollection>(
      "GET",
      expandPath(PORTAL_CONFIGS_PATH, serviceParams(params)),
      undefined,
      {},
      options
    );
  }

  /** `HEAD .../portalconfigs/{portalConfigId}` — read the entity tag only. */
  async getPortalConfigEntityTag(
    params: PortalConfigParams,
    options: RequestOptions = {}
  ): Promise<{ etag: string | null }> {
    const headers: Record<string, string> = {};
    const ifNoneMatch = options.ifNoneMatch ?? params.ifNoneMatch;
    if (ifNoneMatch !== undefined) {
      headers["If-None-Match"] = ifNoneMatch;
    }
    return this.request<{ etag: string | null }>(
      "HEAD",
      expandPath(PORTAL_CONFIG_PATH, configParams(params)),
      undefined,
      headers,
      options,
      (response) => ({ etag: response.headers.get("ETag") })
    );
  }

  /** `GET .../portalconfigs/{portalConfigId}` — read one portal configuration. */
  async getPortalConfig(params: PortalConfigParams, options: RequestOptions = {}): Promise<PortalConfigContract> {
    const headers: Record<string, string> = {};
    const ifNoneMatch = options.ifNoneMatch ?? params.ifNoneMatch;
    if (ifNoneMatch !== undefined) {
      headers["If-None-Match"] = ifNoneMatch;
    }
    return this.request<PortalConfigContract>(
      "GET",
      expandPath(PORTAL_CONFIG_PATH, configParams(params)),
      undefined,
      headers,
      options
    );
  }

  /** `PATCH .../portalconfigs/{portalConfigId}` — update a portal configuration. */
  async updatePortalConfig(
    params: PortalConfigParams,
    body: PortalConfigContract,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    return this.request<PortalConfigContract>(
      "PATCH",
      expandPath(PORTAL_CONFIG_PATH, configParams(params)),
      body,
      this.ifMatchHeader(params),
      options
    );
  }

  /** `PUT .../portalconfigs/{portalConfigId}` — create or update a portal configuration. */
  async createOrUpdatePortalConfig(
    params: PortalConfigParams,
    body: PortalConfigContract,
    options: RequestOptions = {}
  ): Promise<PortalConfigContract> {
    return this.request<PortalConfigContract>(
      "PUT",
      expandPath(PORTAL_CONFIG_PATH, configParams(params)),
      body,
      this.ifMatchHeader(params),
      options
    );
  }

  private ifMatchHeader(params: PortalConfigParams): Record<string, string> {
    if (params.ifMatch === undefined) {
      return {};
    }
    return { "If-Match": sanitizeHeaderValue(params.ifMatch) };
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions,
    map?: (response: Response, parsed: unknown) => T
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = method === "HEAD" ? undefined : parseBody(text, response.ok);

        if (response.ok) {
          return map ? map(response, parsed) : (parsed as T);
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
