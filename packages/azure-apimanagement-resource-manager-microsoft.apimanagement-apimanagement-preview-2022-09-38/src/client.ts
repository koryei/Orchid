/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tenant Settings API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-38`).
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
const SETTINGS_PATH = `${SERVICE_PATH}/settings`;
const SETTINGS_TYPE_PATH = `${SETTINGS_PATH}/{settingsType}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SETTINGS_PATH, operationId: "TenantSettings_ListByService" },
  { method: "GET", path: SETTINGS_TYPE_PATH, operationId: "TenantSettings_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tenant settings contract returned by the service. */
export interface TenantSettingsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TenantSettingsProperties;
}

/** Settings payload of a {@link TenantSettingsContract}. */
export interface TenantSettingsProperties {
  readonly settings?: Readonly<Record<string, unknown>>;
}

/** Paged collection of tenant settings entities. */
export interface TenantSettingsCollection {
  readonly value?: readonly TenantSettingsContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Error body contract returned by the service. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly { code?: string; message?: string; target?: string }[];
}

/** Error response envelope returned by the service. */
export interface ApiErrorResponse {
  readonly error?: ApiErrorBody;
}

/** Path parameters shared by every tenant settings operation. */
export interface TenantSettingsScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  /** Overrides the client-wide `api-version` query parameter. */
  apiVersion?: string;
}

/** Path parameters for the single-setting operation. */
export interface TenantSettingsTypeScope extends TenantSettingsScope {
  /** The identifier of the settings. */
  settingsType: string;
}

/** Result of {@link OrchidClient.getTenantSettings} including response metadata. */
export interface TenantSettingsGetResult {
  readonly settings: TenantSettingsContract | undefined;
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestConfig {
  method: string;
  path: string;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  options: RequestOptions;
}

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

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

/**
 * Typed client for the Azure API Management Tenant Settings API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listTenantSettings({ subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET` the collection of public tenant settings for the service. */
  async listTenantSettings(
    scope: TenantSettingsScope,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<TenantSettingsCollection> {
    return this.request<TenantSettingsCollection>({
      method: "GET",
      path: expandPath(SETTINGS_PATH, { ...scope }),
      query: { "$filter": filter, "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET` the tenant settings contract for one settings type, including its `ETag`. */
  async getTenantSettings(
    scope: TenantSettingsTypeScope,
    options: RequestOptions = {}
  ): Promise<TenantSettingsGetResult> {
    const response = await this.send({
      method: "GET",
      path: expandPath(SETTINGS_TYPE_PATH, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
    const text = await response.text();
    const parsed = parseBody(text, true);
    return {
      settings: parsed === undefined ? undefined : (parsed as TenantSettingsContract),
      etag: response.headers.get("ETag"),
    };
  }

  private async request<T>(config: RequestConfig): Promise<T> {
    const response = await this.send(config);
    const text = await response.text();
    const parsed = parseBody(text, true);
    return parsed as T;
  }

  private async send(config: RequestConfig): Promise<Response> {
    const url = this.buildUrl(config.path, config.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: config.method, headers, signal: controller.signal };
        if (config.body !== undefined) {
          init.body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${config.method} ${config.path}`, response.status, parsed);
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
        config.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${config.method} ${config.path}`);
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
