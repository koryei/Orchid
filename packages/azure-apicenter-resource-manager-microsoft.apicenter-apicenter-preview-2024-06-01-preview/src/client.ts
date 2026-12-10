/**
 * Zero-dependency TypeScript SDK for the Azure API Center resource provider
 * (`azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview`).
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
  { method: "GET", path: "/providers/Microsoft.ApiCenter/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/deletedServices",
    operationId: "DeletedServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services",
    operationId: "Services_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices",
    operationId: "DeletedServices_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices/{deletedServiceName}",
    operationId: "DeletedServices_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices/{deletedServiceName}",
    operationId: "DeletedServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services",
    operationId: "Services_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/exportMetadataSchema",
    operationId: "Services_ExportMetadataSchema",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas",
    operationId: "MetadataSchemas_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
    operationId: "MetadataSchemas_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
    operationId: "MetadataSchemas_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
    operationId: "MetadataSchemas_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
    operationId: "MetadataSchemas_Head",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces",
    operationId: "Workspaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
    operationId: "Workspaces_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
    operationId: "Workspaces_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
    operationId: "Workspaces_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
    operationId: "Workspaces_Head",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources",
    operationId: "ApiSources_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
    operationId: "ApiSources_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
    operationId: "ApiSources_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
    operationId: "ApiSources_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
    operationId: "ApiSources_Head",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis",
    operationId: "Apis_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
    operationId: "Apis_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
    operationId: "Apis_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
    operationId: "Apis_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
    operationId: "Apis_Head",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments",
    operationId: "Deployments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
    operationId: "Deployments_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
    operationId: "Deployments_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
    operationId: "Deployments_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
    operationId: "Deployments_Head",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions",
    operationId: "ApiVersions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
    operationId: "ApiVersions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
    operationId: "ApiVersions_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
    operationId: "ApiVersions_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
    operationId: "ApiVersions_Head",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions",
    operationId: "ApiDefinitions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
    operationId: "ApiDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
    operationId: "ApiDefinitions_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
    operationId: "ApiDefinitions_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
    operationId: "ApiDefinitions_Head",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/exportSpecification",
    operationId: "ApiDefinitions_ExportSpecification",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/importSpecification",
    operationId: "ApiDefinitions_ImportSpecification",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments",
    operationId: "Environments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
    operationId: "Environments_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
    operationId: "Environments_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
    operationId: "Environments_Delete",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
    operationId: "Environments_Head",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters of a resource address. */
export interface ResourceScope {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  workspaceName?: string;
  apiName?: string;
  versionName?: string;
  definitionName?: string;
  deploymentName?: string;
  environmentName?: string;
  apiSourceName?: string;
  metadataSchemaName?: string;
  deletedServiceName?: string;
}

