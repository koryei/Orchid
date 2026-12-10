/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant access
 * and tenant configuration REST API (`2019-12-01-preview`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  AccessInformationContract,
  AccessInformationUpdateParameters,
  DeployConfigurationParameters,
  OperationResultContract,
  SaveConfigurationParameter,
  TenantConfigurationSyncStateContract,
} from "./types";

/** Default Azure Resource Manager origin. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of every operation in this SDK. */
export const API_VERSION = "2019-12-01-preview";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientConfig {
  /** ARM origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Azure AD bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Path parameters shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters addressing one tenant access entity. */
export interface TenantAccessParams extends ScopeParams {
  /** Tenant access name: `access` or `gitAccess`. */
  accessName: string;
}

/** Path parameters addressing one tenant configuration entity. */
export interface TenantConfigurationParams extends ScopeParams {
  /** Configuration name, e.g. `configuration`. */
  configurationName: string;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const TENANT_ACCESS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}";

const TENANT_CONFIG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}";

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

const EP_ACCESS_HEAD = endpoint("HEAD", TENANT_ACCESS_PATH, "TenantAccess_GetEntityTag");
const EP_ACCESS_GET = endpoint("GET", TENANT_ACCESS_PATH, "TenantAccess_Get");
const EP_ACCESS_PATCH = endpoint("PATCH", TENANT_ACCESS_PATH, "TenantAccess_Update");
const EP_ACCESS_PRIMARY = endpoint("POST", `${TENANT_ACCESS_PATH}/regeneratePrimaryKey`, "TenantAccess_RegeneratePrimaryKey");
const EP_ACCESS_SECONDARY = endpoint(
  "POST",
  `${TENANT_ACCESS_PATH}/regenerateSecondaryKey`,
  "TenantAccess_RegenerateSecondaryKey",
);
const EP_ACCESS_SECRETS = endpoint("POST", `${TENANT_ACCESS_PATH}/listSecrets`, "TenantAccess_ListSecrets");
const EP_GIT_GET = endpoint("GET", `${TENANT_ACCESS_PATH}/git`, "TenantAccessGit_Get");
const EP_GIT_PRIMARY = endpoint(
  "POST",
  `${TENANT_ACCESS_PATH}/git/regeneratePrimaryKey`,
  "TenantAccessGit_RegeneratePrimaryKey",
);
const EP_GIT_SECONDARY = endpoint(
  "POST",
  `${TENANT_ACCESS_PATH}/git/regenerateSecondaryKey`,
  "TenantAccessGit_RegenerateSecondaryKey",
);
const EP_GIT_SECRETS = endpoint("POST", `${TENANT_ACCESS_PATH}/git/listSecrets`, "TenantAccessGit_ListSecrets");
const EP_CONFIG_DEPLOY = endpoint("POST", `${TENANT_CONFIG_PATH}/deploy`, "TenantConfiguration_Deploy");
const EP_CONFIG_SAVE = endpoint("POST", `${TENANT_CONFIG_PATH}/save`, "TenantConfiguration_Save");
const EP_CONFIG_VALIDATE = endpoint("POST", `${TENANT_CONFIG_PATH}/validate`, "TenantConfiguration_Validate");
const EP_CONFIG_SYNC = endpoint("GET", `${TENANT_CONFIG_PATH}/syncState`, "TenantConfiguration_GetSyncState");

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_ACCESS_HEAD,
  EP_ACCESS_GET,
  EP_ACCESS_PATCH,
  EP_ACCESS_PRIMARY,
  EP_ACCESS_SECONDARY,
  EP_ACCESS_SECRETS,
  EP_GIT_GET,
  EP_GIT_PRIMARY,
  EP_GIT_SECONDARY,
  EP_GIT_SECRETS,
  EP_CONFIG_DEPLOY,
  EP_CONFIG_SAVE,
  EP_CONFIG_VALIDATE,
  EP_CONFIG_SYNC,
];

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

/** Header metadata returned alongside a successful response. */
export interface ResponseMeta {
  /** `ETag` of the entity, when the operation returns one. */
  readonly etag?: string;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("?") || raw.includes("#")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { message?: unknown } }).error;
    if (error && typeof error.message === "string" && error.message.length > 0) {
      return error.message;
    }
  }
  return undefined;
}

interface RequestInit_ {
  body?: unknown;
  pathParams: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  extraHeaders?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  raw?: boolean;
}

