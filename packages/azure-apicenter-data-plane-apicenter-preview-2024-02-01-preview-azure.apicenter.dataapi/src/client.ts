/**
 * Zero-dependency TypeScript SDK for the Azure API Center Data API
 * (`2024-02-01-preview`).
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
  { method: "GET", path: "/apis", operationId: "Apis_ListAll" },
  { method: "GET", path: "/environments", operationId: "Environments_ListAll" },
  { method: "GET", path: "/workspaces/{workspaceName}/apis", operationId: "Apis_List" },
  { method: "GET", path: "/workspaces/{workspaceName}/apis/{apiName}", operationId: "Apis_Get" },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/apis/{apiName}/deployments",
    operationId: "ApiDeployments_ListDeployments",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
    operationId: "ApiDeployments_GetDeployment",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/apis/{apiName}/versions",
    operationId: "ApiVersions_ListVersions",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
    operationId: "ApiVersions_GetVersion",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions",
    operationId: "ApiDefinitions_ListDefinitions",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
    operationId: "ApiDefinitions_GetDefinition",
  },
  {
    method: "POST",
    path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}:exportSpecification",
    operationId: "ApiDefinitions_ExportSpecification",
  },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/operations/{operationId}",
    operationId: "ApiDefinitions_GetExportSpecificationOperationStatus",
  },
  { method: "GET", path: "/workspaces/{workspaceName}/environments", operationId: "Environments_List" },
  {
    method: "GET",
    path: "/workspaces/{workspaceName}/environments/{environmentName}",
    operationId: "Environments_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** API kind discriminator. */
export type ApiKind = "rest" | "graphql" | "grpc" | "soap" | "webhook" | "websocket";

/** API lifecycle stage. */
export type LifecycleStage =
  | "design"
  | "development"
  | "testing"
  | "preview"
  | "production"
  | "deprecated"
  | "retired";

/** Environment kind discriminator. */
export type EnvironmentKind = "development" | "testing" | "staging" | "production";

/** Operation state of a long-running operation. */
export type OperationState = "NotStarted" | "Running" | "Succeeded" | "Failed" | "Canceled";

/** Export result format. */
export type ApiSpecExportResultFormat = "link";

/** Contact information for an API. */
export interface Contact {
  readonly name: string;
  readonly url?: string;
  readonly email?: string;
}

/** External documentation for an API. */
export interface ExternalDocumentation {
  readonly title: string;
  readonly description: string;
  readonly url: string;
}

/** License information for an API. */
export interface License {
  readonly name: string;
  readonly url?: string;
  readonly identifier?: string;
}

/** Terms of service for an API. */
export interface TermsOfService {
  readonly url: string;
}

/** API resource model. */
export interface Api {
  readonly name: string;
  readonly title: string;
  readonly kind: ApiKind | string;
  readonly summary?: string;
  readonly description?: string;
  readonly lifecycleStage?: LifecycleStage | string;
  readonly termsOfService?: TermsOfService;
  readonly license?: License;
  readonly externalDocumentation?: readonly ExternalDocumentation[];
  readonly contacts?: readonly Contact[];
  readonly customProperties?: Record<string, unknown>;
  readonly lastUpdated?: string;
}

/** API version resource model. */
export interface ApiVersion {
  readonly name: string;
  readonly title: string;
  readonly lifecycleStage: LifecycleStage | string;
}

/** API specification descriptor. */
export interface ApiSpecification {
  readonly name: string;
  readonly version: string;
}

/** API definition resource model. */
export interface ApiDefinition {
  readonly name: string;
  readonly title: string;
  readonly description?: string;
  readonly specification?: ApiSpecification;
}

/** API deployment server. */
export interface ApiDeploymentServer {
  readonly runtimeUris: readonly string[];
}

/** API deployment resource model. */
export interface ApiDeployment {
  readonly name: string;
  readonly title: string;
  readonly environment: string;
  readonly server: ApiDeploymentServer;
  readonly description?: string;
  readonly customProperties?: Record<string, unknown>;
  readonly recommended?: boolean;
}

/** Environment server. */
export interface EnvironmentServer {
  readonly type: string;
  readonly managementPortalUris: readonly string[];
}

/** Environment onboarding model. */
export interface EnvironmentOnboardingModel {
  readonly instructions: string;
  readonly developerPortalUris: readonly string[];
}

