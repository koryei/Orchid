/**
 * Zero-dependency TypeScript SDK for the AWS App Mesh API (2019-01-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a plain REST call against
 * `https://appmesh.{region}.amazonaws.com`, signed with AWS Signature V4
 * (the `Authorization` header is supplied by the caller).
 *
 * Hostile input never reaches the wire: path parameters are validated and
 * fragment-escaped, the target origin is pinned, header names and values are
 * validated, and request bodies are deep-sanitised before serialisation.
 */
import {
  assertSafeHeader,
  assertSafePathParam,
  escapeFragment,
  isPollutingKey,
  redactSecrets,
  resolvePath,
  sanitizePayload,
  SecurityError,
} from "./security";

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

/** Base URL for the default region. */
export const DEFAULT_BASE_URL = `https://appmesh.${DEFAULT_REGION}.amazonaws.com`;

/** Value accepted for a single query parameter. */
export type QueryValue = string | number | readonly string[] | undefined;

/** Query parameters accepted by the paginated list operations. */
export interface PageQuery {
  limit?: number;
  nextToken?: string;
}

/** Query parameters shared by mesh-scoped operations. */
export interface MeshOwnerQuery {
  meshOwner?: string;
}

/** Query parameters for {@link AppMeshClient.listGatewayRoutes}. */
export interface ListGatewayRoutesQuery extends PageQuery, MeshOwnerQuery {}

/** Query parameters for {@link AppMeshClient.listRoutes}. */
export interface ListRoutesQuery extends PageQuery, MeshOwnerQuery {}

/** Query parameters for {@link AppMeshClient.listVirtualNodes}. */
export interface ListVirtualNodesQuery extends PageQuery, MeshOwnerQuery {}

/** Query parameters for {@link AppMeshClient.listVirtualRouters}. */
export interface ListVirtualRoutersQuery extends PageQuery, MeshOwnerQuery {}

/** Query parameters for {@link AppMeshClient.listVirtualGateways}. */
export interface ListVirtualGatewaysQuery extends PageQuery, MeshOwnerQuery {}

/** Query parameters for {@link AppMeshClient.listVirtualServices}. */
export interface ListVirtualServicesQuery extends PageQuery, MeshOwnerQuery {}

/** Query parameters for {@link AppMeshClient.listMeshes}. */
export interface ListMeshesQuery extends PageQuery {}

/** Query parameters for {@link AppMeshClient.listTagsForResource}. */
export interface ListTagsForResourceQuery extends PageQuery {
  resourceArn: string;
}

/** Path placeholder values, keyed by placeholder name. */
export type PathParams = Record<string, string>;

/** Request body of any write operation. */
export type JsonBody = JsonObject;

/** Response payload of any operation. */
export type JsonResult = JsonObject;