/** Client for the Azure API Management tenant access / configuration API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  private readonly config: ApiManagementClientConfig;

  constructor(config: ApiManagementClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(endpointSpec: EndpointSpec, pathParams: RequestInit_["pathParams"], query: RequestInit_["query"]): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpointSpec.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    url.searchParams.set("api-version", API_VERSION);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  private async send<T>(endpointSpec: EndpointSpec, init: RequestInit_): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 100;
    const timeoutMs = init.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const url = this.buildUrl(endpointSpec, init.pathParams, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(init.extraHeaders ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpointSpec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        } else {
          const etag = response.headers.get("ETag");
          parsed = etag ? { etag } : undefined;
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  private accessPath(params: TenantAccessParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      accessName: params.accessName,
    };
  }

  private configPath(params: TenantConfigurationParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      configurationName: params.configurationName,
    };
  }

  /** Gets the entity state (ETag) of the tenant access information of a service instance. */
  getTenantAccessEntityTag(params: TenantAccessParams, options?: RequestOptions): Promise<ResponseMeta> {
    return this.send<ResponseMeta>(EP_ACCESS_HEAD, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Get tenant access information details without secrets. */
  getTenantAccess(params: TenantAccessParams, options?: RequestOptions): Promise<AccessInformationContract> {
    return this.send<AccessInformationContract>(EP_ACCESS_GET, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Update tenant access information details. */
  updateTenantAccess(
    params: TenantAccessParams & { ifMatch: string },
    body: AccessInformationUpdateParameters,
    options?: RequestOptions,
  ): Promise<void> {
    return this.send<void>(EP_ACCESS_PATCH, {
      pathParams: this.accessPath(params),
      body,
      extraHeaders: { ...options?.headers, "If-Match": params.ifMatch },
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Regenerate primary access key. */
  regenerateTenantAccessPrimaryKey(params: TenantAccessParams, options?: RequestOptions): Promise<void> {
    return this.send<void>(EP_ACCESS_PRIMARY, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Regenerate secondary access key. */
  regenerateTenantAccessSecondaryKey(params: TenantAccessParams, options?: RequestOptions): Promise<void> {
    return this.send<void>(EP_ACCESS_SECONDARY, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Get tenant access information details, including secrets. */
  listTenantAccessSecrets(params: TenantAccessParams, options?: RequestOptions): Promise<AccessInformationContract> {
    return this.send<AccessInformationContract>(EP_ACCESS_SECRETS, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Gets the Git access configuration for the tenant. Without secrets. */
  getTenantAccessGit(params: TenantAccessParams, options?: RequestOptions): Promise<AccessInformationContract> {
    return this.send<AccessInformationContract>(EP_GIT_GET, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Regenerate primary access key for GIT. */
  regenerateTenantAccessGitPrimaryKey(params: TenantAccessParams, options?: RequestOptions): Promise<void> {
    return this.send<void>(EP_GIT_PRIMARY, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Regenerate secondary access key for GIT. */
  regenerateTenantAccessGitSecondaryKey(params: TenantAccessParams, options?: RequestOptions): Promise<void> {
    return this.send<void>(EP_GIT_SECONDARY, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Gets the Git access configuration for the tenant, including secrets. */
  listTenantAccessGitSecrets(params: TenantAccessParams, options?: RequestOptions): Promise<AccessInformationContract> {
    return this.send<AccessInformationContract>(EP_GIT_SECRETS, {
      pathParams: this.accessPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Apply changes from the specified Git branch to the configuration database. */
  deployTenantConfiguration(
    params: TenantConfigurationParams,
    body: DeployConfigurationParameters,
    options?: RequestOptions,
  ): Promise<OperationResultContract> {
    return this.send<OperationResultContract>(EP_CONFIG_DEPLOY, {
      pathParams: this.configPath(params),
      body,
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Create a commit with the current configuration snapshot to the specified Git branch. */
  saveTenantConfiguration(
    params: TenantConfigurationParams,
    body: SaveConfigurationParameter,
    options?: RequestOptions,
  ): Promise<OperationResultContract> {
    return this.send<OperationResultContract>(EP_CONFIG_SAVE, {
      pathParams: this.configPath(params),
      body,
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Validate the changes in the specified Git branch. */
  validateTenantConfiguration(
    params: TenantConfigurationParams,
    body: DeployConfigurationParameters,
    options?: RequestOptions,
  ): Promise<OperationResultContract> {
    return this.send<OperationResultContract>(EP_CONFIG_VALIDATE, {
      pathParams: this.configPath(params),
      body,
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }

  /** Get the status of the most recent configuration database / Git synchronization. */
  getTenantConfigurationSyncState(
    params: TenantConfigurationParams,
    options?: RequestOptions,
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.send<TenantConfigurationSyncStateContract>(EP_CONFIG_SYNC, {
      pathParams: this.configPath(params),
      extraHeaders: options?.headers,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    });
  }
}

/** Create an {@link ApiManagementClient}. */
export function createClient(config: ApiManagementClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
