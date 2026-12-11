/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (Microsoft.ApiManagement, api-version 2023-05-01-preview).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

/** Tenant access information (without secrets). */
export interface AccessInformationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly enabled?: boolean;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly tenantAccess?: { readonly enabled?: boolean };
  };
}

/** Tenant access information including secrets. */
export interface AccessInformationSecretsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly enabled?: boolean;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly tenantAccess?: { readonly enabled?: boolean };
  };
}

export interface AccessInformationCreateParameters {
  readonly properties?: {
    readonly enabled?: boolean;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly tenantAccess?: { readonly enabled?: boolean };
  };
}

export interface AccessInformationUpdateParameters {
  readonly properties?: {
    readonly enabled?: boolean;
    readonly tenantAccess?: { readonly enabled?: boolean };
  };
}

export interface AccessInformationCollection {
  readonly value?: readonly AccessInformationContract[];
  readonly nextLink?: string;
}

export interface DeployConfigurationParameters {
  readonly properties?: {
    readonly branch?: string;
    readonly force?: boolean;
  };
}

export interface SaveConfigurationParameter {
  readonly properties?: {
    readonly branch?: string;
    readonly force?: boolean;
  };
}

export interface OperationResultContract {
  readonly id?: string;
  readonly type?: string;
  readonly properties?: {
    readonly status?: string;
    readonly started?: string;
    readonly updated?: string;
    readonly resultInfo?: { readonly message?: string; readonly code?: string; readonly details?: string };
    readonly error?: { readonly code?: string; readonly message?: string; readonly details?: string };
    readonly actionLog?: readonly Json[];
  };
}

export interface TenantConfigurationSyncStateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly branch?: string;
    readonly commitId?: string;
    readonly isExport?: boolean;
    readonly isSynced?: boolean;
    readonly isGitEnabled?: boolean;
    readonly syncDate?: string;
    readonly configurationChangeDate?: string;
    readonly latestCommit?: { readonly commitId?: string; readonly changeDate?: string };
  };
}

export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: readonly Json[];
  };
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Replace `{param}` placeholders in a path template with encoded values. */
export function fillPath(template: string, params?: { readonly [key: string]: string }): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(key, value);
  });
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = fillPath(pathTemplate, pathParams);
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${resolved}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PREFIX}/tenant`, operationId: "TenantAccess_ListByService" },
  { method: "HEAD", path: `${SERVICE_PREFIX}/tenant/{accessName}`, operationId: "TenantAccess_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PREFIX}/tenant/{accessName}`, operationId: "TenantAccess_Get" },
  { method: "PUT", path: `${SERVICE_PREFIX}/tenant/{accessName}`, operationId: "TenantAccess_Create" },
  { method: "PATCH", path: `${SERVICE_PREFIX}/tenant/{accessName}`, operationId: "TenantAccess_Update" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{accessName}/regeneratePrimaryKey`, operationId: "TenantAccess_RegeneratePrimaryKey" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{accessName}/regenerateSecondaryKey`, operationId: "TenantAccess_RegenerateSecondaryKey" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{accessName}/listSecrets`, operationId: "TenantAccess_ListSecrets" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{accessName}/git/regeneratePrimaryKey`, operationId: "TenantAccessGit_RegeneratePrimaryKey" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{accessName}/git/regenerateSecondaryKey`, operationId: "TenantAccessGit_RegenerateSecondaryKey" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{configurationName}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{configurationName}/save`, operationId: "TenantConfiguration_Save" },
  { method: "POST", path: `${SERVICE_PREFIX}/tenant/{configurationName}/validate`, operationId: "TenantConfiguration_Validate" },
  { method: "GET", path: `${SERVICE_PREFIX}/tenant/{configurationName}/syncState`, operationId: "TenantConfiguration_GetSyncState" },
];

