/**
 * Zero-dependency TypeScript SDK for the Azure Active Directory (AadIam)
 * management API (`apisguru-apis-azure.com-azureactivedirectory-2017-04-01-swagger`).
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
  { method: "GET", path: "/providers/microsoft.aadiam/diagnosticSettings", operationId: "DiagnosticSettings_List" },
  { method: "DELETE", path: "/providers/microsoft.aadiam/diagnosticSettings/{name}", operationId: "DiagnosticSettings_Delete" },
  { method: "GET", path: "/providers/microsoft.aadiam/diagnosticSettings/{name}", operationId: "DiagnosticSettings_Get" },
  { method: "PUT", path: "/providers/microsoft.aadiam/diagnosticSettings/{name}", operationId: "DiagnosticSettings_CreateOrUpdate" },
  { method: "GET", path: "/providers/microsoft.aadiam/diagnosticSettingsCategories", operationId: "DiagnosticSettingsCategory_List" },
  { method: "GET", path: "/providers/microsoft.aadiam/operations", operationId: "Operations_List" },
];

/** Default API version of the AadIam resource provider. */
export const DEFAULT_API_VERSION = "2017-04-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A single log setting of a diagnostic setting. */
export interface LogSettings {
  category?: "AuditLogs" | "SignInLogs" | string;
  enabled: boolean;
  retentionPolicy?: RetentionPolicy;
}

/** Retention policy for a diagnostic log. */
export interface RetentionPolicy {
  days: number;
  enabled: boolean;
}

/** Diagnostic settings payload. */
export interface DiagnosticSettings {
  eventHubAuthorizationRuleId?: string;
  eventHubName?: string;
  logs?: LogSettings[];
  serviceBusRuleId?: string;
  storageAccountId?: string;
  workspaceId?: string;
}

/** Azure resource envelope shared by proxy-only resources. */
export interface ProxyOnlyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A diagnostic setting resource. */
export interface DiagnosticSettingsResource extends ProxyOnlyResource {
  properties?: DiagnosticSettings;
}

/** Collection of diagnostic setting resources. */
export interface DiagnosticSettingsResourceCollection {
  value?: DiagnosticSettingsResource[];
}

/** Category of a diagnostic setting. */
export interface DiagnosticSettingsCategory {
  categoryType?: "Logs" | string;
}

/** A diagnostic setting category resource. */
export interface DiagnosticSettingsCategoryResource extends ProxyOnlyResource {
  properties?: DiagnosticSettingsCategory;
}

/** Collection of diagnostic setting category resources. */
export interface DiagnosticSettingsCategoryResourceCollection {
  value?: DiagnosticSettingsCategoryResource[];
}

/** Localized display information for an operation. */
export interface Display {
  description?: string;
  operation?: string;
  provider?: string;
  publisher?: string;
  resource?: string;
}

/** A single discovered operation. */
export interface OperationsDiscovery {
  display?: Display;
  name?: string;
  origin?: string;
  properties?: Record<string, never>;
}

/** Collection of discovered operations. */
export interface OperationsDiscoveryCollection {
  value?: OperationsDiscovery[];
}

/** Error detail returned by the service. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly details?: ErrorDefinition[];
  readonly message?: string;
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  error?: ErrorDefinition;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token used for the `Authorization` header. */
  accessToken?: string;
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
  apiVersion?: string;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Active Directory management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const settings = await client.diagnosticSettingsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, string | undefined>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, value);
      }
    }
    return url;
  }

  /** `GET /providers/microsoft.aadiam/diagnosticSettings` — list active diagnostic settings. */
  async diagnosticSettingsList(
    options: RequestOptions = {}
  ): Promise<DiagnosticSettingsResourceCollection> {
    return this.request<DiagnosticSettingsResourceCollection>(
      "GET",
      "/providers/microsoft.aadiam/diagnosticSettings",
      options
    );
  }

  /** `GET /providers/microsoft.aadiam/diagnosticSettings/{name}` — get one diagnostic setting. */
  async diagnosticSettingsGet(
    name: string,
    options: RequestOptions = {}
  ): Promise<DiagnosticSettingsResource> {
    return this.request<DiagnosticSettingsResource>(
      "GET",
      `/providers/microsoft.aadiam/diagnosticSettings/${sanitizePathParam(name)}`,
      options
    );
  }

  /** `PUT /providers/microsoft.aadiam/diagnosticSettings/{name}` — create or update a diagnostic setting. */
  async diagnosticSettingsCreateOrUpdate(
    name: string,
    body: DiagnosticSettingsResource,
    options: RequestOptions = {}
  ): Promise<DiagnosticSettingsResource> {
    return this.request<DiagnosticSettingsResource>(
      "PUT",
      `/providers/microsoft.aadiam/diagnosticSettings/${sanitizePathParam(name)}`,
      options,
      body
    );
  }

  /** `DELETE /providers/microsoft.aadiam/diagnosticSettings/{name}` — delete a diagnostic setting. */
  async diagnosticSettingsDelete(name: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `/providers/microsoft.aadiam/diagnosticSettings/${sanitizePathParam(name)}`,
      options
    );
  }

  /** `GET /providers/microsoft.aadiam/diagnosticSettingsCategories` — list diagnostic setting categories. */
  async diagnosticSettingsCategoryList(
    options: RequestOptions = {}
  ): Promise<DiagnosticSettingsCategoryResourceCollection> {
    return this.request<DiagnosticSettingsCategoryResourceCollection>(
      "GET",
      "/providers/microsoft.aadiam/diagnosticSettingsCategories",
      options
    );
  }

  /** `GET /providers/microsoft.aadiam/operations` — list available operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationsDiscoveryCollection> {
    return this.request<OperationsDiscoveryCollection>(
      "GET",
      "/providers/microsoft.aadiam/operations",
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
