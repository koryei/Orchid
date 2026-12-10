/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant entity
 * operations (API version `2020-06-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-25.json`.
 */
import type {
  AccessInformationCollection,
  AccessInformationContract,
  AccessInformationCreateParameters,
  AccessInformationSecretsContract,
  AccessInformationUpdateParameters,
  DeployConfigurationParameters,
  EntityTagResult,
  OperationResultContract,
  SaveConfigurationParameter,
  TenantConfigurationSyncStateContract,
} from "./types";

/** The Azure Resource Manager API version served by this SDK. */
export const API_VERSION = "2020-06-01-preview";

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementTenantClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  /** When true the request resolves to the response `ETag` header instead of the body. */
  etagOnly?: boolean;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management tenant entity operations. */
export class ApiManagementTenantClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { "api-version": API_VERSION, ...opts.query };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      if (response.ok) {
        if (opts.etagOnly) {
          const etag = response.headers.get("ETag");
          return (etag === null ? {} : { etag }) as T;
        }
        return parseBody(text) as T;
      }
      const error = new ApiManagementError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parseBody(text)
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- tenant access -------------------------------------------------------

  /** `GET .../tenant` - Lists the tenant access information (git and management). */
  listTenantAccess(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    filter?: string
  ): Promise<AccessInformationCollection> {
    return this.request<AccessInformationCollection>("GET", `${SERVICE_PATH}/tenant`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName },
      query: { $filter: filter },
    });
  }

  /** `HEAD .../tenant/{accessName}` - Reads the entity tag of an access entity. */
  getTenantAccessEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string
  ): Promise<EntityTagResult> {
    return this.request<EntityTagResult>("HEAD", `${SERVICE_PATH}/tenant/{accessName}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
      etagOnly: true,
    });
  }

  /** `GET .../tenant/{accessName}` - Gets tenant access details without secrets. */
  getTenantAccess(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("GET", `${SERVICE_PATH}/tenant/{accessName}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
    });
  }

  /** `PUT .../tenant/{accessName}` - Creates or replaces tenant access information. */
  createTenantAccess(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string,
    ifMatch: string,
    body: AccessInformationCreateParameters
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("PUT", `${SERVICE_PATH}/tenant/{accessName}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `PATCH .../tenant/{accessName}` - Updates tenant access information. */
  updateTenantAccess(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string,
    ifMatch: string,
    body: AccessInformationUpdateParameters
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("PATCH", `${SERVICE_PATH}/tenant/{accessName}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `POST .../tenant/{accessName}/regeneratePrimaryKey` - Regenerates the primary access key. */
  regeneratePrimaryKey(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string
  ): Promise<void> {
    return this.request<void>("POST", `${SERVICE_PATH}/tenant/{accessName}/regeneratePrimaryKey`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
    });
  }

  /** `POST .../tenant/{accessName}/regenerateSecondaryKey` - Regenerates the secondary access key. */
  regenerateSecondaryKey(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string
  ): Promise<void> {
    return this.request<void>("POST", `${SERVICE_PATH}/tenant/{accessName}/regenerateSecondaryKey`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
    });
  }

  /** `POST .../tenant/{accessName}/listSecrets` - Gets tenant access details including secrets. */
  listTenantAccessSecrets(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string
  ): Promise<AccessInformationSecretsContract> {
    return this.request<AccessInformationSecretsContract>("POST", `${SERVICE_PATH}/tenant/{accessName}/listSecrets`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
    });
  }

  /** `POST .../tenant/{accessName}/git/regeneratePrimaryKey` - Regenerates the git primary key. */
  regenerateGitPrimaryKey(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string
  ): Promise<void> {
    return this.request<void>("POST", `${SERVICE_PATH}/tenant/{accessName}/git/regeneratePrimaryKey`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
    });
  }

  /** `POST .../tenant/{accessName}/git/regenerateSecondaryKey` - Regenerates the git secondary key. */
  regenerateGitSecondaryKey(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    accessName: string
  ): Promise<void> {
    return this.request<void>("POST", `${SERVICE_PATH}/tenant/{accessName}/git/regenerateSecondaryKey`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, accessName },
    });
  }

  // ---- tenant configuration ------------------------------------------------

  /** `POST .../tenant/{configurationName}/deploy` - Applies git branch changes to the configuration database. */
  deployTenantConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    configurationName: string,
    body: DeployConfigurationParameters
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>("POST", `${SERVICE_PATH}/tenant/{configurationName}/deploy`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, configurationName },
      body,
    });
  }

  /** `POST .../tenant/{configurationName}/save` - Commits the current configuration snapshot to a branch. */
  saveTenantConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    configurationName: string,
    body: SaveConfigurationParameter
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>("POST", `${SERVICE_PATH}/tenant/{configurationName}/save`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, configurationName },
      body,
    });
  }

  /** `POST .../tenant/{configurationName}/validate` - Validates the changes in a git branch. */
  validateTenantConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    configurationName: string,
    body: DeployConfigurationParameters
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>("POST", `${SERVICE_PATH}/tenant/{configurationName}/validate`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, configurationName },
      body,
    });
  }

  /** `GET .../tenant/{configurationName}/syncState` - Gets the latest git synchronization state. */
  getTenantConfigurationSyncState(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    configurationName: string
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>(
      "GET",
      `${SERVICE_PATH}/tenant/{configurationName}/syncState`,
      { pathParams: { subscriptionId, resourceGroupName, serviceName, configurationName } }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: `${SERVICE_PATH}/tenant`, operationId: "TenantAccess_ListByService" },
  { method: "HEAD", path: `${SERVICE_PATH}/tenant/{accessName}`, operationId: "TenantAccess_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PATH}/tenant/{accessName}`, operationId: "TenantAccess_Get" },
  { method: "PUT", path: `${SERVICE_PATH}/tenant/{accessName}`, operationId: "TenantAccess_Create" },
  { method: "PATCH", path: `${SERVICE_PATH}/tenant/{accessName}`, operationId: "TenantAccess_Update" },
  {
    method: "POST",
    path: `${SERVICE_PATH}/tenant/{accessName}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH}/tenant/{accessName}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${SERVICE_PATH}/tenant/{accessName}/listSecrets`, operationId: "TenantAccess_ListSecrets" },
  {
    method: "POST",
    path: `${SERVICE_PATH}/tenant/{accessName}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH}/tenant/{accessName}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH}/tenant/{configurationName}/deploy`,
    operationId: "TenantConfiguration_Deploy",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH}/tenant/{configurationName}/save`,
    operationId: "TenantConfiguration_Save",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH}/tenant/{configurationName}/validate`,
    operationId: "TenantConfiguration_Validate",
  },
  {
    method: "GET",
    path: `${SERVICE_PATH}/tenant/{configurationName}/syncState`,
    operationId: "TenantConfiguration_GetSyncState",
  },
];