/** Tag key/value pair used by App Mesh resources. */
export interface TagRef {
  key: string;
  value: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes", operationId: "CreateGatewayRoute" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes", operationId: "ListGatewayRoutes" },
  { method: "PUT", path: "/v20190125/meshes", operationId: "CreateMesh" },
  { method: "GET", path: "/v20190125/meshes", operationId: "ListMeshes" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes", operationId: "CreateRoute" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes", operationId: "ListRoutes" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualGateways", operationId: "CreateVirtualGateway" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualGateways", operationId: "ListVirtualGateways" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualNodes", operationId: "CreateVirtualNode" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualNodes", operationId: "ListVirtualNodes" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualRouters", operationId: "CreateVirtualRouter" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualRouters", operationId: "ListVirtualRouters" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualServices", operationId: "CreateVirtualService" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualServices", operationId: "ListVirtualServices" },
  { method: "DELETE", path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}", operationId: "DeleteGatewayRoute" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}", operationId: "DescribeGatewayRoute" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualGateway/{virtualGatewayName}/gatewayRoutes/{gatewayRouteName}", operationId: "UpdateGatewayRoute" },
  { method: "DELETE", path: "/v20190125/meshes/{meshName}", operationId: "DeleteMesh" },
  { method: "GET", path: "/v20190125/meshes/{meshName}", operationId: "DescribeMesh" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}", operationId: "UpdateMesh" },
  { method: "DELETE", path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}", operationId: "DeleteRoute" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}", operationId: "DescribeRoute" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualRouter/{virtualRouterName}/routes/{routeName}", operationId: "UpdateRoute" },
  { method: "DELETE", path: "/v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}", operationId: "DeleteVirtualGateway" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}", operationId: "DescribeVirtualGateway" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualGateways/{virtualGatewayName}", operationId: "UpdateVirtualGateway" },
  { method: "DELETE", path: "/v20190125/meshes/{meshName}/virtualNodes/{virtualNodeName}", operationId: "DeleteVirtualNode" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualNodes/{virtualNodeName}", operationId: "DescribeVirtualNode" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualNodes/{virtualNodeName}", operationId: "UpdateVirtualNode" },
  { method: "DELETE", path: "/v20190125/meshes/{meshName}/virtualRouters/{virtualRouterName}", operationId: "DeleteVirtualRouter" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualRouters/{virtualRouterName}", operationId: "DescribeVirtualRouter" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualRouters/{virtualRouterName}", operationId: "UpdateVirtualRouter" },
  { method: "DELETE", path: "/v20190125/meshes/{meshName}/virtualServices/{virtualServiceName}", operationId: "DeleteVirtualService" },
  { method: "GET", path: "/v20190125/meshes/{meshName}/virtualServices/{virtualServiceName}", operationId: "DescribeVirtualService" },
  { method: "PUT", path: "/v20190125/meshes/{meshName}/virtualServices/{virtualServiceName}", operationId: "UpdateVirtualService" },
  { method: "GET", path: "/v20190125/tags#resourceArn", operationId: "ListTagsForResource" },
  { method: "PUT", path: "/v20190125/tag#resourceArn", operationId: "TagResource" },
  { method: "PUT", path: "/v20190125/untag#resourceArn", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 * A `#` in a value is escaped so it cannot start a fragment.
 *
 * @throws Error when a placeholder has no matching value.
 * @throws SecurityError when a value would escape its segment.
 */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertSafePathParam(value);
    return escapeFragment(encodeURIComponent(value));
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped, prototype-pollution keys are ignored, and values
 * carrying control characters are refused.
 */
export function appendQuery(path: string, params: object): string {
  const entries: Array<[string, string]> = [];
  const source = params as Record<string, QueryValue>;
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || value === "" || isPollutingKey(key)) {
      continue;
    }
    const values = Array.isArray(value) ? value : [String(value)];
    for (const item of values) {
      if (/[\r\n\u0000]/.test(item)) {
        throw new SecurityError("query-injection", `Refusing a control character in ${key}`);
      }
      entries.push([key, item]);
    }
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

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws SecurityError when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  return resolvePath(baseUrl, path);
}

/** Parses a response body, redacting control characters out of plain text. */
function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return redactSecrets(text);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS App Mesh API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, hostile
 * input refusal) live in one place so each endpoint method stays a thin,
 * typed wrapper.
 */
