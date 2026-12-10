/**
 * Zero-dependency TypeScript SDK for the AWS App Mesh API (2018-10-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to an entry of
 * {@link SDK_ENDPOINTS}, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-appmesh-2018-10-01-openapi.json`.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AppMeshClient}. */
export interface AppMeshClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AppMeshApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppMeshApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://appmesh.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of an App Mesh resource. */
export type Arn = string;
/** Name of a mesh, virtual node, virtual router or route. */
export type ResourceName = string;
/** Lifecycle status shared by every App Mesh resource. */
export type StatusCode = "ACTIVE" | "DELETED" | "INACTIVE";
/** Protocol accepted by port mappings and health checks. */
export type PortProtocol = "http" | "tcp";

/** Metadata attached to every App Mesh resource. */
export interface ResourceMetadata {
  arn?: Arn;
  createdAt?: string;
  lastUpdatedAt?: string;
  uid?: string;
  version?: number;
}

/** Lifecycle status wrapper returned by describe operations. */
export interface ResourceStatus {
  status?: StatusCode;
}

/** Minimal reference to a service mesh. */
export interface MeshRef {
  arn?: Arn;
  meshName?: ResourceName;
}

/** Full service mesh representation. */
export interface MeshData extends MeshRef {
  metadata?: ResourceMetadata;
  status?: ResourceStatus;
}

/** Port mapping of a virtual node listener. */
export interface PortMapping {
  port?: number;
  protocol?: PortProtocol;
}

/** Health check policy of a virtual node listener. */
export interface HealthCheckPolicy {
  healthyThreshold: number;
  intervalMillis: number;
  path?: string;
  port?: number;
  protocol: PortProtocol;
  timeoutMillis: number;
  unhealthyThreshold: number;
}

/** Listener of a virtual node. */
export interface Listener {
  healthCheck?: HealthCheckPolicy;
  portMapping?: PortMapping;
}

/** DNS service discovery configuration. */
export interface DnsServiceDiscovery {
  serviceName?: string;
}

/** Service discovery configuration of a virtual node. */
export interface ServiceDiscovery {
  dns?: DnsServiceDiscovery;
}

/** Specification of a virtual node. */
export interface VirtualNodeSpec {
  backends?: string[];
  listeners?: Listener[];
  serviceDiscovery?: ServiceDiscovery;
}

/** Reference to a virtual node. */
export interface VirtualNodeRef {
  arn?: Arn;
  meshName?: ResourceName;
  virtualNodeName?: ResourceName;
}

/** Full virtual node representation. */
export interface VirtualNodeData extends VirtualNodeRef {
  metadata?: ResourceMetadata;
  spec?: VirtualNodeSpec;
  status?: ResourceStatus;
}

/** Specification of a virtual router. */
export interface VirtualRouterSpec {
  serviceNames?: string[];
}

/** Reference to a virtual router. */
export interface VirtualRouterRef {
  arn?: Arn;
  meshName?: ResourceName;
  virtualRouterName?: ResourceName;
}

/** Full virtual router representation. */
export interface VirtualRouterData extends VirtualRouterRef {
  metadata?: ResourceMetadata;
  spec?: VirtualRouterSpec;
  status?: ResourceStatus;
}

/** Weighted target of an HTTP route action. */
export interface WeightedTarget {
  virtualNode?: ResourceName;
  weight?: number;
}

/** Traffic distribution of a matched HTTP request. */
export interface HttpRouteAction {
  weightedTargets?: WeightedTarget[];
}

/** Matching criteria of an HTTP request. */
export interface HttpRouteMatch {
  prefix?: string;
}

/** HTTP routing specification of a route. */
export interface HttpRoute {
  action?: HttpRouteAction;
  match?: HttpRouteMatch;
}

/** Specification of a route. */
export interface RouteSpec {
  httpRoute?: HttpRoute;
}