/** Per-call Azure resource coordinates. */
export interface ServiceScope {
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = config.subscriptionId ?? "";
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) headers[key] = assertSafeHeader(key, value);
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private scopeParams(scope: ServiceScope): { [key: string]: string } {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, {
      ...options?.query,
      "api-version": this.apiVersion,
    });
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) headers.set(key, assertSafeHeader(key, value));
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          if (method === "HEAD") return { etag: response.headers.get("etag") };
          return parseBody(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`API Management request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    return (await this.send(method, pathTemplate, pathParams, options)) as T;
  }

  private tenantParams(scope: ServiceScope, accessName: string): { [key: string]: string } {
    return { ...this.scopeParams(scope), accessName };
  }

  private configurationParams(scope: ServiceScope, configurationName: string): { [key: string]: string } {
    return { ...this.scopeParams(scope), configurationName };
  }

  listTenantAccess(scope: ServiceScope, filter?: string): Promise<AccessInformationCollection> {
    return this.request<AccessInformationCollection>("GET", `${SERVICE_PREFIX}/tenant`, this.scopeParams(scope), {
      query: { $filter: filter },
    });
  }

  getTenantAccessEntityTag(
    scope: ServiceScope,
    accessName: string,
    ifMatch?: string
  ): Promise<{ etag: string | null }> {
    return this.request<{ etag: string | null }>(
      "HEAD",
      `${SERVICE_PREFIX}/tenant/{accessName}`,
      this.tenantParams(scope, accessName),
      { headers: ifMatch ? { "If-Match": ifMatch } : undefined }
    );
  }

  getTenantAccess(scope: ServiceScope, accessName: string): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "GET",
      `${SERVICE_PREFIX}/tenant/{accessName}`,
      this.tenantParams(scope, accessName)
    );
  }

  createTenantAccess(
    scope: ServiceScope,
    accessName: string,
    parameters: AccessInformationCreateParameters,
    ifMatch: string
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "PUT",
      `${SERVICE_PREFIX}/tenant/{accessName}`,
      this.tenantParams(scope, accessName),
      { headers: { "If-Match": ifMatch }, body: parameters }
    );
  }

  updateTenantAccess(
    scope: ServiceScope,
    accessName: string,
    parameters: AccessInformationUpdateParameters
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "PATCH",
      `${SERVICE_PREFIX}/tenant/{accessName}`,
      this.tenantParams(scope, accessName),
      { body: parameters }
    );
  }

  regeneratePrimaryKey(scope: ServiceScope, accessName: string): Promise<void> {
    return this.request<void>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{accessName}/regeneratePrimaryKey`,
      this.tenantParams(scope, accessName)
    );
  }

  regenerateSecondaryKey(scope: ServiceScope, accessName: string): Promise<void> {
    return this.request<void>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{accessName}/regenerateSecondaryKey`,
      this.tenantParams(scope, accessName)
    );
  }

  listTenantAccessSecrets(scope: ServiceScope, accessName: string): Promise<AccessInformationSecretsContract> {
    return this.request<AccessInformationSecretsContract>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{accessName}/listSecrets`,
      this.tenantParams(scope, accessName)
    );
  }

  regenerateGitPrimaryKey(scope: ServiceScope, accessName: string): Promise<void> {
    return this.request<void>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{accessName}/git/regeneratePrimaryKey`,
      this.tenantParams(scope, accessName)
    );
  }

  regenerateGitSecondaryKey(scope: ServiceScope, accessName: string): Promise<void> {
    return this.request<void>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{accessName}/git/regenerateSecondaryKey`,
      this.tenantParams(scope, accessName)
    );
  }

  deployConfiguration(
    scope: ServiceScope,
    configurationName: string,
    parameters: DeployConfigurationParameters
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{configurationName}/deploy`,
      this.configurationParams(scope, configurationName),
      { body: parameters }
    );
  }

  saveConfiguration(
    scope: ServiceScope,
    configurationName: string,
    parameters: SaveConfigurationParameter
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{configurationName}/save`,
      this.configurationParams(scope, configurationName),
      { body: parameters }
    );
  }

  validateConfiguration(
    scope: ServiceScope,
    configurationName: string,
    parameters: DeployConfigurationParameters
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${SERVICE_PREFIX}/tenant/{configurationName}/validate`,
      this.configurationParams(scope, configurationName),
      { body: parameters }
    );
  }

  getConfigurationSyncState(
    scope: ServiceScope,
    configurationName: string
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>(
      "GET",
      `${SERVICE_PREFIX}/tenant/{configurationName}/syncState`,
      this.configurationParams(scope, configurationName)
    );
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
