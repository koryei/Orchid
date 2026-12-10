/**
 * Zero-dependency TypeScript SDK for the Visual Studio Resource Provider Client
 * (`apisguru-apis-azure.com-visualstudio-csm-2017-11-01-preview-swagger`).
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
  {
    method: "GET",
    path: "/providers/microsoft.visualstudio/operations",
    operationId: "Operations_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability",
    operationId: "Accounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
    operationId: "Project_ListByAccountResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension",
    operationId: "Extensions_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Create",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    operationId: "Accounts_CreateOrUpdate",
  },
];

/** HTTP verbs used by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic Azure Resource Manager resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of an operation supported by the resource provider. */
export interface OperationProperties {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A single operation supported by the resource provider. */
export interface Operation {
  readonly display?: OperationProperties;
  readonly name?: string;
}

/** Container for a list of operations supported by a resource provider. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** The body of a POST request to check name availability. */
export interface CheckNameAvailabilityParameter {
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** The response to a name availability request. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
}

/** The response to an account resource GET request. */
export interface AccountResource extends Resource {
  readonly properties?: Record<string, string>;
}

/** The response to an account resource list GET request. */
export interface AccountResourceListResult {
  readonly value?: readonly AccountResource[];
}

/** Operation type accepted by an account resource PUT request. */
export type AccountResourceRequestOperationType = "unknown" | "create" | "update" | "link";

/** The body of a PUT request to modify a Visual Studio account resource. */
export interface AccountResourceRequest {
  readonly accountName?: string;
  readonly location?: string;
  readonly operationType?: AccountResourceRequestOperationType;
  readonly properties?: Record<string, string>;
  readonly tags?: Record<string, string>;
}

/** Plan data for an extension resource. */
export interface ExtensionResourcePlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
  readonly version?: string;
}

/** The response to an extension resource GET request. */
export interface ExtensionResource extends Resource {
  readonly plan?: ExtensionResourcePlan;
  readonly properties?: Record<string, string>;
}

/** The response to an extension resource list GET request. */
export interface ExtensionResourceListResult {
  readonly value?: readonly ExtensionResource[];
}

/** The body of an extension resource PUT request. */
export interface ExtensionResourceRequest {
  readonly location?: string;
  readonly plan?: ExtensionResourcePlan;
  readonly properties?: Record<string, string>;
  readonly tags?: Record<string, string>;
}

/** Defines the authorization type and its parameters. */
export interface Authorization {
  readonly authorizationType: "authorizationToken" | "personalAccessToken";
  readonly parameters?: Record<string, string>;
}

/** Defines a target resource for a VSTS pipeline. */
export interface TargetResource {
  readonly authorizationReference?: string;
  readonly id: string;
  readonly role: string;
}

/** Defines the target resources for a VSTS pipeline. */
export interface ApplicationTarget {
  readonly resources: readonly TargetResource[];
  readonly targetType: "WindowsAppService";
}

/** Defines a code repository. */
export interface CodeRepository {
  readonly authorizationReference?: string;
  readonly defaultBranch: string;
  readonly id: string;
  readonly properties?: Record<string, string>;
  readonly repositoryType: "gitHub" | "vstsGit";
}

/** Defines the source application for a VSTS pipeline. */
export interface ApplicationSource {
  readonly applicationConfiguration?: Record<string, string>;
  readonly applicationType: "AspDotNet" | "AspDotNetCore" | "NodeJs";
  readonly sourceType: "CodeTemplate" | "CodeRepository";
}

/** Defines a VSTS pipeline template. */
export interface PipelineTemplate {
  readonly applicationSource: ApplicationSource;
  readonly applicationTarget: ApplicationTarget;
  readonly authorizationDetails: Record<string, Authorization>;
}

/** Defines the custom properties of a project resource. */
export interface ProjectResourceProperties {
  readonly bootstrapPipelineTemplate?: PipelineTemplate;
  readonly ownerUpn?: string;
  readonly processTemplateId?: "Scrum" | "Agile" | "Cmmi";
  readonly tfsUniqueIdentifier?: string;
  readonly versionControlOption?: "Git" | "Tfvc";
}

/** A Visual Studio Team Services project resource. */
export interface ProjectResource extends Resource {
  readonly kind?: "project" | "bootstrappedProject";
  readonly properties?: ProjectResourceProperties;
}

/** The response to a request to list project resources. */
export interface ProjectResourceListResult {
  readonly value?: readonly ProjectResource[];
}

