/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant entity
 * REST API (`Microsoft.ApiManagement` `2021-01-01-preview`).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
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

export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly details?: Json[];
  readonly innerError?: Json;
}

export interface AccessInformationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly enabled?: boolean;
    readonly principalId?: string;
    readonly tenantId?: string;
  };
}

export interface AccessInformationSecretsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly enabled?: boolean;
    readonly primaryKey?: string;
    readonly principalId?: string;
    readonly secondaryKey?: string;
    readonly tenantId?: string;
  };
}

export interface AccessInformationCreateParameters {
  readonly properties?: {
    readonly enabled?: boolean;
    readonly primaryKey?: string;
    readonly principalId?: string;
    readonly secondaryKey?: string;
    readonly tenantId?: string;
  };
}

export interface AccessInformationUpdateParameters {
  readonly properties?: {
    readonly enabled?: boolean;
  };
}

export interface DeployConfigurationParameters {
  readonly properties?: {
    readonly branch?: string;
    readonly force?: boolean;
  };
}

export interface SaveConfigurationParameter {
  readonly properties?: {
    readonly branch: string;
    readonly force?: boolean;
  };
}

export interface OperationResultContract {
  readonly id?: string;
  readonly type?: string;
  readonly properties?: {
    readonly actionLog?: Json[];
    readonly error?: Json;
    readonly resultInfo?: string;
    readonly started?: string;
    readonly status?: "Started" | "InProgress" | "Succeeded" | "Failed";
    readonly updated?: string;
  };
}

export interface TenantConfigurationSyncStateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly branch?: string;
    readonly commitId?: string;
    readonly configurationChangeDate?: string;
    readonly isExport?: boolean;
    readonly isGitEnabled?: boolean;
    readonly lastOperationId?: string;
    readonly syncDate?: string;
  };
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface TenantScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const TENANT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant";

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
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
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${TENANT_PATH}`, operationId: "TenantAccess_ListByService" },
  { method: "HEAD", path: `${TENANT_PATH}/{accessName}`, operationId: "TenantAccess_GetEntityTag" },
  { method: "GET", path: `${TENANT_PATH}/{accessName}`, operationId: "TenantAccess_Get" },
  { method: "PUT", path: `${TENANT_PATH}/{accessName}`, operationId: "TenantAccess_Create" },
  { method: "PATCH", path: `${TENANT_PATH}/{accessName}`, operationId: "TenantAccess_Update" },
  {
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${TENANT_PATH}/{accessName}/listSecrets`, operationId: "TenantAccess_ListSecrets" },
  {
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  {
    method: "POST",
    path: `${TENANT_PATH}/{configurationName}/deploy`,
    operationId: "TenantConfiguration_Deploy",
  },
  { method: "POST", path: `${TENANT_PATH}/{configurationName}/save`, operationId: "TenantConfiguration_Save" },
  {
    method: "POST",
    path: `${TENANT_PATH}/{configurationName}/validate`,
    operationId: "TenantConfiguration_Validate",
  },
  {
    method: "GET",
    path: `${TENANT_PATH}/{configurationName}/syncState`,
    operationId: "TenantConfiguration_GetSyncState",
  },
];