/** Environment resource model. */
export interface Environment {
  readonly name: string;
  readonly title: string;
  readonly kind: EnvironmentKind | string;
  readonly description?: string;
  readonly server?: EnvironmentServer;
  readonly onboarding?: EnvironmentOnboardingModel;
  readonly customProperties?: Record<string, unknown>;
}

/** Export specification result model. */
export interface ApiSpecExportResult {
  readonly value: string;
  readonly format: ApiSpecExportResultFormat | string;
}

/** Error object returned by the service. */
export interface ServiceError {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
  readonly details?: readonly ServiceError[];
  readonly innererror?: { readonly code?: string; readonly innererror?: unknown };
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  readonly error: ServiceError;
}

/** Status details for a long-running operation. */
export interface OperationStatus {
  readonly id: string;
  readonly status: OperationState | string;
  readonly error?: ServiceError;
  readonly result?: ApiSpecExportResult;
}

/** Paged collection of API items. */
export interface PagedApi {
  readonly value: readonly Api[];
  readonly nextLink?: string;
}

/** Paged collection of API items across workspaces. */
export interface PagedApiAll {
  readonly value: readonly Api[];
  readonly nextLink?: string;
}

/** Paged collection of API version items. */
export interface PagedApiVersion {
  readonly value: readonly ApiVersion[];
  readonly nextLink?: string;
}

/** Paged collection of API definition items. */
export interface PagedApiDefinition {
  readonly value: readonly ApiDefinition[];
  readonly nextLink?: string;
}

/** Paged collection of API deployment items. */
export interface PagedApiDeployment {
  readonly value: readonly ApiDeployment[];
  readonly nextLink?: string;
}

/** Paged collection of environment items. */
export interface PagedEnvironment {
  readonly value: readonly Environment[];
  readonly nextLink?: string;
}

/** Paged collection of environment items across workspaces. */
export interface PagedEnvironmentAll {
  readonly value: readonly Environment[];
  readonly nextLink?: string;
}

