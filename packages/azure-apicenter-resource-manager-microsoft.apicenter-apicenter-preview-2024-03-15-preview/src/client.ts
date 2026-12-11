/**
 * Zero-dependency TypeScript SDK for the Azure API Center resource manager
 * (`Microsoft.ApiCenter`, API version `2024-03-15-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the compact `ROWS` table, and the
 * resource methods are wired from that table in the constructor.
 */
import { ROWS } from "./endpoints";
import {
  GuardError,
  assertHeaderName,
  assertHeaderValue,
  assertQueryKey,
  assertQueryValue,
  assertSafePath,
  assertSafePayload,
  redact,
} from "./guard";
import {
  fillPath,
  type ApiScope,
  type CallParams,
  type DefinitionScope,
  type DeletedServiceScope,
  type DeploymentScope,
  type EntityOptions,
  type EnvironmentScope,
  type ListParams,
  type MetadataSchemaScope,
  type OperationRequest,
  type QueryValue,
  type ServiceScope,
  type SubscriptionScope,
  type VersionScope,
  type WorkspaceScope,
} from "./operation";
import type {
  Api,
  ApiDefinition,
  ApiDefinitionListResult,
  ApiListResult,
  ApiSpecExportResult,
  ApiSpecImportRequest,
  ApiVersion,
  ApiVersionListResult,
  DeletedService,
  DeletedServiceListResult,
  Deployment,
  DeploymentListResult,
  EndpointSpec,
  Environment,
  EnvironmentListResult,
  MetadataSchema,
  MetadataSchemaExportRequest,
  MetadataSchemaExportResult,
  MetadataSchemaListResult,
  OperationListResult,
  Service,
  ServiceListResult,
  ServiceUpdate,
  Workspace,
  WorkspaceListResult,
} from "./types";

export type {
  ApiScope,
  CallParams,
  DefinitionScope,
  DeletedServiceScope,
  DeploymentScope,
  EntityOptions,
  EnvironmentScope,
  ListParams,
  MetadataSchemaScope,
  OperationRequest,
  QueryValue,
  ServiceScope,
  SubscriptionScope,
  VersionScope,
  WorkspaceScope,
};
export type { EndpointSpec };
export { fillPath };
export { GuardError };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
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
  /** Handler used to obtain a fresh bearer token after a 401. */
  refreshAccessToken?: () => Promise<string>;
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

/** Arguments accepted by every generated resource method. */
interface Params extends CallParams {
  filter?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
}

/** One generated resource method. */
type Fn = (params: Params, body?: unknown) => Promise<unknown>;

/** A resource: methods keyed by their lower-camel operation member name. */
type Resource = Record<string, Fn>;

/** Split `Group_Member` into the resource key and the method name. */
function split(operationId: string): [string, string] {
  const underscore = operationId.indexOf("_");
  const group = operationId.slice(0, underscore);
  const member = operationId.slice(underscore + 1);
  return [
    group.charAt(0).toLowerCase() + group.slice(1),
    member.charAt(0).toLowerCase() + member.slice(1),
  ];
}

/** `/providers/Microsoft.ApiCenter/operations` operations. */
export interface OperationsResource {
  /** List the operations for the provider. */
  list(params?: ListParams): Promise<OperationListResult>;
}

/** Soft-deleted service operations. */
export interface DeletedServicesResource {
  /** Lists services within an Azure subscription. */
  listBySubscription(params: SubscriptionScope & ListParams): Promise<DeletedServiceListResult>;
  /** Lists soft-deleted services. */
  list(params: { readonly resourceGroupName: string } & SubscriptionScope & ListParams): Promise<DeletedServiceListResult>;
  /** Returns details of the soft-deleted service. */
  get(params: DeletedServiceScope & EntityOptions): Promise<DeletedService>;
  /** Permanently deletes specified service. */
  delete(params: DeletedServiceScope & CallParams): Promise<void>;
}