/** Parameters shared by every list operation. */
export interface ListParams {
  filter?: string;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API version query parameter (default `2024-06-01-preview`). */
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

/** A JSON object payload returned by the Azure resource provider. */
export type JsonObject = Record<string, unknown>;

/** Paged list envelope returned by Azure list operations. */
export interface ListResult<T extends JsonObject = JsonObject> {
  value: T[];
  nextLink?: string;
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
const DEFAULT_API_VERSION = "2024-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

function fillPath(template: string, scope: ResourceScope): string {
  return template.replace(PATH_PARAM, (_match, name: string) => {
    const value = scope[name as keyof ResourceScope];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (/[?#\s]/.test(value) || value.includes("..")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Center resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const services = await client.servicesListByResourceGroup({ subscriptionId, resourceGroupName });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve a templated path with concrete scope values. */
  resolvePath(template: string, scope: ResourceScope): string {
    return fillPath(template, scope);
  }

  /** `GET /providers/Microsoft.ApiCenter/operations` */
  operationsList(params: ListParams = {}, options: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/providers/Microsoft.ApiCenter/operations", this.versionQuery(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/deletedServices` */
  deletedServicesListBySubscription(
    scope: Pick<ResourceScope, "subscriptionId">,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/deletedServices", scope),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services` */
  servicesListBySubscription(
    scope: Pick<ResourceScope, "subscriptionId">,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services", scope),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices` */
  deletedServicesList(
    scope: Pick<ResourceScope, "subscriptionId" | "resourceGroupName">,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../deletedServices/{deletedServiceName}` */
  deletedServicesGet(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "deletedServiceName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices/{deletedServiceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `DELETE .../deletedServices/{deletedServiceName}` */
  deletedServicesDelete(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "deletedServiceName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/deletedServices/{deletedServiceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../services` (resource group scoped) */
  servicesListByResourceGroup(
    scope: Pick<ResourceScope, "subscriptionId" | "resourceGroupName">,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services", scope),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../services/{serviceName}` */
  servicesGet(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../services/{serviceName}` */
  servicesCreateOrUpdate(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName">>,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `PATCH .../services/{serviceName}` */
  servicesUpdate(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName">>,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PATCH",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../services/{serviceName}` */
  servicesDelete(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `POST .../services/{serviceName}/exportMetadataSchema` */
  servicesExportMetadataSchema(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName">>,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/exportMetadataSchema",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `GET .../services/{serviceName}/metadataSchemas` */
  metadataSchemasList(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName">>,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../metadataSchemas/{metadataSchemaName}` */
  metadataSchemasGet(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "metadataSchemaName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../metadataSchemas/{metadataSchemaName}` */
  metadataSchemasCreateOrUpdate(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "metadataSchemaName">>,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../metadataSchemas/{metadataSchemaName}` */
  metadataSchemasDelete(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "metadataSchemaName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../metadataSchemas/{metadataSchemaName}` */
  metadataSchemasHead(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "metadataSchemaName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/metadataSchemas/{metadataSchemaName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../services/{serviceName}/workspaces` */
  workspacesList(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName">>,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}` */
  workspacesGet(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../workspaces/{workspaceName}` */
  workspacesCreateOrUpdate(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName">>,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../workspaces/{workspaceName}` */
  workspacesDelete(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../workspaces/{workspaceName}` */
  workspacesHead(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}/apiSources` */
  apiSourcesList(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName">>,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../apiSources/{apiSourceName}` */
  apiSourcesGet(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiSourceName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../apiSources/{apiSourceName}` */
  apiSourcesCreateOrUpdate(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiSourceName">
    >,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../apiSources/{apiSourceName}` */
  apiSourcesDelete(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiSourceName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../apiSources/{apiSourceName}` */
  apiSourcesHead(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiSourceName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apiSources/{apiSourceName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}/apis` */
  apisList(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName">>,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../apis/{apiName}` */
  apisGet(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../apis/{apiName}` */
  apisCreateOrUpdate(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName">>,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../apis/{apiName}` */
  apisDelete(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../apis/{apiName}` */
  apisHead(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName">>,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../apis/{apiName}/deployments` */
  deploymentsList(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName">>,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../deployments/{deploymentName}` */
  deploymentsGet(
    scope: Required<
      Pick<
        ResourceScope,
        "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "deploymentName"
      >
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../deployments/{deploymentName}` */
  deploymentsCreateOrUpdate(
    scope: Required<
      Pick<
        ResourceScope,
        "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "deploymentName"
      >
    >,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../deployments/{deploymentName}` */
  deploymentsDelete(
    scope: Required<
      Pick<
        ResourceScope,
        "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "deploymentName"
      >
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../deployments/{deploymentName}` */
  deploymentsHead(
    scope: Required<
      Pick<
        ResourceScope,
        "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "deploymentName"
      >
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../apis/{apiName}/versions` */
  apiVersionsList(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName">>,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../versions/{versionName}` */
  apiVersionsGet(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "versionName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../versions/{versionName}` */
  apiVersionsCreateOrUpdate(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "versionName">
    >,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../versions/{versionName}` */
  apiVersionsDelete(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "versionName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../versions/{versionName}` */
  apiVersionsHead(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "versionName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../versions/{versionName}/definitions` */
  apiDefinitionsList(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "versionName">
    >,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../definitions/{definitionName}` */
  apiDefinitionsGet(
    scope: Required<
      Pick<
        ResourceScope,
        | "subscriptionId"
        | "resourceGroupName"
        | "serviceName"
        | "workspaceName"
        | "apiName"
        | "versionName"
        | "definitionName"
      >
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../definitions/{definitionName}` */
  apiDefinitionsCreateOrUpdate(
    scope: Required<
      Pick<
        ResourceScope,
        | "subscriptionId"
        | "resourceGroupName"
        | "serviceName"
        | "workspaceName"
        | "apiName"
        | "versionName"
        | "definitionName"
      >
    >,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../definitions/{definitionName}` */
  apiDefinitionsDelete(
    scope: Required<
      Pick<
        ResourceScope,
        | "subscriptionId"
        | "resourceGroupName"
        | "serviceName"
        | "workspaceName"
        | "apiName"
        | "versionName"
        | "definitionName"
      >
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../definitions/{definitionName}` */
  apiDefinitionsHead(
    scope: Required<
      Pick<
        ResourceScope,
        | "subscriptionId"
        | "resourceGroupName"
        | "serviceName"
        | "workspaceName"
        | "apiName"
        | "versionName"
        | "definitionName"
      >
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `POST .../definitions/{definitionName}/exportSpecification` */
  apiDefinitionsExportSpecification(
    scope: Required<
      Pick<
        ResourceScope,
        | "subscriptionId"
        | "resourceGroupName"
        | "serviceName"
        | "workspaceName"
        | "apiName"
        | "versionName"
        | "definitionName"
      >
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/exportSpecification",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `POST .../definitions/{definitionName}/importSpecification` */
  apiDefinitionsImportSpecification(
    scope: Required<
      Pick<
        ResourceScope,
        | "subscriptionId"
        | "resourceGroupName"
        | "serviceName"
        | "workspaceName"
        | "apiName"
        | "versionName"
        | "definitionName"
      >
    >,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "POST",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/importSpecification",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}/environments` */
  environmentsList(
    scope: Required<Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName">>,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments",
        scope
      ),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../environments/{environmentName}` */
  environmentsGet(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "environmentName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../environments/{environmentName}` */
  environmentsCreateOrUpdate(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "environmentName">
    >,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
        scope
      ),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../environments/{environmentName}` */
  environmentsDelete(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "environmentName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `HEAD .../environments/{environmentName}` */
  environmentsHead(
    scope: Required<
      Pick<ResourceScope, "subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "environmentName">
    >,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request(
      "HEAD",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}/workspaces/{workspaceName}/environments/{environmentName}",
        scope
      ),
      this.versionQuery(),
      undefined,
      options
    );
  }

  private versionQuery(params: ListParams = {}): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