/** Reference to a route. */
export interface RouteRef {
  arn?: Arn;
  meshName?: ResourceName;
  routeName?: ResourceName;
  virtualRouterName?: ResourceName;
}

/** Full route representation. */
export interface RouteData extends RouteRef {
  metadata?: ResourceMetadata;
  spec?: RouteSpec;
  status?: ResourceStatus;
}

export interface CreateMeshInput {
  clientToken?: string;
  meshName: ResourceName;
}

export interface CreateMeshOutput {
  mesh?: MeshData;
}

export interface ListMeshesInput {
  limit?: number;
  nextToken?: string;
}

export interface ListMeshesOutput {
  meshes: MeshRef[];
  nextToken?: string;
}

export interface CreateRouteInput {
  clientToken?: string;
  meshName: ResourceName;
  routeName: ResourceName;
  spec: RouteSpec;
  virtualRouterName: ResourceName;
}

export interface CreateRouteOutput {
  route?: RouteData;
}

export interface ListRoutesInput {
  limit?: number;
  meshName: ResourceName;
  nextToken?: string;
  virtualRouterName: ResourceName;
}

export interface ListRoutesOutput {
  routes: RouteRef[];
  nextToken?: string;
}

export interface CreateVirtualNodeInput {
  clientToken?: string;
  meshName: ResourceName;
  spec: VirtualNodeSpec;
  virtualNodeName: ResourceName;
}

export interface CreateVirtualNodeOutput {
  virtualNode?: VirtualNodeData;
}

export interface ListVirtualNodesInput {
  limit?: number;
  meshName: ResourceName;
  nextToken?: string;
}

export interface ListVirtualNodesOutput {
  virtualNodes: VirtualNodeRef[];
  nextToken?: string;
}

export interface CreateVirtualRouterInput {
  clientToken?: string;
  meshName: ResourceName;
  spec: VirtualRouterSpec;
  virtualRouterName: ResourceName;
}

export interface CreateVirtualRouterOutput {
  virtualRouter?: VirtualRouterData;
}

export interface ListVirtualRoutersInput {
  limit?: number;
  meshName: ResourceName;
  nextToken?: string;
}

export interface ListVirtualRoutersOutput {
  virtualRouters: VirtualRouterRef[];
  nextToken?: string;
}

export interface MeshNameInput {
  meshName: ResourceName;
}

export interface DeleteMeshOutput {
  mesh?: MeshData;
}

export interface DescribeMeshOutput {
  mesh?: MeshData;
}

export interface RouteNameInput {
  meshName: ResourceName;
  routeName: ResourceName;
  virtualRouterName: ResourceName;
}

export interface DeleteRouteOutput {
  route?: RouteData;
}

export interface DescribeRouteOutput {
  route?: RouteData;
}

export interface UpdateRouteInput extends RouteNameInput {
  clientToken?: string;
  spec: RouteSpec;
}

export interface UpdateRouteOutput {
  route?: RouteData;
}

export interface VirtualNodeNameInput {
  meshName: ResourceName;
  virtualNodeName: ResourceName;
}

export interface DeleteVirtualNodeOutput {
  virtualNode?: VirtualNodeData;
}

export interface DescribeVirtualNodeOutput {
  virtualNode?: VirtualNodeData;
}

export interface UpdateVirtualNodeInput extends VirtualNodeNameInput {
  clientToken?: string;
  spec: VirtualNodeSpec;
}

export interface UpdateVirtualNodeOutput {
  virtualNode?: VirtualNodeData;
}

export interface VirtualRouterNameInput {
  meshName: ResourceName;
  virtualRouterName: ResourceName;
}

export interface DeleteVirtualRouterOutput {
  virtualRouter?: VirtualRouterData;
}

export interface DescribeVirtualRouterOutput {
  virtualRouter?: VirtualRouterData;
}

export interface UpdateVirtualRouterInput extends VirtualRouterNameInput {
  clientToken?: string;
  spec: VirtualRouterSpec;
}

