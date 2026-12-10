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

const PROVIDER = "/providers/Microsoft.ApiCenter";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter";
const GROUP = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter";
const SERVICES = `${GROUP}/services`;
const SERVICE = `${SERVICES}/{serviceName}`;
const WORKSPACE = `${SERVICE}/workspaces/{workspaceName}`;
const API = `${WORKSPACE}/apis/{apiName}`;
const VERSION = `${API}/versions/{versionName}`;
const DEFINITION = `${VERSION}/definitions/{definitionName}`;
const METADATA_SCHEMA = `${SERVICE}/metadataSchemas/{metadataSchemaName}`;

type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", `${PROVIDER}/operations`, "Operations_List"],
  ["GET", `${SUBSCRIPTION}/deletedServices`, "DeletedServices_ListBySubscription"],
  ["GET", `${SUBSCRIPTION}/services`, "Services_ListBySubscription"],
  ["GET", `${GROUP}/deletedServices`, "DeletedServices_List"],
  ["GET", `${GROUP}/deletedServices/{deletedServiceName}`, "DeletedServices_Get"],
  ["DELETE", `${GROUP}/deletedServices/{deletedServiceName}`, "DeletedServices_Delete"],
  ["GET", SERVICES, "Services_ListByResourceGroup"],
  ["GET", SERVICE, "Services_Get"],
  ["PUT", SERVICE, "Services_CreateOrUpdate"],
  ["PATCH", SERVICE, "Services_Update"],
  ["DELETE", SERVICE, "Services_Delete"],
  ["POST", `${SERVICE}/exportMetadataSchema`, "Services_ExportMetadataSchema"],
  ["GET", `${SERVICE}/metadataSchemas`, "MetadataSchemas_List"],
  ["GET", METADATA_SCHEMA, "MetadataSchemas_Get"],
  ["PUT", METADATA_SCHEMA, "MetadataSchemas_CreateOrUpdate"],
  ["DELETE", METADATA_SCHEMA, "MetadataSchemas_Delete"],
  ["HEAD", METADATA_SCHEMA, "MetadataSchemas_Head"],
  ["GET", `${SERVICE}/workspaces`, "Workspaces_List"],
  ["GET", WORKSPACE, "Workspaces_Get"],
  ["PUT", WORKSPACE, "Workspaces_CreateOrUpdate"],
  ["DELETE", WORKSPACE, "Workspaces_Delete"],
  ["HEAD", WORKSPACE, "Workspaces_Head"],
  ["GET", `${WORKSPACE}/apiSources`, "ApiSources_List"],
  ["GET", `${WORKSPACE}/apiSources/{apiSourceName}`, "ApiSources_Get"],
  ["PUT", `${WORKSPACE}/apiSources/{apiSourceName}`, "ApiSources_CreateOrUpdate"],
  ["DELETE", `${WORKSPACE}/apiSources/{apiSourceName}`, "ApiSources_Delete"],
  ["HEAD", `${WORKSPACE}/apiSources/{apiSourceName}`, "ApiSources_Head"],
  ["GET", `${WORKSPACE}/apis`, "Apis_List"],
  ["GET", API, "Apis_Get"],
  ["PUT", API, "Apis_CreateOrUpdate"],
  ["DELETE", API, "Apis_Delete"],
  ["HEAD", API, "Apis_Head"],
  ["GET", `${API}/deployments`, "Deployments_List"],
  ["GET", `${API}/deployments/{deploymentName}`, "Deployments_Get"],
  ["PUT", `${API}/deployments/{deploymentName}`, "Deployments_CreateOrUpdate"],
  ["DELETE", `${API}/deployments/{deploymentName}`, "Deployments_Delete"],
  ["HEAD", `${API}/deployments/{deploymentName}`, "Deployments_Head"],
  ["GET", `${API}/versions`, "ApiVersions_List"],
  ["GET", VERSION, "ApiVersions_Get"],
  ["PUT", VERSION, "ApiVersions_CreateOrUpdate"],
  ["DELETE", VERSION, "ApiVersions_Delete"],
  ["HEAD", VERSION, "ApiVersions_Head"],
  ["GET", `${VERSION}/definitions`, "ApiDefinitions_List"],
  ["GET", DEFINITION, "ApiDefinitions_Get"],
  ["PUT", DEFINITION, "ApiDefinitions_CreateOrUpdate"],
  ["DELETE", DEFINITION, "ApiDefinitions_Delete"],
  ["HEAD", DEFINITION, "ApiDefinitions_Head"],
  ["POST", `${DEFINITION}/exportSpecification`, "ApiDefinitions_ExportSpecification"],
  ["POST", `${DEFINITION}/importSpecification`, "ApiDefinitions_ImportSpecification"],
  ["GET", `${WORKSPACE}/environments`, "Environments_List"],
  ["GET", `${WORKSPACE}/environments/{environmentName}`, "Environments_Get"],
  ["PUT", `${WORKSPACE}/environments/{environmentName}`, "Environments_CreateOrUpdate"],
  ["DELETE", `${WORKSPACE}/environments/{environmentName}`, "Environments_Delete"],
  ["HEAD", `${WORKSPACE}/environments/{environmentName}`, "Environments_Head"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

type ResourceCall = (scope: ResourceScope, options?: RequestOptions) => Promise<JsonObject>;
type ResourceDelete = (scope: ResourceScope, options?: RequestOptions) => Promise<JsonObject | undefined>;
type ResourceMutation = (scope: ResourceScope, body: JsonObject, options?: RequestOptions) => Promise<JsonObject>;
type ListCall = (scope: ResourceScope, params?: ListParams, options?: RequestOptions) => Promise<ListResult>;

/** Typed operation surface generated from the route table. */
export interface OrchidClient {
  operationsList(params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  deletedServicesListBySubscription(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  servicesListBySubscription(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  deletedServicesList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  deletedServicesGet: ResourceCall;
  deletedServicesDelete: ResourceDelete;
  servicesListByResourceGroup(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  servicesGet: ResourceCall;
  servicesCreateOrUpdate: ResourceMutation;
  servicesUpdate: ResourceMutation;
  servicesDelete: ResourceDelete;
  servicesExportMetadataSchema: ResourceMutation;
  metadataSchemasList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  metadataSchemasGet: ResourceCall;
  metadataSchemasCreateOrUpdate: ResourceMutation;
  metadataSchemasDelete: ResourceDelete;
  metadataSchemasHead: ResourceCall;
  workspacesList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  workspacesGet: ResourceCall;
  workspacesCreateOrUpdate: ResourceMutation;
  workspacesDelete: ResourceDelete;
  workspacesHead: ResourceCall;
  apiSourcesList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  apiSourcesGet: ResourceCall;
  apiSourcesCreateOrUpdate: ResourceMutation;
  apiSourcesDelete: ResourceDelete;
  apiSourcesHead: ResourceCall;
  apisList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  apisGet: ResourceCall;
  apisCreateOrUpdate: ResourceMutation;
  apisDelete: ResourceDelete;
  apisHead: ResourceCall;
  deploymentsList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  deploymentsGet: ResourceCall;
  deploymentsCreateOrUpdate: ResourceMutation;
  deploymentsDelete: ResourceDelete;
  deploymentsHead: ResourceCall;
  apiVersionsList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  apiVersionsGet: ResourceCall;
  apiVersionsCreateOrUpdate: ResourceMutation;
  apiVersionsDelete: ResourceDelete;
  apiVersionsHead: ResourceCall;
  apiDefinitionsList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  apiDefinitionsGet: ResourceCall;
  apiDefinitionsCreateOrUpdate: ResourceMutation;
  apiDefinitionsDelete: ResourceDelete;
  apiDefinitionsHead: ResourceCall;
  apiDefinitionsExportSpecification: ResourceCall;
  apiDefinitionsImportSpecification: ResourceMutation;
  environmentsList(scope: ResourceScope, params?: ListParams, options?: RequestOptions): Promise<ListResult>;
  environmentsGet: ResourceCall;
  environmentsCreateOrUpdate: ResourceMutation;
  environmentsDelete: ResourceDelete;
  environmentsHead: ResourceCall;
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

  /** Query parameters shared by every operation (api-version plus optional OData filter). */
  versionQuery(params: ListParams = {}): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter,
    };
  }

  /** Execute one HTTP operation with retries, timeouts and abort forwarding. */
  async request<T>(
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

function methodName(operationId: string): string {
  const [head = "", tail = ""] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + tail;
}

function hasPathParams(path: string): boolean {
  return path.includes("{");
}

function isCollection(path: string): boolean {
  return !path.slice(path.lastIndexOf("/") + 1).startsWith("{");
}

function defineRoute([method, path, operationId]: Route): void {
  const collection = method === "GET" && isCollection(path);
  const sendsBody = method === "PUT" || method === "PATCH" || method === "POST";
  Object.defineProperty(OrchidClient.prototype, methodName(operationId), {
    configurable: true,
    writable: true,
    value(this: OrchidClient, a?: unknown, b?: unknown, c?: unknown): Promise<unknown> {
      const scoped = hasPathParams(path);
      const scope = (scoped ? a : undefined) as ResourceScope | undefined;
      const rest = scoped ? [b, c] : [a, b];
      const target = fillPath(path, scope ?? {});
      const options = (rest[1] as RequestOptions | undefined) ?? {};
      if (collection) {
        return this.request(method, target, this.versionQuery((rest[0] as ListParams | undefined) ?? {}), undefined, options);
      }
      if (sendsBody) {
        return this.request(method, target, this.versionQuery(), rest[0] as JsonObject | undefined, options);
      }
      return this.request(method, target, this.versionQuery(), undefined, (rest[0] as RequestOptions | undefined) ?? {});
    },
  });
}

for (const route of ROUTES) {
  defineRoute(route);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
