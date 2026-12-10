/**
 * Zero-dependency TypeScript SDK for AWS Migration Hub Refactor Spaces.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every (method, path) pair in
 * `specs/valid/apisguru-apis-amazonaws.com-migration-hub-refactor-spaces-2021-10-26-openapi.json`
 * is exposed as a typed method and declared in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Per-call transport knobs. */
export interface RequestParams {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: Record<string, unknown>;
  body?: unknown;
  options?: RequestOptions;
}

/** Configuration for {@link RefactorSpacesClient}. */
export interface RefactorSpacesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RefactorSpacesApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RefactorSpacesApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "refactor-spaces";
export const DEFAULT_BASE_URL = `https://refactor-spaces.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of an environment (`env-` prefixed). */
export type EnvironmentId = string;
/** Identifier of an application (`app-` prefixed). */
export type ApplicationId = string;
/** Identifier of a service (`svc-` prefixed). */
export type ServiceId = string;
/** Identifier of a route (`rte-` prefixed). */
export type RouteId = string;
/** Amazon Resource Name of a resource. */
export type ResourceArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** A key-value tag. */
export interface Tag {
  Key: string;
  Value: string;
}
/** Activation state of a route. */
export type RouteActivationState = "ACTIVE" | "INACTIVE";
/** Kind of a route. */
export type RouteType = "DEFAULT" | "URI_PATH";
/** Endpoint type of a service. */
export type ServiceEndpointType = "LAMBDA" | "URL";
/** Network fabric type of an environment. */
export type NetworkFabricType = "TRANSIT_GATEWAY" | "NONE";
/** HTTP verbs accepted by a URI path route. */
export type HttpMethod = "DELETE" | "GET" | "HEAD" | "OPTIONS" | "PATCH" | "POST" | "PUT";

/** Error details attached to a resource by the service. */
export interface ErrorResponse {
  AccountId?: string;
  AdditionalDetails?: Record<string, string>;
  Code?: string;
  Message?: string;
  ResourceIdentifier?: string;
  ResourceType?: string;
}

/** API Gateway proxy configuration for an application. */
export interface ApiGatewayProxyInput {
  EndpointType?: "REGIONAL" | "PRIVATE";
  StageName?: string;
}

/** API Gateway proxy configuration returned for an application. */
export interface ApiGatewayProxyConfig {
  ApiGatewayId?: string;
  EndpointType?: "REGIONAL" | "PRIVATE";
  NlbArn?: string;
  NlbName?: string;
  ProxyUrl?: string;
  StageName?: string;
  VpcLinkId?: string;
}

/** Lambda endpoint input for a service. */
export interface LambdaEndpointInput {
  Arn: string;
}

/** URL endpoint input for a service. */
export interface UrlEndpointInput {
  HealthUrl?: string;
  Url: string;
}

/** Default route input. */
export interface DefaultRouteInput {
  ActivationState?: RouteActivationState;
}

/** URI path route input. */
export interface UriPathRouteInput {
  ActivationState: RouteActivationState;
  AppendSourcePath?: boolean;
  IncludeChildPaths?: boolean;
  Methods?: HttpMethod[];
  SourcePath: string;
}

export interface CreateApplicationRequest {
  ApiGatewayProxy?: ApiGatewayProxyInput;
  ClientToken?: string;
  Name: string;
  ProxyType: "API_GATEWAY";
  Tags?: TagMap;
  VpcId: string;
}

export interface CreateEnvironmentRequest {
  ClientToken?: string;
  Description?: string;
  Name: string;
  NetworkFabricType: NetworkFabricType;
  Tags?: TagMap;
}

export interface CreateRouteRequest {
  ClientToken?: string;
  DefaultRoute?: DefaultRouteInput;
  RouteType: RouteType;
  ServiceIdentifier: ServiceId;
  Tags?: TagMap;
  UriPathRoute?: UriPathRouteInput;
}

export interface CreateServiceRequest {
  ClientToken?: string;
  Description?: string;
  EndpointType: ServiceEndpointType;
  LambdaEndpoint?: LambdaEndpointInput;
  Name: string;
  Tags?: TagMap;
  UrlEndpoint?: UrlEndpointInput;
  VpcId?: string;
}

export interface UpdateRouteRequest {
  ActivationState: RouteActivationState;
}

export interface PutResourcePolicyRequest {
  Policy: string;
  ResourceArn: ResourceArn;
}

export interface TagResourceRequest {
  Tags: TagMap;
}

export interface ListApplicationsParams {
  EnvironmentIdentifier: EnvironmentId;
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string;
  NextToken?: string;
}

export interface ListEnvironmentsParams {
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string;
  NextToken?: string;
}

export interface ListRoutesParams {
  ApplicationIdentifier: ApplicationId;
  EnvironmentIdentifier: EnvironmentId;
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string;
  NextToken?: string;
}

export interface ListServicesParams {
  ApplicationIdentifier: ApplicationId;
  EnvironmentIdentifier: EnvironmentId;
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string;
  NextToken?: string;
}

export interface ListEnvironmentVpcsParams {
  EnvironmentIdentifier: EnvironmentId;
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string;
  NextToken?: string;
}

export interface UntagResourceParams {
  ResourceArn: ResourceArn;
  tagKeys: string[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/environments/{EnvironmentIdentifier}/applications", operationId: "CreateApplication" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}/applications", operationId: "ListApplications" },
  { method: "POST", path: "/environments", operationId: "CreateEnvironment" },
  { method: "GET", path: "/environments", operationId: "ListEnvironments" },
  { method: "POST", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes", operationId: "CreateRoute" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes", operationId: "ListRoutes" },
  { method: "POST", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services", operationId: "CreateService" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services", operationId: "ListServices" },
  { method: "DELETE", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}", operationId: "DeleteApplication" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}", operationId: "GetApplication" },
  { method: "DELETE", path: "/environments/{EnvironmentIdentifier}", operationId: "DeleteEnvironment" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}", operationId: "GetEnvironment" },
  { method: "DELETE", path: "/resourcepolicy/{Identifier}", operationId: "DeleteResourcePolicy" },
  { method: "GET", path: "/resourcepolicy/{Identifier}", operationId: "GetResourcePolicy" },
  { method: "DELETE", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}", operationId: "DeleteRoute" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}", operationId: "GetRoute" },
  { method: "PATCH", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}", operationId: "UpdateRoute" },
  { method: "DELETE", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}", operationId: "DeleteService" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}", operationId: "GetService" },
  { method: "GET", path: "/environments/{EnvironmentIdentifier}/vpcs", operationId: "ListEnvironmentVpcs" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "PUT", path: "/resourcepolicy", operationId: "PutResourcePolicy" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS Migration Hub Refactor Spaces.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RefactorSpacesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RefactorSpacesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://refactor-spaces.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** The base URL every request is resolved against. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(operationId: string, method: string, path: string, params: RequestParams = {}): Promise<T> {
    const filled = fillPath(path, params.pathParams ?? {});
    const withQuery = appendQuery(filled, params.query ?? {});
    const url = this.buildUrl(withQuery);
    const payload = params.body === undefined ? undefined : JSON.stringify(params.body);
    const external = params.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(params.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new RefactorSpacesApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RefactorSpacesApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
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

  /** Creates an application in an environment. */
  createApplication(
    environmentIdentifier: EnvironmentId,
    body: CreateApplicationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("CreateApplication", "POST", "/environments/{EnvironmentIdentifier}/applications", {
      pathParams: { EnvironmentIdentifier: environmentIdentifier },
      body,
      options,
    });
  }

  /** Lists the applications in an environment. */
  listApplications(params: ListApplicationsParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListApplications", "GET", "/environments/{EnvironmentIdentifier}/applications", {
      pathParams: { EnvironmentIdentifier: params.EnvironmentIdentifier },
      query: {
        maxResults: params.maxResults,
        nextToken: params.nextToken,
        MaxResults: params.MaxResults,
        NextToken: params.NextToken,
      },
      options,
    });
  }

  /** Creates an environment. */
  createEnvironment(body: CreateEnvironmentRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateEnvironment", "POST", "/environments", { body, options });
  }

  /** Lists environments owned by or shared with the caller. */
  listEnvironments(params: ListEnvironmentsParams = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListEnvironments", "GET", "/environments", {
      query: {
        maxResults: params.maxResults,
        nextToken: params.nextToken,
        MaxResults: params.MaxResults,
        NextToken: params.NextToken,
      },
      options,
    });
  }

  /** Creates a route in an application. */
  createRoute(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    body: CreateRouteRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateRoute",
      "POST",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes",
      {
        pathParams: { EnvironmentIdentifier: environmentIdentifier, ApplicationIdentifier: applicationIdentifier },
        body,
        options,
      }
    );
  }

  /** Lists the routes in an application. */
  listRoutes(params: ListRoutesParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ListRoutes",
      "GET",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes",
      {
        pathParams: {
          EnvironmentIdentifier: params.EnvironmentIdentifier,
          ApplicationIdentifier: params.ApplicationIdentifier,
        },
        query: {
          maxResults: params.maxResults,
          nextToken: params.nextToken,
          MaxResults: params.MaxResults,
          NextToken: params.NextToken,
        },
        options,
      }
    );
  }

  /** Creates a service in an application. */
  createService(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    body: CreateServiceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateService",
      "POST",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services",
      {
        pathParams: { EnvironmentIdentifier: environmentIdentifier, ApplicationIdentifier: applicationIdentifier },
        body,
        options,
      }
    );
  }

  /** Lists the services in an application. */
  listServices(params: ListServicesParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ListServices",
      "GET",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services",
      {
        pathParams: {
          EnvironmentIdentifier: params.EnvironmentIdentifier,
          ApplicationIdentifier: params.ApplicationIdentifier,
        },
        query: {
          maxResults: params.maxResults,
          nextToken: params.nextToken,
          MaxResults: params.MaxResults,
          NextToken: params.NextToken,
        },
        options,
      }
    );
  }

  /** Deletes an application. */
  deleteApplication(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteApplication",
      "DELETE",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}",
      {
        pathParams: { EnvironmentIdentifier: environmentIdentifier, ApplicationIdentifier: applicationIdentifier },
        options,
      }
    );
  }

  /** Gets an application. */
  getApplication(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetApplication",
      "GET",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}",
      {
        pathParams: { EnvironmentIdentifier: environmentIdentifier, ApplicationIdentifier: applicationIdentifier },
        options,
      }
    );
  }

  /** Deletes an environment. */
  deleteEnvironment(environmentIdentifier: EnvironmentId, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteEnvironment", "DELETE", "/environments/{EnvironmentIdentifier}", {
      pathParams: { EnvironmentIdentifier: environmentIdentifier },
      options,
    });
  }

  /** Gets an environment. */
  getEnvironment(environmentIdentifier: EnvironmentId, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetEnvironment", "GET", "/environments/{EnvironmentIdentifier}", {
      pathParams: { EnvironmentIdentifier: environmentIdentifier },
      options,
    });
  }

  /** Deletes the resource policy of a resource. */
  deleteResourcePolicy(identifier: ResourceArn, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteResourcePolicy", "DELETE", "/resourcepolicy/{Identifier}", {
      pathParams: { Identifier: identifier },
      options,
    });
  }

  /** Gets the resource policy of a resource. */
  getResourcePolicy(identifier: ResourceArn, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetResourcePolicy", "GET", "/resourcepolicy/{Identifier}", {
      pathParams: { Identifier: identifier },
      options,
    });
  }

  /** Deletes a route. */
  deleteRoute(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    routeIdentifier: RouteId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteRoute",
      "DELETE",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}",
      {
        pathParams: {
          EnvironmentIdentifier: environmentIdentifier,
          ApplicationIdentifier: applicationIdentifier,
          RouteIdentifier: routeIdentifier,
        },
        options,
      }
    );
  }

  /** Gets a route. */
  getRoute(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    routeIdentifier: RouteId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetRoute",
      "GET",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}",
      {
        pathParams: {
          EnvironmentIdentifier: environmentIdentifier,
          ApplicationIdentifier: applicationIdentifier,
          RouteIdentifier: routeIdentifier,
        },
        options,
      }
    );
  }

  /** Updates the activation state of a route. */
  updateRoute(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    routeIdentifier: RouteId,
    body: UpdateRouteRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateRoute",
      "PATCH",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}",
      {
        pathParams: {
          EnvironmentIdentifier: environmentIdentifier,
          ApplicationIdentifier: applicationIdentifier,
          RouteIdentifier: routeIdentifier,
        },
        body,
        options,
      }
    );
  }

  /** Deletes a service. */
  deleteService(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    serviceIdentifier: ServiceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteService",
      "DELETE",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}",
      {
        pathParams: {
          EnvironmentIdentifier: environmentIdentifier,
          ApplicationIdentifier: applicationIdentifier,
          ServiceIdentifier: serviceIdentifier,
        },
        options,
      }
    );
  }

  /** Gets a service. */
  getService(
    environmentIdentifier: EnvironmentId,
    applicationIdentifier: ApplicationId,
    serviceIdentifier: ServiceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetService",
      "GET",
      "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}",
      {
        pathParams: {
          EnvironmentIdentifier: environmentIdentifier,
          ApplicationIdentifier: applicationIdentifier,
          ServiceIdentifier: serviceIdentifier,
        },
        options,
      }
    );
  }

  /** Lists the service VPCs that are part of an environment. */
  listEnvironmentVpcs(params: ListEnvironmentVpcsParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListEnvironmentVpcs", "GET", "/environments/{EnvironmentIdentifier}/vpcs", {
      pathParams: { EnvironmentIdentifier: params.EnvironmentIdentifier },
      query: {
        maxResults: params.maxResults,
        nextToken: params.nextToken,
        MaxResults: params.MaxResults,
        NextToken: params.NextToken,
      },
      options,
    });
  }

  /** Lists the tags of a resource. */
  listTagsForResource(resourceArn: ResourceArn, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListTagsForResource", "GET", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: resourceArn },
      options,
    });
  }

  /** Adds to or modifies the tags of a resource. */
  tagResource(resourceArn: ResourceArn, body: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("TagResource", "POST", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: resourceArn },
      body,
      options,
    });
  }

  /** Attaches a resource-based permission policy to an environment. */
  putResourcePolicy(body: PutResourcePolicyRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PutResourcePolicy", "PUT", "/resourcepolicy", { body, options });
  }

  /** Removes tags from a resource. */
  untagResource(params: UntagResourceParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UntagResource", "DELETE", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: params.ResourceArn },
      query: { tagKeys: params.tagKeys },
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RefactorSpacesClientConfig = {}): RefactorSpacesClient {
  return new RefactorSpacesClient(config);
}
