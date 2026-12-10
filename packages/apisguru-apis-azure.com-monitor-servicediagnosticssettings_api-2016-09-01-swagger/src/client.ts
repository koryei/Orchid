/**
 * Zero-dependency TypeScript SDK for the Azure Monitor service diagnostics
 * settings API (`apisguru-apis-azure.com-monitor-servicediagnosticssettings_api-2016-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_SETTINGS_PATH = "/{resourceUri}/providers/microsoft.insights/diagnosticSettings/service";

/** 100% of the operations defined in the service diagnostics settings OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_SETTINGS_PATH, operationId: "ServiceDiagnosticSettings_Get" },
  { method: "PATCH", path: SERVICE_SETTINGS_PATH, operationId: "ServiceDiagnosticSettings_Update" },
  { method: "PUT", path: SERVICE_SETTINGS_PATH, operationId: "ServiceDiagnosticSettings_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Specifies the retention policy for a log or metric. */
export interface RetentionPolicy {
  /** The number of days for the retention in days. 0 retains the events indefinitely. */
  readonly days: number;
  /** A value indicating whether the retention policy is enabled. */
  readonly enabled: boolean;
}

/** Settings for a particular diagnostic log category. */
export interface LogSettings {
  /** Name of a diagnostic log category for the resource type. */
  readonly category?: string;
  /** A value indicating whether this log is enabled. */
  readonly enabled: boolean;
  /** The retention policy applied to this log. */
  readonly retentionPolicy?: RetentionPolicy;
}

/** Settings for a particular metric. */
export interface MetricSettings {
  /** A value indicating whether this time grain is enabled. */
  readonly enabled: boolean;
  /** The retention policy applied to this metric. */
  readonly retentionPolicy?: RetentionPolicy;
  /** The time grain of the metric in ISO 8601 duration format. */
  readonly timeGrain: string;
}

/** The diagnostic settings for a service. */
export interface ServiceDiagnosticSettings {
  /** The resource Id for the event hub namespace authorization rule. */
  readonly eventHubAuthorizationRuleId?: string;
  /** The list of log settings. */
  readonly logs?: readonly LogSettings[];
  /** The list of metric settings. */
  readonly metrics?: readonly MetricSettings[];
  /** The service bus rule ID used for streaming diagnostic logs. */
  readonly serviceBusRuleId?: string;
  /** The resource ID of the storage account receiving diagnostic logs. */
  readonly storageAccountId?: string;
  /** The resource ID of the Log Analytics workspace receiving diagnostic logs. */
  readonly workspaceId?: string;
}

/** An Azure resource object. */
export interface Resource {
  /** Azure resource Id (read only). */
  readonly id?: string;
  /** Resource location. */
  readonly location: string;
  /** Azure resource name (read only). */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
  /** Azure resource type (read only). */
  readonly type?: string;
}

/** Description of a service diagnostic setting. */
export interface ServiceDiagnosticSettingsResource extends Resource {
  /** The diagnostic settings for the service. */
  readonly properties?: ServiceDiagnosticSettings;
}

/** Service diagnostic setting resource for patch operations. */
export interface ServiceDiagnosticSettingsResourcePatch {
  /** The diagnostic settings for the service. */
  readonly properties?: ServiceDiagnosticSettings;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  /** Error code. */
  readonly code?: string;
  /** Error message indicating why the operation failed. */
  readonly message?: string;
}

/** Constructor options for {@link ServiceDiagnosticSettingsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-09-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2016-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceUri"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeResourcePath(value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter: resourceUri");
  }
  return `/${segments.join("/")}`;
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Monitor service diagnostics settings API.
 *
 * @example
 * const client = new ServiceDiagnosticSettingsClient({ token: process.env.AZURE_TOKEN });
 * const settings = await client.getServiceDiagnosticSettings(resourceUri);
 */
export class ServiceDiagnosticSettingsClient {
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

  /** `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service` - get active service diagnostic settings. */
  async getServiceDiagnosticSettings(
    resourceUri: string,
    options: RequestOptions = {}
  ): Promise<ServiceDiagnosticSettingsResource> {
    const path = fillPath(SERVICE_SETTINGS_PATH, { resourceUri });
    return this.send<ServiceDiagnosticSettingsResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service` - update existing settings. */
  async updateServiceDiagnosticSettings(
    resourceUri: string,
    body: ServiceDiagnosticSettingsResourcePatch,
    options: RequestOptions = {}
  ): Promise<ServiceDiagnosticSettingsResource> {
    const path = fillPath(SERVICE_SETTINGS_PATH, { resourceUri });
    return this.send<ServiceDiagnosticSettingsResource>("PATCH", path, {
      body,
      signal: options.signal,
    });
  }

  /** `PUT /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service` - create or update settings. */
  async createOrUpdateServiceDiagnosticSettings(
    resourceUri: string,
    body: ServiceDiagnosticSettingsResource,
    options: RequestOptions = {}
  ): Promise<ServiceDiagnosticSettingsResource> {
    const path = fillPath(SERVICE_SETTINGS_PATH, { resourceUri });
    return this.send<ServiceDiagnosticSettingsResource>("PUT", path, {
      body,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ServiceDiagnosticSettingsClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceDiagnosticSettingsClient {
  return new ServiceDiagnosticSettingsClient(options);
}