/** API Center service operations. */
export interface ServicesResource {
  /** Lists services within an Azure subscription. */
  listBySubscription(params: SubscriptionScope & ListParams): Promise<ServiceListResult>;
  /** Returns a collection of services within the resource group. */
  listByResourceGroup(params: SubscriptionScope & { readonly resourceGroupName: string } & ListParams): Promise<ServiceListResult>;
  /** Returns details of the service. */
  get(params: ServiceScope & EntityOptions): Promise<Service>;
  /** Creates new or updates existing API Center service. */
  createOrUpdate(params: ServiceScope & CallParams, body: Service): Promise<Service>;
  /** Updates existing service. */
  update(params: ServiceScope & EntityOptions, body: ServiceUpdate): Promise<Service>;
  /** Deletes specified service. */
  delete(params: ServiceScope & CallParams): Promise<void>;
  /** Exports the effective metadata schema. */
  exportMetadataSchema(
    params: ServiceScope & CallParams,
    body: MetadataSchemaExportRequest
  ): Promise<MetadataSchemaExportResult>;
}

/** Metadata schema operations. */
export interface MetadataSchemasResource {
  /** Returns a collection of metadata schemas. */
  list(params: ServiceScope & ListParams): Promise<MetadataSchemaListResult>;
  /** Returns details of the metadata schema. */
  get(params: MetadataSchemaScope & EntityOptions): Promise<MetadataSchema>;
  /** Creates new or updates existing metadata schema. */
  createOrUpdate(
    params: MetadataSchemaScope & EntityOptions,
    body: MetadataSchema
  ): Promise<MetadataSchema>;
  /** Deletes specified metadata schema. */
  delete(params: MetadataSchemaScope & CallParams): Promise<void>;
  /** Checks if specified metadata schema exists. */
  head(params: MetadataSchemaScope & CallParams): Promise<HeadResult>;
}

/** Workspace operations. */
export interface WorkspacesResource {
  /** Returns a collection of workspaces. */
  list(params: ServiceScope & ListParams): Promise<WorkspaceListResult>;
  /** Returns details of the workspace. */
  get(params: WorkspaceScope & EntityOptions): Promise<Workspace>;
  /** Creates new or updates existing workspace. */
  createOrUpdate(params: WorkspaceScope & EntityOptions, body: Workspace): Promise<Workspace>;
  /** Deletes specified workspace. */
  delete(params: WorkspaceScope & CallParams): Promise<void>;
  /** Checks if specified workspace exists. */
  head(params: WorkspaceScope & CallParams): Promise<HeadResult>;
}

/** API operations. */
export interface ApisResource {
  /** Returns a collection of APIs. */
  list(params: WorkspaceScope & ListParams): Promise<ApiListResult>;
  /** Returns details of the API. */
  get(params: ApiScope & EntityOptions): Promise<Api>;
  /** Creates new or updates existing API. */
  createOrUpdate(params: ApiScope & EntityOptions, body: Api): Promise<Api>;
  /** Deletes specified API. */
  delete(params: ApiScope & CallParams): Promise<void>;
  /** Checks if specified API exists. */
  head(params: ApiScope & CallParams): Promise<HeadResult>;
}

/** Deployment operations. */
export interface DeploymentsResource {
  /** Returns a collection of API deployments. */
  list(params: ApiScope & ListParams): Promise<DeploymentListResult>;
  /** Returns details of the API deployment. */
  get(params: DeploymentScope & EntityOptions): Promise<Deployment>;
  /** Creates new or updates existing API deployment. */
  createOrUpdate(params: DeploymentScope & EntityOptions, body: Deployment): Promise<Deployment>;
  /** Deletes API deployment. */
  delete(params: DeploymentScope & CallParams): Promise<void>;
  /** Checks if specified API deployment exists. */
  head(params: DeploymentScope & CallParams): Promise<HeadResult>;
}

/** API version operations. */
export interface ApiVersionsResource {
  /** Returns a collection of API versions. */
  list(params: ApiScope & ListParams): Promise<ApiVersionListResult>;
  /** Returns details of the API version. */
  get(params: VersionScope & EntityOptions): Promise<ApiVersion>;
  /** Creates new or updates existing API version. */
  createOrUpdate(params: VersionScope & EntityOptions, body: ApiVersion): Promise<ApiVersion>;
  /** Deletes specified API version. */
  delete(params: VersionScope & CallParams): Promise<void>;
  /** Checks if specified API version exists. */
  head(params: VersionScope & CallParams): Promise<HeadResult>;
}