/** Pagination parameters shared by every list operation. */
export interface PageParams {
  /** The number of result items to return. */
  top?: number;
  /** The number of result items to skip. */
  skip?: number;
  /** The maximum number of result items per page. */
  maxPageSize?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the API Center data-plane host. */
  baseUrl?: string;
  /** `api-version` query value; defaults to `2024-02-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Bearer token, or a provider resolved before each attempt. */
  accessToken?: string | (() => string | Promise<string>);
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Override the client `api-version` for this call. */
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

const DEFAULT_BASE_URL = "https://apicenter.data.azure-apicenter.ms";
const DEFAULT_API_VERSION = "2024-02-01-preview";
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
 * Typed client for the Azure API Center Data API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: "…" });
 * const apis = await client.listApisAcrossWorkspaces({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly accessToken: string | (() => string | Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.accessToken = options.accessToken;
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

  /** `GET /apis` — list a collection of APIs across workspaces. */
  async listApisAcrossWorkspaces(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<PagedApiAll> {
    return this.request<PagedApiAll>("GET", "/apis", this.pageQuery(params), options);
  }

  /** `GET /environments` — list a collection of environments across workspaces. */
  async listEnvironmentsAcrossWorkspaces(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<PagedEnvironmentAll> {
    return this.request<PagedEnvironmentAll>("GET", "/environments", this.pageQuery(params), options);
  }

  /** `GET /workspaces/{workspaceName}/apis` — list a collection of APIs. */
  async listApis(
    workspaceName: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<PagedApi> {
    const path = this.expand("/workspaces/{workspaceName}/apis", { workspaceName });
    return this.request<PagedApi>("GET", path, this.pageQuery(params), options);
  }

  /** `GET /workspaces/{workspaceName}/apis/{apiName}` — get an API. */
  async getApi(workspaceName: string, apiName: string, options: RequestOptions = {}): Promise<Api> {
    const path = this.expand("/workspaces/{workspaceName}/apis/{apiName}", { workspaceName, apiName });
    return this.request<Api>("GET", path, {}, options);
  }

  /** `GET /workspaces/{workspaceName}/apis/{apiName}/deployments` — list API deployments. */
  async listApiDeployments(
    workspaceName: string,
    apiName: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<PagedApiDeployment> {
    const path = this.expand("/workspaces/{workspaceName}/apis/{apiName}/deployments", {
      workspaceName,
      apiName,
    });
    return this.request<PagedApiDeployment>("GET", path, this.pageQuery(params), options);
  }

  /** `GET /workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}` — get a deployment. */
  async getApiDeployment(
    workspaceName: string,
    apiName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<ApiDeployment> {
    const path = this.expand(
      "/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
      { workspaceName, apiName, deploymentName }
    );
    return this.request<ApiDeployment>("GET", path, {}, options);
  }

  /** `GET /workspaces/{workspaceName}/apis/{apiName}/versions` — list API versions. */
  async listApiVersions(
    workspaceName: string,
    apiName: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<PagedApiVersion> {
    const path = this.expand("/workspaces/{workspaceName}/apis/{apiName}/versions", {
      workspaceName,
      apiName,
    });
    return this.request<PagedApiVersion>("GET", path, this.pageQuery(params), options);
  }

  /** `GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}` — get a version. */
  async getApiVersion(
    workspaceName: string,
    apiName: string,
    versionName: string,
    options: RequestOptions = {}
  ): Promise<ApiVersion> {
    const path = this.expand("/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}", {
      workspaceName,
      apiName,
      versionName,
    });
    return this.request<ApiVersion>("GET", path, {}, options);
  }

  /** `GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions` — list definitions. */
  async listApiDefinitions(
    workspaceName: string,
    apiName: string,
    versionName: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<PagedApiDefinition> {
    const path = this.expand(
      "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions",
      { workspaceName, apiName, versionName }
    );
    return this.request<PagedApiDefinition>("GET", path, this.pageQuery(params), options);
  }

  /** `GET …/definitions/{definitionName}` — get an API definition. */
  async getApiDefinition(
    workspaceName: string,
    apiName: string,
    versionName: string,
    definitionName: string,
    options: RequestOptions = {}
  ): Promise<ApiDefinition> {
    const path = this.expand(
      "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
      { workspaceName, apiName, versionName, definitionName }
    );
    return this.request<ApiDefinition>("GET", path, {}, options);
  }

  /**
   * `POST …/definitions/{definitionName}:exportSpecification` — start an
   * asynchronous specification export. The returned `id` is the operation id
   * accepted by {@link OrchidClient.getExportSpecificationOperation}.
   */
  async exportApiSpecification(
    workspaceName: string,
    apiName: string,
    versionName: string,
    definitionName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = this.expand(
      "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}:exportSpecification",
      { workspaceName, apiName, versionName, definitionName }
    );
    return this.request<OperationStatus>("POST", path, {}, options);
  }

  /** `GET …/definitions/{definitionName}/operations/{operationId}` — poll an export operation. */
  async getExportSpecificationOperation(
    workspaceName: string,
    apiName: string,
    versionName: string,
    definitionName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = this.expand(
      "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/operations/{operationId}",
      { workspaceName, apiName, versionName, definitionName, operationId }
    );
    return this.request<OperationStatus>("GET", path, {}, options);
  }

  /** `GET /workspaces/{workspaceName}/environments` — list environments. */
  async listEnvironments(
    workspaceName: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<PagedEnvironment> {
    const path = this.expand("/workspaces/{workspaceName}/environments", { workspaceName });
    return this.request<PagedEnvironment>("GET", path, this.pageQuery(params), options);
  }

  /** `GET /workspaces/{workspaceName}/environments/{environmentName}` — get an environment. */
  async getEnvironment(
    workspaceName: string,
    environmentName: string,
    options: RequestOptions = {}
  ): Promise<Environment> {
    const path = this.expand("/workspaces/{workspaceName}/environments/{environmentName}", {
      workspaceName,
      environmentName,
    });
    return this.request<Environment>("GET", path, {}, options);
  }

  private expand(template: string, values: Record<string, string>): string {
    let out = template;
    for (const [key, value] of Object.entries(values)) {
      if (value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      out = out.replace(`{${key}}`, encodeURIComponent(value));
    }
    return out;
  }

  private pageQuery(params: PageParams): Record<string, QueryValue> {
    return { top: params.top, skip: params.skip, maxpagesize: params.maxPageSize };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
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