export class AppMeshClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppMeshClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://appmesh.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolvePath(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const external = options?.signal ?? this.signal;
    const overrides = Object.entries(options?.headers ?? {});
    for (const [name, value] of overrides) {
      assertSafeHeader(name, value);
    }
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.defaultHeaders)) {
          assertSafeHeader(name, value);
          headers.set(name, value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [name, value] of overrides) {
          headers.set(name, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AppMeshApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AppMeshApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private send<T>(
    method: string,
    template: string,
    params: PathParams,
    body: JsonObject | undefined,
    query: object = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Creates a gateway route. */
  createGatewayRoute(
    meshName: string,
    virtualGatewayName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[0].path, { meshName, virtualGatewayName }, body, query, options);
  }

  /** Returns a list of existing gateway routes that are associated to a virtual gateway. */
  listGatewayRoutes(
    meshName: string,
    virtualGatewayName: string,
    query: ListGatewayRoutesQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[1].path, { meshName, virtualGatewayName }, undefined, query, options);
  }

  /** Creates a service mesh. */
  createMesh(body: JsonBody, options?: RequestOptions): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[2].path, {}, body, {}, options);
  }

  /** Returns a list of existing service meshes. */
  listMeshes(query: ListMeshesQuery = {}, options?: RequestOptions): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[3].path, {}, undefined, query, options);
  }

  /** Creates a route that is associated with a virtual router. */
  createRoute(
    meshName: string,
    virtualRouterName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[4].path, { meshName, virtualRouterName }, body, query, options);
  }

  /** Returns a list of existing routes in a service mesh. */
  listRoutes(
    meshName: string,
    virtualRouterName: string,
    query: ListRoutesQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[5].path, { meshName, virtualRouterName }, undefined, query, options);
  }

  /** Creates a virtual gateway. */
  createVirtualGateway(
    meshName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[6].path, { meshName }, body, query, options);
  }

  /** Returns a list of existing virtual gateways in a service mesh. */
  listVirtualGateways(
    meshName: string,
    query: ListVirtualGatewaysQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[7].path, { meshName }, undefined, query, options);
  }

  /** Creates a virtual node within a service mesh. */
  createVirtualNode(
    meshName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[8].path, { meshName }, body, query, options);
  }

  /** Returns a list of existing virtual nodes. */
  listVirtualNodes(
    meshName: string,
    query: ListVirtualNodesQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[9].path, { meshName }, undefined, query, options);
  }

  /** Creates a virtual router within a service mesh. */
  createVirtualRouter(
    meshName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[10].path, { meshName }, body, query, options);
  }

  /** Returns a list of existing virtual routers in a service mesh. */
  listVirtualRouters(
    meshName: string,
    query: ListVirtualRoutersQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[11].path, { meshName }, undefined, query, options);
  }

  /** Creates a virtual service within a service mesh. */
  createVirtualService(
    meshName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[12].path, { meshName }, body, query, options);
  }

  /** Returns a list of existing virtual services in a service mesh. */
  listVirtualServices(
    meshName: string,
    query: ListVirtualServicesQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[13].path, { meshName }, undefined, query, options);
  }

  /** Deletes an existing gateway route. */
  deleteGatewayRoute(
    meshName: string,
    virtualGatewayName: string,
    gatewayRouteName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "DELETE",
      SDK_ENDPOINTS[14].path,
      { meshName, virtualGatewayName, gatewayRouteName },
      undefined,
      query,
      options
    );
  }

  /** Describes an existing gateway route. */
  describeGatewayRoute(
    meshName: string,
    virtualGatewayName: string,
    gatewayRouteName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "GET",
      SDK_ENDPOINTS[15].path,
      { meshName, virtualGatewayName, gatewayRouteName },
      undefined,
      query,
      options
    );
  }

  /** Updates an existing gateway route that is associated to a specified virtual gateway. */
  updateGatewayRoute(
    meshName: string,
    virtualGatewayName: string,
    gatewayRouteName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "PUT",
      SDK_ENDPOINTS[16].path,
      { meshName, virtualGatewayName, gatewayRouteName },
      body,
      query,
      options
    );
  }

  /** Deletes an existing service mesh. */
  deleteMesh(meshName: string, options?: RequestOptions): Promise<JsonResult> {
    return this.send("DELETE", SDK_ENDPOINTS[17].path, { meshName }, undefined, {}, options);
  }

  /** Describes an existing service mesh. */
  describeMesh(
    meshName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send("GET", SDK_ENDPOINTS[18].path, { meshName }, undefined, query, options);
  }

  /** Updates an existing service mesh. */
  updateMesh(meshName: string, body: JsonBody, options?: RequestOptions): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[19].path, { meshName }, body, {}, options);
  }

  /** Deletes an existing route. */
  deleteRoute(
    meshName: string,
    virtualRouterName: string,
    routeName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "DELETE",
      SDK_ENDPOINTS[20].path,
      { meshName, virtualRouterName, routeName },
      undefined,
      query,
      options
    );
  }

  /** Describes an existing route. */
  describeRoute(
    meshName: string,
    virtualRouterName: string,
    routeName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "GET",
      SDK_ENDPOINTS[21].path,
      { meshName, virtualRouterName, routeName },
      undefined,
      query,
      options
    );
  }

  /** Updates an existing route for a specified service mesh and virtual router. */
  updateRoute(
    meshName: string,
    virtualRouterName: string,
    routeName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "PUT",
      SDK_ENDPOINTS[22].path,
      { meshName, virtualRouterName, routeName },
      body,
      query,
      options
    );
  }

  /** Deletes an existing virtual gateway. */
  deleteVirtualGateway(
    meshName: string,
    virtualGatewayName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "DELETE",
      SDK_ENDPOINTS[23].path,
      { meshName, virtualGatewayName },
      undefined,
      query,
      options
    );
  }

  /** Describes an existing virtual gateway. */
  describeVirtualGateway(
    meshName: string,
    virtualGatewayName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "GET",
      SDK_ENDPOINTS[24].path,
      { meshName, virtualGatewayName },
      undefined,
      query,
      options
    );
  }

  /** Updates an existing virtual gateway in a specified service mesh. */
  updateVirtualGateway(
    meshName: string,
    virtualGatewayName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "PUT",
      SDK_ENDPOINTS[25].path,
      { meshName, virtualGatewayName },
      body,
      query,
      options
    );
  }

  /** Deletes an existing virtual node. */
  deleteVirtualNode(
    meshName: string,
    virtualNodeName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "DELETE",
      SDK_ENDPOINTS[26].path,
      { meshName, virtualNodeName },
      undefined,
      query,
      options
    );
  }

  /** Describes an existing virtual node. */
  describeVirtualNode(
    meshName: string,
    virtualNodeName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "GET",
      SDK_ENDPOINTS[27].path,
      { meshName, virtualNodeName },
      undefined,
      query,
      options
    );
  }

  /** Updates an existing virtual node in a specified service mesh. */
  updateVirtualNode(
    meshName: string,
    virtualNodeName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "PUT",
      SDK_ENDPOINTS[28].path,
      { meshName, virtualNodeName },
      body,
      query,
      options
    );
  }

  /** Deletes an existing virtual router. */
  deleteVirtualRouter(
    meshName: string,
    virtualRouterName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "DELETE",
      SDK_ENDPOINTS[29].path,
      { meshName, virtualRouterName },
      undefined,
      query,
      options
    );
  }

  /** Describes an existing virtual router. */
  describeVirtualRouter(
    meshName: string,
    virtualRouterName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "GET",
      SDK_ENDPOINTS[30].path,
      { meshName, virtualRouterName },
      undefined,
      query,
      options
    );
  }

  /** Updates an existing virtual router in a specified service mesh. */
  updateVirtualRouter(
    meshName: string,
    virtualRouterName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "PUT",
      SDK_ENDPOINTS[31].path,
      { meshName, virtualRouterName },
      body,
      query,
      options
    );
  }

  /** Deletes an existing virtual service. */
  deleteVirtualService(
    meshName: string,
    virtualServiceName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "DELETE",
      SDK_ENDPOINTS[32].path,
      { meshName, virtualServiceName },
      undefined,
      query,
      options
    );
  }

  /** Describes an existing virtual service. */
  describeVirtualService(
    meshName: string,
    virtualServiceName: string,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "GET",
      SDK_ENDPOINTS[33].path,
      { meshName, virtualServiceName },
      undefined,
      query,
      options
    );
  }

  /** Updates an existing virtual service in a specified service mesh. */
  updateVirtualService(
    meshName: string,
    virtualServiceName: string,
    body: JsonBody,
    query: MeshOwnerQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    return this.send(
      "PUT",
      SDK_ENDPOINTS[34].path,
      { meshName, virtualServiceName },
      body,
      query,
      options
    );
  }

  /** Lists the tags for an App Mesh resource. */
  listTagsForResource(
    resourceArn: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonResult> {
    const search: ListTagsForResourceQuery = { resourceArn };
    if (query.limit !== undefined) {
      search.limit = query.limit;
    }
    if (query.nextToken !== undefined) {
      search.nextToken = query.nextToken;
    }
    return this.send("GET", SDK_ENDPOINTS[35].path, {}, undefined, search, options);
  }

  /** Associates the specified tags to a resource with the specified `resourceArn`. */
  tagResource(resourceArn: string, body: JsonBody, options?: RequestOptions): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[36].path, {}, body, { resourceArn }, options);
  }

  /** Deletes specified tags from a resource. */
  untagResource(resourceArn: string, body: JsonBody, options?: RequestOptions): Promise<JsonResult> {
    return this.send("PUT", SDK_ENDPOINTS[37].path, {}, body, { resourceArn }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppMeshClientConfig = {}): AppMeshClient {
  return new AppMeshClient(config);
}