/** API definition operations. */
export interface ApiDefinitionsResource {
  /** Returns a collection of API definitions. */
  list(params: VersionScope & ListParams): Promise<ApiDefinitionListResult>;
  /** Returns details of the API definition. */
  get(params: DefinitionScope & EntityOptions): Promise<ApiDefinition>;
  /** Creates new or updates existing API definition. */
  createOrUpdate(
    params: DefinitionScope & EntityOptions,
    body: ApiDefinition
  ): Promise<ApiDefinition>;
  /** Deletes specified API definition. */
  delete(params: DefinitionScope & CallParams): Promise<void>;
  /** Checks if specified API definition exists. */
  head(params: DefinitionScope & CallParams): Promise<HeadResult>;
  /** Exports the API specification. */
  exportSpecification(params: DefinitionScope & CallParams): Promise<ApiSpecExportResult>;
  /** Imports the API specification. */
  importSpecification(
    params: DefinitionScope & CallParams,
    body: ApiSpecImportRequest
  ): Promise<void>;
}

/** Environment operations. */
export interface EnvironmentsResource {
  /** Returns a collection of environments. */
  list(params: WorkspaceScope & ListParams): Promise<EnvironmentListResult>;
  /** Returns details of the environment. */
  get(params: EnvironmentScope & EntityOptions): Promise<Environment>;
  /** Creates new or updates existing environment. */
  createOrUpdate(
    params: EnvironmentScope & EntityOptions,
    body: Environment
  ): Promise<Environment>;
  /** Deletes the environment. */
  delete(params: EnvironmentScope & CallParams): Promise<void>;
  /** Checks if specified environment exists. */
  head(params: EnvironmentScope & CallParams): Promise<HeadResult>;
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
  declare readonly operations: OperationsResource;
  declare readonly deletedServices: DeletedServicesResource;
  declare readonly services: ServicesResource;
  declare readonly metadataSchemas: MetadataSchemasResource;
  declare readonly workspaces: WorkspacesResource;
  declare readonly apis: ApisResource;
  declare readonly deployments: DeploymentsResource;
  declare readonly apiVersions: ApiVersionsResource;
  declare readonly apiDefinitions: ApiDefinitionsResource;
  declare readonly environments: EnvironmentsResource;
  private token: string | undefined;
  private readonly knownSecrets: string[];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshFn: (() => Promise<string>) | undefined;
  private pendingRefresh: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.knownSecrets = options.accessToken === undefined ? [] : [options.accessToken];
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshFn = options.refreshAccessToken;
    const resources: Record<string, Resource> = {};
    for (const [method, path, operationId] of ROWS) {
      const [group, member] = split(operationId);
      const resource = (resources[group] ??= {});
      resource[member] = (params = {}, body) =>
        this.execute(method, path, {
          pathParams: params,
          query: { "api-version": params.apiVersion, $filter: params.filter },
          headers: { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
          body,
          signal: params.signal,
        });
    }
    Object.assign(this, resources);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = assertSafePath(path.startsWith("/") ? path : `/${path}`);
    if (relative.includes("?") || relative.includes("#")) {
      throw new Error("Query and fragment separators are not allowed in a path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertQueryKey(key), assertQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Remove any known credential from a message. */
  scrub(message: string): string {
    return redact(message, this.knownSecrets);
  }

  /**
   * Exchange the configured refresh handler for a new bearer token.
   *
   * Concurrent callers share one in-flight refresh, so a burst of 401s can
   * never consume the refresh grant more than once.
   */
  refreshToken(): Promise<string> {
    if (this.refreshFn === undefined) {
      return Promise.reject(new Error("No token refresh handler configured"));
    }
    if (this.pendingRefresh === undefined) {
      const refresh = this.refreshFn;
      this.pendingRefresh = refresh().then(
        (token) => {
          const safe = assertHeaderValue(token);
          this.token = safe;
          this.knownSecrets.push(safe);
          this.pendingRefresh = undefined;
          return safe;
        },
        (error: unknown) => {
          this.pendingRefresh = undefined;
          const message = error instanceof Error ? error.message : "Token refresh failed";
          throw new Error(this.scrub(message));
        }
      );
    }
    return this.pendingRefresh;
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

  private buildHeaders(extraHeaders: Record<string, string | undefined>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertHeaderName(key), assertHeaderValue(value));
    }
    for (const [key, value] of Object.entries(extraHeaders)) {
      if (value !== undefined && value !== "") {
        headers.set(assertHeaderName(key), assertHeaderValue(value));
      }
    }
    headers.set("Accept", "application/json");
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${assertHeaderValue(this.token)}`);
    }
    return headers;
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
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafePayload(body);
      payload = JSON.stringify(body);
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(extraHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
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
        throw new ApiError(
          this.scrub(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof GuardError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * 2 ** attempt);
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(this.scrub(message));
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