/** The parameters to update a project resource. */
export interface ProjectResourceUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription identifier injected into `{subscriptionId}`. */
  subscriptionId?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Path template values substituted into `{placeholders}`. */
  pathParams?: Record<string, string>;
  /** Query string parameters (merged with `api-version`). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller supplied abort signal. */
  signal?: AbortSignal;
  /** Per-call API version override. */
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
const DEFAULT_API_VERSION = "2017-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_TEMPLATE = /\{([^{}]+)\}/g;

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
 * Typed client for the Visual Studio Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", accessToken: token });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template and attach query parameters. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {},
    apiVersion?: string
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const expanded = path.replace(PATH_TEMPLATE, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    url.searchParams.set("api-version", apiVersion ?? this.apiVersion);
    return url;
  }

  /** `GET /providers/microsoft.visualstudio/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/microsoft.visualstudio/operations",
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability` */
  async accountsCheckNameAvailability(
    parameters: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability",
      {
        ...options,
        pathParams: { subscriptionId: this.requireSubscription(options.pathParams), ...options.pathParams },
        body: parameters,
      }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project` */
  async projectListByAccountResource(
    resourceGroupName: string,
    rootResourceName: string,
    options: RequestOptions = {}
  ): Promise<ProjectResourceListResult> {
    return this.request<ProjectResourceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          rootResourceName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `GET .../account/{rootResourceName}/project/{resourceName}` */
  async projectsGet(
    resourceGroupName: string,
    rootResourceName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    return this.request<ProjectResource>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          rootResourceName,
          resourceName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `PATCH .../account/{rootResourceName}/project/{resourceName}` */
  async projectsUpdate(
    resourceGroupName: string,
    rootResourceName: string,
    resourceName: string,
    parameters: ProjectResourceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    return this.request<ProjectResource>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          rootResourceName,
          resourceName,
          ...options.pathParams,
        },
        body: parameters,
      }
    );
  }

  /** `PUT .../account/{rootResourceName}/project/{resourceName}` */
  async projectsCreate(
    resourceGroupName: string,
    rootResourceName: string,
    resourceName: string,
    parameters: ProjectResource,
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    const query: Record<string, QueryValue> = {};
    if (options.query?.validating !== undefined) {
      query.validating = options.query.validating;
    }
    return this.request<ProjectResource>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      {
        ...options,
        query: { ...query, ...options.query },
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          rootResourceName,
          resourceName,
          ...options.pathParams,
        },
        body: parameters,
      }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account` */
  async accountsListByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<AccountResourceListResult> {
    return this.request<AccountResourceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `GET .../account/{accountResourceName}/extension` */
  async extensionsListByAccount(
    resourceGroupName: string,
    accountResourceName: string,
    options: RequestOptions = {}
  ): Promise<ExtensionResourceListResult> {
    return this.request<ExtensionResourceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          accountResourceName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `DELETE .../account/{accountResourceName}/extension/{extensionResourceName}` */
  async extensionsDelete(
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          accountResourceName,
          extensionResourceName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `GET .../account/{accountResourceName}/extension/{extensionResourceName}` */
  async extensionsGet(
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    options: RequestOptions = {}
  ): Promise<ExtensionResource> {
    return this.request<ExtensionResource>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          accountResourceName,
          extensionResourceName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `PATCH .../account/{accountResourceName}/extension/{extensionResourceName}` */
  async extensionsUpdate(
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    parameters: ExtensionResourceRequest,
    options: RequestOptions = {}
  ): Promise<ExtensionResource> {
    return this.request<ExtensionResource>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          accountResourceName,
          extensionResourceName,
          ...options.pathParams,
        },
        body: parameters,
      }
    );
  }

  /** `PUT .../account/{accountResourceName}/extension/{extensionResourceName}` */
  async extensionsCreate(
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    parameters: ExtensionResourceRequest,
    options: RequestOptions = {}
  ): Promise<ExtensionResource> {
    return this.request<ExtensionResource>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          accountResourceName,
          extensionResourceName,
          ...options.pathParams,
        },
        body: parameters,
      }
    );
  }

  /** `DELETE .../account/{resourceName}` */
  async accountsDelete(
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          resourceName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `GET .../account/{resourceName}` */
  async accountsGet(
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<AccountResource> {
    return this.request<AccountResource>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          resourceName,
          ...options.pathParams,
        },
      }
    );
  }

  /** `PUT .../account/{resourceName}` */
  async accountsCreateOrUpdate(
    resourceGroupName: string,
    resourceName: string,
    parameters: AccountResourceRequest,
    options: RequestOptions = {}
  ): Promise<AccountResource> {
    return this.request<AccountResource>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      {
        ...options,
        pathParams: {
          subscriptionId: this.requireSubscription(options.pathParams),
          resourceGroupName,
          resourceName,
          ...options.pathParams,
        },
        body: parameters,
      }
    );
  }

  /** Generic executor used by every typed method and by MCP tool handlers. */
  async request<T>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query, options.apiVersion);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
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

  private requireSubscription(pathParams: Record<string, string> | undefined): string {
    const value = pathParams?.subscriptionId ?? this.subscriptionId;
    if (value === undefined || value.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return value;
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
