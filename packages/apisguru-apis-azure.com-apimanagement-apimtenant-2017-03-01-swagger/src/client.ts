/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant API
 * (`apisguru-apis-azure.com-apimanagement-apimtenant-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { AccessPathParams, ConfigurationPathParams } from "./service-path-params";

export type { AccessPathParams, ConfigurationPathParams };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/tenant/{accessName}", operationId: "TenantAccess_Get" },
  { method: "PATCH", path: "/tenant/{accessName}", operationId: "TenantAccess_Update" },
  { method: "GET", path: "/tenant/{accessName}/git", operationId: "TenantAccessGit_Get" },
  {
    method: "POST",
    path: "/tenant/{accessName}/git/regeneratePrimaryKey",
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: "/tenant/{accessName}/git/regenerateSecondaryKey",
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  {
    method: "POST",
    path: "/tenant/{accessName}/regeneratePrimaryKey",
    operationId: "TenantAccess_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: "/tenant/{accessName}/regenerateSecondaryKey",
    operationId: "TenantAccess_RegenerateSecondaryKey",
  },
  {
    method: "POST",
    path: "/tenant/{configurationName}/deploy",
    operationId: "TenantConfiguration_Deploy",
  },
  {
    method: "POST",
    path: "/tenant/{configurationName}/save",
    operationId: "TenantConfiguration_Save",
  },
  {
    method: "GET",
    path: "/tenant/{configurationName}/syncState",
    operationId: "TenantConfiguration_GetSyncState",
  },
  {
    method: "POST",
    path: "/tenant/{configurationName}/validate",
    operationId: "TenantConfiguration_Validate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tenant access information contract of the API Management service. */
export interface AccessInformationContract {
  readonly enabled?: boolean;
  readonly id?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Tenant access information update parameters of the API Management service. */
export interface AccessInformationUpdateParameters {
  readonly enabled?: boolean;
}

/** Parameters supplied to the Deploy Configuration operation. */
export interface DeployConfigurationParameters {
  readonly branch: string;
  readonly force?: boolean;
}

/** Parameters supplied to the Save Tenant Configuration operation. */
export interface SaveConfigurationParameter {
  readonly branch: string;
  readonly force?: boolean;
}

/** Log of the entity being created, updated or deleted. */
export interface OperationResultLogItemContract {
  readonly action?: string;
  readonly objectKey?: string;
  readonly objectType?: string;
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Status of an async operation. */
export type AsyncOperationStatus = "Started" | "InProgress" | "Succeeded" | "Failed";

/** Operation result contract. */
export interface OperationResultContract {
  readonly actionLog?: readonly OperationResultLogItemContract[];
  readonly error?: ErrorResponse;
  readonly id?: string;
  readonly resultInfo?: string;
  readonly started?: string;
  readonly status?: AsyncOperationStatus;
  readonly updated?: string;
}

/** Tenant configuration synchronization state contract. */
export interface TenantConfigurationSyncStateContract {
  readonly branch?: string;
  readonly commitId?: string;
  readonly configurationChangeDate?: string;
  readonly isExport?: boolean;
  readonly isGitEnabled?: boolean;
  readonly isSynced?: boolean;
  readonly syncDate?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Value sent as the `Authorization` header (API key header of the service). */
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

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2017-03-01";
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

/**
 * Typed client for the Azure API Management tenant API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: key });
 * const access = await client.tenantAccessGet({ accessName: "access" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /tenant/{accessName}` — get tenant access information details. */
  async tenantAccessGet(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "GET",
      "/tenant/{accessName}",
      { accessName: params.accessName },
      {},
      undefined,
      options
    );
  }

  /** `PATCH /tenant/{accessName}` — update tenant access information details. */
  async tenantAccessUpdate(
    params: AccessPathParams & {
      ifMatch: string;
      body: AccessInformationUpdateParameters;
    },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      "/tenant/{accessName}",
      { accessName: params.accessName },
      {},
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `GET /tenant/{accessName}/git` — get the Git access configuration. */
  async tenantAccessGitGet(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "GET",
      "/tenant/{accessName}/git",
      { accessName: params.accessName },
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{accessName}/git/regeneratePrimaryKey` — regenerate the Git primary key. */
  async tenantAccessGitRegeneratePrimaryKey(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/tenant/{accessName}/git/regeneratePrimaryKey",
      { accessName: params.accessName },
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{accessName}/git/regenerateSecondaryKey` — regenerate the Git secondary key. */
  async tenantAccessGitRegenerateSecondaryKey(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/tenant/{accessName}/git/regenerateSecondaryKey",
      { accessName: params.accessName },
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{accessName}/regeneratePrimaryKey` — regenerate the primary access key. */
  async tenantAccessRegeneratePrimaryKey(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/tenant/{accessName}/regeneratePrimaryKey",
      { accessName: params.accessName },
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{accessName}/regenerateSecondaryKey` — regenerate the secondary access key. */
  async tenantAccessRegenerateSecondaryKey(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/tenant/{accessName}/regenerateSecondaryKey",
      { accessName: params.accessName },
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{configurationName}/deploy` — deploy Git branch changes to the configuration database. */
  async tenantConfigurationDeploy(
    params: ConfigurationPathParams & { body: DeployConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      "/tenant/{configurationName}/deploy",
      { configurationName: params.configurationName },
      {},
      params.body,
      options
    );
  }

  /** `POST /tenant/{configurationName}/save` — commit the current configuration snapshot. */
  async tenantConfigurationSave(
    params: ConfigurationPathParams & { body: SaveConfigurationParameter },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      "/tenant/{configurationName}/save",
      { configurationName: params.configurationName },
      {},
      params.body,
      options
    );
  }

  /** `GET /tenant/{configurationName}/syncState` — get the latest synchronization status. */
  async tenantConfigurationGetSyncState(
    params: ConfigurationPathParams,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>(
      "GET",
      "/tenant/{configurationName}/syncState",
      { configurationName: params.configurationName },
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{configurationName}/validate` — validate the changes of a Git branch. */
  async tenantConfigurationValidate(
    params: ConfigurationPathParams & { body: DeployConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      "/tenant/{configurationName}/validate",
      { configurationName: params.configurationName },
      {},
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }

        const response = await this.fetchFn(url, init);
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