export interface UpdateVirtualRouterOutput {
  virtualRouter?: VirtualRouterData;
}

const P_MESHES = "/meshes";
const P_MESH = "/meshes/{meshName}";
const P_VIRTUAL_NODES = "/meshes/{meshName}/virtualNodes";
const P_VIRTUAL_NODE = "/meshes/{meshName}/virtualNodes/{virtualNodeName}";
const P_VIRTUAL_ROUTERS = "/meshes/{meshName}/virtualRouters";
const P_VIRTUAL_ROUTER = "/meshes/{meshName}/virtualRouters/{virtualRouterName}";
const P_ROUTES = "/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes";
const P_ROUTE = "/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: P_MESHES, operationId: "CreateMesh" },
  { method: "GET", path: P_MESHES, operationId: "ListMeshes" },
  { method: "PUT", path: P_ROUTES, operationId: "CreateRoute" },
  { method: "GET", path: P_ROUTES, operationId: "ListRoutes" },
  { method: "PUT", path: P_VIRTUAL_NODES, operationId: "CreateVirtualNode" },
  { method: "GET", path: P_VIRTUAL_NODES, operationId: "ListVirtualNodes" },
  { method: "PUT", path: P_VIRTUAL_ROUTERS, operationId: "CreateVirtualRouter" },
  { method: "GET", path: P_VIRTUAL_ROUTERS, operationId: "ListVirtualRouters" },
  { method: "DELETE", path: P_MESH, operationId: "DeleteMesh" },
  { method: "GET", path: P_MESH, operationId: "DescribeMesh" },
  { method: "DELETE", path: P_ROUTE, operationId: "DeleteRoute" },
  { method: "GET", path: P_ROUTE, operationId: "DescribeRoute" },
  { method: "PUT", path: P_ROUTE, operationId: "UpdateRoute" },
  { method: "DELETE", path: P_VIRTUAL_NODE, operationId: "DeleteVirtualNode" },
  { method: "GET", path: P_VIRTUAL_NODE, operationId: "DescribeVirtualNode" },
  { method: "PUT", path: P_VIRTUAL_NODE, operationId: "UpdateVirtualNode" },
  { method: "DELETE", path: P_VIRTUAL_ROUTER, operationId: "DeleteVirtualRouter" },
  { method: "GET", path: P_VIRTUAL_ROUTER, operationId: "DescribeVirtualRouter" },
  { method: "PUT", path: P_VIRTUAL_ROUTER, operationId: "UpdateVirtualRouter" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Percent-encodes path parameters and rejects missing ones. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

interface OperationInit {
  query?: Record<string, string | number | undefined>;
  body?: unknown;
}

/**
 * Client for the AWS App Mesh API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AppMeshClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppMeshClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://appmesh.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseMs = config.retryBaseMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    init: OperationInit = {},
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(path, init.query ?? {}));
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryBaseMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new AppMeshApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof AppMeshApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.retryBaseMs, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new AppMeshApiError(`Request exhausted retries for ${operationId}`, 0, undefined);
  }

  /** Creates a new service mesh. */
  createMesh(input: CreateMeshInput, options?: RequestOptions): Promise<CreateMeshOutput> {
    return this.request<CreateMeshOutput>(
      "CreateMesh",
      "PUT",
      P_MESHES,
      { body: { clientToken: input.clientToken, meshName: input.meshName } },
      options
    );
  }

  /** Returns a list of existing service meshes. */
  listMeshes(input: ListMeshesInput = {}, options?: RequestOptions): Promise<ListMeshesOutput> {
    return this.request<ListMeshesOutput>(
      "ListMeshes",
      "GET",
      P_MESHES,
      { query: { limit: input.limit, nextToken: input.nextToken } },
      options
    );
  }

  /** Creates a new route associated with a virtual router. */
  createRoute(input: CreateRouteInput, options?: RequestOptions): Promise<CreateRouteOutput> {
    const path = fillPath(P_ROUTES, {
      meshName: input.meshName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<CreateRouteOutput>(
      "CreateRoute",
      "PUT",
      path,
      { body: { clientToken: input.clientToken, routeName: input.routeName, spec: input.spec } },
      options
    );
  }

  /** Returns a list of existing routes in a service mesh. */
  listRoutes(input: ListRoutesInput, options?: RequestOptions): Promise<ListRoutesOutput> {
    const path = fillPath(P_ROUTES, {
      meshName: input.meshName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<ListRoutesOutput>(
      "ListRoutes",
      "GET",
      path,
      { query: { limit: input.limit, nextToken: input.nextToken } },
      options
    );
  }

  /** Creates a new virtual node within a service mesh. */
  createVirtualNode(
    input: CreateVirtualNodeInput,
    options?: RequestOptions
  ): Promise<CreateVirtualNodeOutput> {
    const path = fillPath(P_VIRTUAL_NODES, { meshName: input.meshName });
    return this.request<CreateVirtualNodeOutput>(
      "CreateVirtualNode",
      "PUT",
      path,
      {
        body: {
          clientToken: input.clientToken,
          spec: input.spec,
          virtualNodeName: input.virtualNodeName,
        },
      },
      options
    );
  }

  /** Returns a list of existing virtual nodes. */
  listVirtualNodes(
    input: ListVirtualNodesInput,
    options?: RequestOptions
  ): Promise<ListVirtualNodesOutput> {
    const path = fillPath(P_VIRTUAL_NODES, { meshName: input.meshName });
    return this.request<ListVirtualNodesOutput>(
      "ListVirtualNodes",
      "GET",
      path,
      { query: { limit: input.limit, nextToken: input.nextToken } },
      options
    );
  }

  /** Creates a new virtual router within a service mesh. */
  createVirtualRouter(
    input: CreateVirtualRouterInput,
    options?: RequestOptions
  ): Promise<CreateVirtualRouterOutput> {
    const path = fillPath(P_VIRTUAL_ROUTERS, { meshName: input.meshName });
    return this.request<CreateVirtualRouterOutput>(
      "CreateVirtualRouter",
      "PUT",
      path,
      {
        body: {
          clientToken: input.clientToken,
          spec: input.spec,
          virtualRouterName: input.virtualRouterName,
        },
      },
      options
    );
  }

  /** Returns a list of existing virtual routers in a service mesh. */
  listVirtualRouters(
    input: ListVirtualRoutersInput,
    options?: RequestOptions
  ): Promise<ListVirtualRoutersOutput> {
    const path = fillPath(P_VIRTUAL_ROUTERS, { meshName: input.meshName });
    return this.request<ListVirtualRoutersOutput>(
      "ListVirtualRouters",
      "GET",
      path,
      { query: { limit: input.limit, nextToken: input.nextToken } },
      options
    );
  }

  /** Deletes an existing service mesh. */
  deleteMesh(input: MeshNameInput, options?: RequestOptions): Promise<DeleteMeshOutput> {
    const path = fillPath(P_MESH, { meshName: input.meshName });
    return this.request<DeleteMeshOutput>("DeleteMesh", "DELETE", path, {}, options);
  }

  /** Describes an existing service mesh. */
  describeMesh(input: MeshNameInput, options?: RequestOptions): Promise<DescribeMeshOutput> {
    const path = fillPath(P_MESH, { meshName: input.meshName });
    return this.request<DescribeMeshOutput>("DescribeMesh", "GET", path, {}, options);
  }

  /** Deletes an existing route. */
  deleteRoute(input: RouteNameInput, options?: RequestOptions): Promise<DeleteRouteOutput> {
    const path = fillPath(P_ROUTE, {
      meshName: input.meshName,
      routeName: input.routeName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<DeleteRouteOutput>("DeleteRoute", "DELETE", path, {}, options);
  }

  /** Describes an existing route. */
  describeRoute(input: RouteNameInput, options?: RequestOptions): Promise<DescribeRouteOutput> {
    const path = fillPath(P_ROUTE, {
      meshName: input.meshName,
      routeName: input.routeName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<DescribeRouteOutput>("DescribeRoute", "GET", path, {}, options);
  }

  /** Updates an existing route. */
  updateRoute(input: UpdateRouteInput, options?: RequestOptions): Promise<UpdateRouteOutput> {
    const path = fillPath(P_ROUTE, {
      meshName: input.meshName,
      routeName: input.routeName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<UpdateRouteOutput>(
      "UpdateRoute",
      "PUT",
      path,
      { body: { clientToken: input.clientToken, spec: input.spec } },
      options
    );
  }

  /** Deletes an existing virtual node. */
  deleteVirtualNode(
    input: VirtualNodeNameInput,
    options?: RequestOptions
  ): Promise<DeleteVirtualNodeOutput> {
    const path = fillPath(P_VIRTUAL_NODE, {
      meshName: input.meshName,
      virtualNodeName: input.virtualNodeName,
    });
    return this.request<DeleteVirtualNodeOutput>("DeleteVirtualNode", "DELETE", path, {}, options);
  }

  /** Describes an existing virtual node. */
  describeVirtualNode(
    input: VirtualNodeNameInput,
    options?: RequestOptions
  ): Promise<DescribeVirtualNodeOutput> {
    const path = fillPath(P_VIRTUAL_NODE, {
      meshName: input.meshName,
      virtualNodeName: input.virtualNodeName,
    });
    return this.request<DescribeVirtualNodeOutput>(
      "DescribeVirtualNode",
      "GET",
      path,
      {},
      options
    );
  }

  /** Updates an existing virtual node. */
  updateVirtualNode(
    input: UpdateVirtualNodeInput,
    options?: RequestOptions
  ): Promise<UpdateVirtualNodeOutput> {
    const path = fillPath(P_VIRTUAL_NODE, {
      meshName: input.meshName,
      virtualNodeName: input.virtualNodeName,
    });
    return this.request<UpdateVirtualNodeOutput>(
      "UpdateVirtualNode",
      "PUT",
      path,
      { body: { clientToken: input.clientToken, spec: input.spec } },
      options
    );
  }

  /** Deletes an existing virtual router. */
  deleteVirtualRouter(
    input: VirtualRouterNameInput,
    options?: RequestOptions
  ): Promise<DeleteVirtualRouterOutput> {
    const path = fillPath(P_VIRTUAL_ROUTER, {
      meshName: input.meshName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<DeleteVirtualRouterOutput>(
      "DeleteVirtualRouter",
      "DELETE",
      path,
      {},
      options
    );
  }

  /** Describes an existing virtual router. */
  describeVirtualRouter(
    input: VirtualRouterNameInput,
    options?: RequestOptions
  ): Promise<DescribeVirtualRouterOutput> {
    const path = fillPath(P_VIRTUAL_ROUTER, {
      meshName: input.meshName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<DescribeVirtualRouterOutput>(
      "DescribeVirtualRouter",
      "GET",
      path,
      {},
      options
    );
  }

  /** Updates an existing virtual router. */
  updateVirtualRouter(
    input: UpdateVirtualRouterInput,
    options?: RequestOptions
  ): Promise<UpdateVirtualRouterOutput> {
    const path = fillPath(P_VIRTUAL_ROUTER, {
      meshName: input.meshName,
      virtualRouterName: input.virtualRouterName,
    });
    return this.request<UpdateVirtualRouterOutput>(
      "UpdateVirtualRouter",
      "PUT",
      path,
      { body: { clientToken: input.clientToken, spec: input.spec } },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppMeshClientConfig = {}): AppMeshClient {
  return new AppMeshClient(config);
}
