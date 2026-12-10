/**
 * Zero-dependency TypeScript SDK for the Azure API Center resource manager
 * (`Microsoft.ApiCenter`, API version `2024-03-15-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type { OperationRequest, QueryValue } from "./operation";
import {
  OPERATIONS,
  PATHS,
  type Api,
  type ApiDefinition,
  type ApiDefinitionListResult,
  type ApiListResult,
  type ApiSpecExportResult,
  type ApiSpecImportRequest,
  type ApiVersion,
  type ApiVersionListResult,
  type DeletedService,
  type DeletedServiceListResult,
  type Deployment,
  type DeploymentListResult,
  type EndpointSpec,
  type Environment,
  type EnvironmentListResult,
  type MetadataSchema,
  type MetadataSchemaExportRequest,
  type MetadataSchemaExportResult,
  type MetadataSchemaListResult,
  type OperationListResult,
  type Service,
  type ServiceListResult,
  type ServiceUpdate,
  type Workspace,
  type WorkspaceListResult,
} from "./types";

export type { OperationRequest, QueryValue };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Status and headers returned by a HEAD (exists) operation. */
export interface HeadResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2024-03-15-preview`). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Shared per-call options. */
export interface CallParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Options of paged list operations (`$filter` support). */
export interface ListParams extends CallParams {
  /** OData filter expression. */
  filter?: string;
}

/** Options of operations returning the `ETag` response header. */
export interface EntityOptions extends CallParams {
  /** `If-Match` header for optimistic concurrency. */
  ifMatch?: string;
  /** `If-None-Match` header for optimistic concurrency. */
  ifNoneMatch?: string;
}

/** Scope of a subscription-level operation. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
}

/** Scope of a resource-group-level operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** Scope of a service-level operation. */
export interface ServiceScope extends ResourceGroupScope {
  readonly serviceName: string;
}

/** Scope of a workspace-level operation. */
export interface WorkspaceScope extends ServiceScope {
  readonly workspaceName: string;
}

/** Scope of an API-level operation. */
export interface ApiScope extends WorkspaceScope {
  readonly apiName: string;
}

/** Scope of a deployment-level operation. */
export interface DeploymentScope extends ApiScope {
  readonly deploymentName: string;
}

/** Scope of an API version-level operation. */
export interface VersionScope extends ApiScope {
  readonly versionName: string;
}

/** Scope of an API definition-level operation. */
export interface DefinitionScope extends VersionScope {
  readonly definitionName: string;
}

/** Scope of an environment-level operation. */
export interface EnvironmentScope extends WorkspaceScope {
  readonly environmentName: string;
}

/** Scope of a soft-deleted service operation. */
export interface DeletedServiceScope extends ResourceGroupScope {
  readonly deletedServiceName: string;
}

/** Scope of a metadata schema operation. */
export interface MetadataSchemaScope extends ServiceScope {
  readonly metadataSchemaName: string;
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
const DEFAULT_API_VERSION = "2024-03-15-preview";
const RETRYABLE_STATUS = new Set<number>([408, 429, 500, 502, 503, 504]);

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

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/** Replace every `{name}` placeholder in a path template with its encoded value. */
export function fillPath(template: string, params: object = {}): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Center resource manager.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.services.listBySubscription({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly operations: OperationsResource;
  readonly deletedServices: DeletedServicesResource;
  readonly services: ServicesResource;
  readonly metadataSchemas: MetadataSchemasResource;
  readonly workspaces: WorkspacesResource;
  readonly apis: ApisResource;
  readonly deployments: DeploymentsResource;
  readonly apiVersions: ApiVersionsResource;
  readonly apiDefinitions: ApiDefinitionsResource;
  readonly environments: EnvironmentsResource;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.operations = new OperationsResource(this);
    this.deletedServices = new DeletedServicesResource(this);
    this.services = new ServicesResource(this);
    this.metadataSchemas = new MetadataSchemasResource(this);
    this.workspaces = new WorkspacesResource(this);
    this.apis = new ApisResource(this);
    this.deployments = new DeploymentsResource(this);
    this.apiVersions = new ApiVersionsResource(this);
    this.apiDefinitions = new ApiDefinitionsResource(this);
    this.environments = new EnvironmentsResource(this);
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

  /** Invoke one operation and decode its JSON payload. */
  async execute(
    method: string,
    pathTemplate: string,
    request: OperationRequest = {}
  ): Promise<unknown> {
    const path = fillPath(pathTemplate, request.pathParams);
    const query: Record<string, QueryValue> = { ...request.query };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    const response = await this.send(
      method,
      path,
      query,
      request.headers ?? {},
      request.body,
      request.signal
    );
    if (method === "HEAD") {
      return { status: response.status, headers: headerRecord(response.headers) };
    }
    return parseJson(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string | undefined>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined && value !== "") {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * 2 ** attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfterMs = Number(response.headers.get("x-ms-retry-after-ms") ?? "0");
    if (Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
      return Math.min(retryAfterMs, 2_000);
    }
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * 2 ** attempt;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

function listQuery(params: ListParams): Record<string, QueryValue> {
  return { $filter: params.filter, "api-version": params.apiVersion };
}

function callQuery(params: CallParams): Record<string, QueryValue> {
  return { "api-version": params.apiVersion };
}

function entityHeaders(params: EntityOptions): Record<string, string | undefined> {
  return { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch };
}

/** `/providers/Microsoft.ApiCenter/operations` operations. */
export class OperationsResource {
  constructor(private readonly client: OrchidClient) {}

  /** List the operations for the provider. */
  list(params: ListParams = {}): Promise<OperationListResult> {
    return this.client.execute("GET", PATHS.operations, {
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<OperationListResult>;
  }
}

/** Soft-deleted service operations. */
export class DeletedServicesResource {
  constructor(private readonly client: OrchidClient) {}

  /** Lists services within an Azure subscription. */
  listBySubscription(params: SubscriptionScope & ListParams): Promise<DeletedServiceListResult> {
    return this.client.execute("GET", PATHS.deletedBySubscription, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<DeletedServiceListResult>;
  }

  /** Lists soft-deleted services. */
  list(params: ResourceGroupScope & ListParams): Promise<DeletedServiceListResult> {
    return this.client.execute("GET", PATHS.deletedByGroup, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<DeletedServiceListResult>;
  }

  /** Returns details of the soft-deleted service. */
  get(params: DeletedServiceScope & EntityOptions): Promise<DeletedService> {
    return this.client.execute("GET", PATHS.deletedItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<DeletedService>;
  }

  /** Permanently deletes specified service. */
  async delete(params: DeletedServiceScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.deletedItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }
}

/** API Center service operations. */
export class ServicesResource {
  constructor(private readonly client: OrchidClient) {}

  /** Lists services within an Azure subscription. */
  listBySubscription(params: SubscriptionScope & ListParams): Promise<ServiceListResult> {
    return this.client.execute("GET", PATHS.servicesBySubscription, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<ServiceListResult>;
  }

  /** Returns a collection of services within the resource group. */
  listByResourceGroup(params: ResourceGroupScope & ListParams): Promise<ServiceListResult> {
    return this.client.execute("GET", PATHS.servicesByGroup, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<ServiceListResult>;
  }

  /** Returns details of the service. */
  get(params: ServiceScope & EntityOptions): Promise<Service> {
    return this.client.execute("GET", PATHS.serviceItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<Service>;
  }

  /** Creates new or updates existing API Center service. */
  createOrUpdate(params: ServiceScope & CallParams, body: Service): Promise<Service> {
    return this.client.execute("PUT", PATHS.serviceItem, {
      pathParams: params,
      query: callQuery(params),
      body,
      signal: params.signal,
    }) as Promise<Service>;
  }

  /** Updates existing service. */
  update(params: ServiceScope & EntityOptions, body: ServiceUpdate): Promise<Service> {
    return this.client.execute("PATCH", PATHS.serviceItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<Service>;
  }

  /** Deletes specified service. */
  async delete(params: ServiceScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.serviceItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Exports the effective metadata schema. */
  exportMetadataSchema(
    params: ServiceScope & CallParams,
    body: MetadataSchemaExportRequest
  ): Promise<MetadataSchemaExportResult> {
    return this.client.execute("POST", PATHS.exportSchema, {
      pathParams: params,
      query: callQuery(params),
      body,
      signal: params.signal,
    }) as Promise<MetadataSchemaExportResult>;
  }
}

/** Metadata schema operations. */
export class MetadataSchemasResource {
  constructor(private readonly client: OrchidClient) {}

  /** Returns a collection of metadata schemas. */
  list(params: ServiceScope & ListParams): Promise<MetadataSchemaListResult> {
    return this.client.execute("GET", PATHS.schemas, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<MetadataSchemaListResult>;
  }

  /** Returns details of the metadata schema. */
  get(params: MetadataSchemaScope & EntityOptions): Promise<MetadataSchema> {
    return this.client.execute("GET", PATHS.schemaItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<MetadataSchema>;
  }

  /** Creates new or updates existing metadata schema. */
  createOrUpdate(
    params: MetadataSchemaScope & EntityOptions,
    body: MetadataSchema
  ): Promise<MetadataSchema> {
    return this.client.execute("PUT", PATHS.schemaItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<MetadataSchema>;
  }

  /** Deletes specified metadata schema. */
  async delete(params: MetadataSchemaScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.schemaItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Checks if specified metadata schema exists. */
  head(params: MetadataSchemaScope & CallParams): Promise<HeadResult> {
    return this.client.execute("HEAD", PATHS.schemaItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<HeadResult>;
  }
}

/** Workspace operations. */
export class WorkspacesResource {
  constructor(private readonly client: OrchidClient) {}

  /** Returns a collection of workspaces. */
  list(params: ServiceScope & ListParams): Promise<WorkspaceListResult> {
    return this.client.execute("GET", PATHS.workspaces, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<WorkspaceListResult>;
  }

  /** Returns details of the workspace. */
  get(params: WorkspaceScope & EntityOptions): Promise<Workspace> {
    return this.client.execute("GET", PATHS.workspaceItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<Workspace>;
  }

  /** Creates new or updates existing workspace. */
  createOrUpdate(params: WorkspaceScope & EntityOptions, body: Workspace): Promise<Workspace> {
    return this.client.execute("PUT", PATHS.workspaceItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<Workspace>;
  }

  /** Deletes specified workspace. */
  async delete(params: WorkspaceScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.workspaceItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Checks if specified workspace exists. */
  head(params: WorkspaceScope & CallParams): Promise<HeadResult> {
    return this.client.execute("HEAD", PATHS.workspaceItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<HeadResult>;
  }
}

/** API operations. */
export class ApisResource {
  constructor(private readonly client: OrchidClient) {}

  /** Returns a collection of APIs. */
  list(params: WorkspaceScope & ListParams): Promise<ApiListResult> {
    return this.client.execute("GET", PATHS.apis, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<ApiListResult>;
  }

  /** Returns details of the API. */
  get(params: ApiScope & EntityOptions): Promise<Api> {
    return this.client.execute("GET", PATHS.apiItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<Api>;
  }

  /** Creates new or updates existing API. */
  createOrUpdate(params: ApiScope & EntityOptions, body: Api): Promise<Api> {
    return this.client.execute("PUT", PATHS.apiItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<Api>;
  }

  /** Deletes specified API. */
  async delete(params: ApiScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.apiItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Checks if specified API exists. */
  head(params: ApiScope & CallParams): Promise<HeadResult> {
    return this.client.execute("HEAD", PATHS.apiItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<HeadResult>;
  }
}

/** Deployment operations. */
export class DeploymentsResource {
  constructor(private readonly client: OrchidClient) {}

  /** Returns a collection of API deployments. */
  list(params: ApiScope & ListParams): Promise<DeploymentListResult> {
    return this.client.execute("GET", PATHS.deployments, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<DeploymentListResult>;
  }

  /** Returns details of the API deployment. */
  get(params: DeploymentScope & EntityOptions): Promise<Deployment> {
    return this.client.execute("GET", PATHS.deploymentItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<Deployment>;
  }

  /** Creates new or updates existing API deployment. */
  createOrUpdate(params: DeploymentScope & EntityOptions, body: Deployment): Promise<Deployment> {
    return this.client.execute("PUT", PATHS.deploymentItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<Deployment>;
  }

  /** Deletes API deployment. */
  async delete(params: DeploymentScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.deploymentItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Checks if specified API deployment exists. */
  head(params: DeploymentScope & CallParams): Promise<HeadResult> {
    return this.client.execute("HEAD", PATHS.deploymentItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<HeadResult>;
  }
}

/** API version operations. */
export class ApiVersionsResource {
  constructor(private readonly client: OrchidClient) {}

  /** Returns a collection of API versions. */
  list(params: ApiScope & ListParams): Promise<ApiVersionListResult> {
    return this.client.execute("GET", PATHS.versions, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<ApiVersionListResult>;
  }

  /** Returns details of the API version. */
  get(params: VersionScope & EntityOptions): Promise<ApiVersion> {
    return this.client.execute("GET", PATHS.versionItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<ApiVersion>;
  }

  /** Creates new or updates existing API version. */
  createOrUpdate(params: VersionScope & EntityOptions, body: ApiVersion): Promise<ApiVersion> {
    return this.client.execute("PUT", PATHS.versionItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<ApiVersion>;
  }

  /** Deletes specified API version. */
  async delete(params: VersionScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.versionItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Checks if specified API version exists. */
  head(params: VersionScope & CallParams): Promise<HeadResult> {
    return this.client.execute("HEAD", PATHS.versionItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<HeadResult>;
  }
}

/** API definition operations. */
export class ApiDefinitionsResource {
  constructor(private readonly client: OrchidClient) {}

  /** Returns a collection of API definitions. */
  list(params: VersionScope & ListParams): Promise<ApiDefinitionListResult> {
    return this.client.execute("GET", PATHS.definitions, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<ApiDefinitionListResult>;
  }

  /** Returns details of the API definition. */
  get(params: DefinitionScope & EntityOptions): Promise<ApiDefinition> {
    return this.client.execute("GET", PATHS.definitionItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<ApiDefinition>;
  }

  /** Creates new or updates existing API definition. */
  createOrUpdate(
    params: DefinitionScope & EntityOptions,
    body: ApiDefinition
  ): Promise<ApiDefinition> {
    return this.client.execute("PUT", PATHS.definitionItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<ApiDefinition>;
  }

  /** Deletes specified API definition. */
  async delete(params: DefinitionScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.definitionItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Checks if specified API definition exists. */
  head(params: DefinitionScope & CallParams): Promise<HeadResult> {
    return this.client.execute("HEAD", PATHS.definitionItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<HeadResult>;
  }

  /** Exports the API specification. */
  exportSpecification(params: DefinitionScope & CallParams): Promise<ApiSpecExportResult> {
    return this.client.execute("POST", PATHS.exportSpecification, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<ApiSpecExportResult>;
  }

  /** Imports the API specification. */
  async importSpecification(
    params: DefinitionScope & CallParams,
    body: ApiSpecImportRequest
  ): Promise<void> {
    await this.client.execute("POST", PATHS.importSpecification, {
      pathParams: params,
      query: callQuery(params),
      body,
      signal: params.signal,
    });
  }
}

/** Environment operations. */
export class EnvironmentsResource {
  constructor(private readonly client: OrchidClient) {}

  /** Returns a collection of environments. */
  list(params: WorkspaceScope & ListParams): Promise<EnvironmentListResult> {
    return this.client.execute("GET", PATHS.environments, {
      pathParams: params,
      query: listQuery(params),
      signal: params.signal,
    }) as Promise<EnvironmentListResult>;
  }

  /** Returns details of the environment. */
  get(params: EnvironmentScope & EntityOptions): Promise<Environment> {
    return this.client.execute("GET", PATHS.environmentItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      signal: params.signal,
    }) as Promise<Environment>;
  }

  /** Creates new or updates existing environment. */
  createOrUpdate(
    params: EnvironmentScope & EntityOptions,
    body: Environment
  ): Promise<Environment> {
    return this.client.execute("PUT", PATHS.environmentItem, {
      pathParams: params,
      query: callQuery(params),
      headers: entityHeaders(params),
      body,
      signal: params.signal,
    }) as Promise<Environment>;
  }

  /** Deletes the environment. */
  async delete(params: EnvironmentScope & CallParams): Promise<void> {
    await this.client.execute("DELETE", PATHS.environmentItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    });
  }

  /** Checks if specified environment exists. */
  head(params: EnvironmentScope & CallParams): Promise<HeadResult> {
    return this.client.execute("HEAD", PATHS.environmentItem, {
      pathParams: params,
      query: callQuery(params),
      signal: params.signal,
    }) as Promise<HeadResult>;
  }
}