export class ApiManagementTenantClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly scope: Required<TenantScope>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.scope = {
      subscriptionId: config.subscriptionId ?? "00000000-0000-0000-0000-000000000000",
      resourceGroupName: config.resourceGroupName ?? "resource-group",
      serviceName: config.serviceName ?? "service",
    };

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private scopeParams(scope?: TenantScope): { readonly [key: string]: string } {
    return {
      subscriptionId: scope?.subscriptionId ?? this.scope.subscriptionId,
      resourceGroupName: scope?.resourceGroupName ?? this.scope.resourceGroupName,
      serviceName: scope?.serviceName ?? this.scope.serviceName,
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
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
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
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          const payload = parseBody(text);
          if (options?.headers?.["x-return-etag"] === "true") {
            return { etag: response.headers.get("etag") ?? null, body: payload };
          }
          return payload;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `API Management request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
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
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  listTenantAccess(scope?: TenantScope & { readonly filter?: string }): Promise<AccessInformationContract[]> {
    return this.request<AccessInformationContract[]>("GET", TENANT_PATH, this.scopeParams(scope), {
      query: { $filter: scope?.filter },
    });
  }

  getTenantAccessEntityTag(accessName: string, scope?: TenantScope): Promise<string | null> {
    return this.request<{ etag: string | null; body: unknown }>(
      "HEAD",
      `${TENANT_PATH}/{accessName}`,
      { ...this.scopeParams(scope), accessName },
      { headers: { "x-return-etag": "true" } }
    ).then((result) => result.etag);
  }

  getTenantAccess(accessName: string, scope?: TenantScope): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "GET",
      `${TENANT_PATH}/{accessName}`,
      { ...this.scopeParams(scope), accessName }
    );
  }

  createTenantAccess(
    accessName: string,
    parameters: AccessInformationCreateParameters,
    ifMatch: string,
    scope?: TenantScope
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "PUT",
      `${TENANT_PATH}/{accessName}`,
      { ...this.scopeParams(scope), accessName },
      { body: parameters, headers: { "If-Match": ifMatch } }
    );
  }

  updateTenantAccess(
    accessName: string,
    parameters: AccessInformationUpdateParameters,
    ifMatch: string,
    scope?: TenantScope
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>(
      "PATCH",
      `${TENANT_PATH}/{accessName}`,
      { ...this.scopeParams(scope), accessName },
      { body: parameters, headers: { "If-Match": ifMatch } }
    );
  }

  regeneratePrimaryKey(accessName: string, scope?: TenantScope): Promise<void> {
    return this.request<void>("POST", `${TENANT_PATH}/{accessName}/regeneratePrimaryKey`, {
      ...this.scopeParams(scope),
      accessName,
    });
  }

  regenerateSecondaryKey(accessName: string, scope?: TenantScope): Promise<void> {
    return this.request<void>("POST", `${TENANT_PATH}/{accessName}/regenerateSecondaryKey`, {
      ...this.scopeParams(scope),
      accessName,
    });
  }

  listTenantAccessSecrets(accessName: string, scope?: TenantScope): Promise<AccessInformationSecretsContract> {
    return this.request<AccessInformationSecretsContract>(
      "POST",
      `${TENANT_PATH}/{accessName}/listSecrets`,
      { ...this.scopeParams(scope), accessName }
    );
  }

  regenerateGitPrimaryKey(accessName: string, scope?: TenantScope): Promise<void> {
    return this.request<void>("POST", `${TENANT_PATH}/{accessName}/git/regeneratePrimaryKey`, {
      ...this.scopeParams(scope),
      accessName,
    });
  }

  regenerateGitSecondaryKey(accessName: string, scope?: TenantScope): Promise<void> {
    return this.request<void>("POST", `${TENANT_PATH}/{accessName}/git/regenerateSecondaryKey`, {
      ...this.scopeParams(scope),
      accessName,
    });
  }

  deployTenantConfiguration(
    configurationName: string,
    parameters: DeployConfigurationParameters,
    scope?: TenantScope
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${TENANT_PATH}/{configurationName}/deploy`,
      { ...this.scopeParams(scope), configurationName },
      { body: parameters }
    );
  }

  saveTenantConfiguration(
    configurationName: string,
    parameters: SaveConfigurationParameter,
    scope?: TenantScope
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${TENANT_PATH}/{configurationName}/save`,
      { ...this.scopeParams(scope), configurationName },
      { body: parameters }
    );
  }

  validateTenantConfiguration(
    configurationName: string,
    parameters: DeployConfigurationParameters,
    scope?: TenantScope
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${TENANT_PATH}/{configurationName}/validate`,
      { ...this.scopeParams(scope), configurationName },
      { body: parameters }
    );
  }

  getTenantConfigurationSyncState(
    configurationName: string,
    scope?: TenantScope
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>(
      "GET",
      `${TENANT_PATH}/{configurationName}/syncState`,
      { ...this.scopeParams(scope), configurationName }
    );
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementTenantClient {
  return new ApiManagementTenantClient(config);
}
