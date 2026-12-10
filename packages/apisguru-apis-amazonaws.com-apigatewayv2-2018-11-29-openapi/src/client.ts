/**
 * Zero-dependency TypeScript SDK for the Amazon API Gateway V2 API
 * (2018-11-29).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryValue } from "./url";

/** Loose JSON object shape used for free-form payloads and responses. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Pagination parameters shared by every collection operation. */
export interface PageQuery {
  maxResults?: string;
  nextToken?: string;
}

/** Paginated collection envelope returned by list operations. */
export interface CollectionResponse<T = JsonObject> extends JsonObject {
  Items?: T[];
  NextToken?: string;
}

/** Tag collection returned by the tags operations. */
export interface TagsResponse extends JsonObject {
  Tags?: Record<string, string>;
}

/** Model template returned by GetModelTemplate. */
export interface TemplateResponse extends JsonObject {
  Value?: string;
}

/** Configuration for {@link ApiGatewayV2Client}. */
export interface ApiGatewayV2ClientConfig {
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
export class ApiGatewayV2Error extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiGatewayV2Error";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://apigateway.${DEFAULT_REGION}.amazonaws.com`;

/** API protocol type. */
export type ProtocolType = "WEBSOCKET" | "HTTP";
/** Integration type of an integration. */
export type IntegrationType = "AWS" | "HTTP" | "MOCK" | "HTTP_PROXY" | "AWS_PROXY";
/** Network connection type for private integrations. */
export type ConnectionType = "INTERNET" | "VPC_LINK";
/** Response payload content handling strategy. */
export type ContentHandlingStrategy = "CONVERT_TO_BINARY" | "CONVERT_TO_TEXT";
/** Pass-through behaviour for integration responses. */
export type PassthroughBehavior = "WHEN_NO_MATCH" | "NEVER" | "WHEN_NO_TEMPLATES";
/** Route authorization type. */
export type AuthorizationType = "NONE" | "AWS_IAM" | "CUSTOM" | "JWT";
/** Authorizer type. */
export type AuthorizerType = "REQUEST" | "JWT";
/** Logging level of a stage route. */
export type LoggingLevel = "ERROR" | "INFO" | "OFF";

/** Request body of CreateApi. */
export interface CreateApiRequest extends JsonObject {
  name: string;
  protocolType: ProtocolType;
}

/** Request body of ImportApi and ReimportApi. */
export interface ImportApiRequest extends JsonObject {
  body: string;
}

/** Request body of CreateApiMapping. */
export interface CreateApiMappingRequest extends JsonObject {
  apiId: string;
  stage: string;
}

/** Request body of UpdateApiMapping. */
export interface UpdateApiMappingRequest extends JsonObject {
  apiId: string;
}

/** Request body of CreateAuthorizer. */
export interface CreateAuthorizerRequest extends JsonObject {
  authorizerType: AuthorizerType;
  identitySource: string[];
  name: string;
}

/** Request body of CreateIntegration. */
export interface CreateIntegrationRequest extends JsonObject {
  integrationType: IntegrationType;
}

/** Request body of CreateIntegrationResponse. */
export interface CreateIntegrationResponseRequest extends JsonObject {
  integrationResponseKey: string;
}

/** Request body of CreateModel. */
export interface CreateModelRequest extends JsonObject {
  name: string;
  schema: string;
}

/** Request body of CreateRoute. */
export interface CreateRouteRequest extends JsonObject {
  routeKey: string;
}

/** Request body of CreateRouteResponse. */
export interface CreateRouteResponseRequest extends JsonObject {
  routeResponseKey: string;
}

/** Request body of CreateStage. */
export interface CreateStageRequest extends JsonObject {
  stageName: string;
}

/** Request body of CreateDomainName. */
export interface CreateDomainNameRequest extends JsonObject {
  domainName: string;
}

/** Request body of CreateVpcLink. */
export interface CreateVpcLinkRequest extends JsonObject {
  name: string;
  subnetIds: string[];
}

/** Request body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  tags?: Record<string, string>;
}

/** Query parameters of ExportApi. */
export interface ExportApiQuery {
  outputType: string;
  exportVersion?: string;
  includeExtensions?: boolean;
  stageName?: string;
}

/** Query parameters of ImportApi and ReimportApi. */
export interface ImportApiQuery {
  basepath?: string;
  failOnWarnings?: boolean;
}

/** Request body of UpdateApi. */
export type UpdateApiRequest = JsonObject;
/** Request body of UpdateAuthorizer. */
export type UpdateAuthorizerRequest = JsonObject;
/** Request body of UpdateDeployment. */
export type UpdateDeploymentRequest = JsonObject;
/** Request body of UpdateDomainName. */
export type UpdateDomainNameRequest = JsonObject;
/** Request body of UpdateIntegration. */
export type UpdateIntegrationRequest = JsonObject;
/** Request body of UpdateIntegrationResponse. */
export type UpdateIntegrationResponseRequest = JsonObject;
/** Request body of UpdateModel. */
export type UpdateModelRequest = JsonObject;
/** Request body of UpdateRoute. */
export type UpdateRouteRequest = JsonObject;
/** Request body of UpdateRouteResponse. */
export type UpdateRouteResponseRequest = JsonObject;
/** Request body of UpdateStage. */
export type UpdateStageRequest = JsonObject;
/** Request body of UpdateVpcLink. */
export type UpdateVpcLinkRequest = JsonObject;
/** Request body of CreateDeployment. */
export type CreateDeploymentRequest = JsonObject;

/** Every (method, path) pair exposed by this SDK, in OpenAPI order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v2/apis", operationId: "CreateApi" },
  { method: "GET", path: "/v2/apis", operationId: "GetApis" },
  { method: "PUT", path: "/v2/apis", operationId: "ImportApi" },
  { method: "POST", path: "/v2/domainnames/{domainName}/apimappings", operationId: "CreateApiMapping" },
  { method: "GET", path: "/v2/domainnames/{domainName}/apimappings", operationId: "GetApiMappings" },
  { method: "POST", path: "/v2/apis/{apiId}/authorizers", operationId: "CreateAuthorizer" },
  { method: "GET", path: "/v2/apis/{apiId}/authorizers", operationId: "GetAuthorizers" },
  { method: "POST", path: "/v2/apis/{apiId}/deployments", operationId: "CreateDeployment" },
  { method: "GET", path: "/v2/apis/{apiId}/deployments", operationId: "GetDeployments" },
  { method: "POST", path: "/v2/domainnames", operationId: "CreateDomainName" },
  { method: "GET", path: "/v2/domainnames", operationId: "GetDomainNames" },
  { method: "POST", path: "/v2/apis/{apiId}/integrations", operationId: "CreateIntegration" },
  { method: "GET", path: "/v2/apis/{apiId}/integrations", operationId: "GetIntegrations" },
  {
    method: "POST",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses",
    operationId: "CreateIntegrationResponse",
  },
  {
    method: "GET",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses",
    operationId: "GetIntegrationResponses",
  },
  { method: "POST", path: "/v2/apis/{apiId}/models", operationId: "CreateModel" },
  { method: "GET", path: "/v2/apis/{apiId}/models", operationId: "GetModels" },
  { method: "POST", path: "/v2/apis/{apiId}/routes", operationId: "CreateRoute" },
  { method: "GET", path: "/v2/apis/{apiId}/routes", operationId: "GetRoutes" },
  {
    method: "POST",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses",
    operationId: "CreateRouteResponse",
  },
  {
    method: "GET",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses",
    operationId: "GetRouteResponses",
  },
  { method: "POST", path: "/v2/apis/{apiId}/stages", operationId: "CreateStage" },
  { method: "GET", path: "/v2/apis/{apiId}/stages", operationId: "GetStages" },
  { method: "POST", path: "/v2/vpclinks", operationId: "CreateVpcLink" },
  { method: "GET", path: "/v2/vpclinks", operationId: "GetVpcLinks" },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}/accesslogsettings",
    operationId: "DeleteAccessLogSettings",
  },
  { method: "DELETE", path: "/v2/apis/{apiId}", operationId: "DeleteApi" },
  { method: "GET", path: "/v2/apis/{apiId}", operationId: "GetApi" },
  { method: "PUT", path: "/v2/apis/{apiId}", operationId: "ReimportApi" },
  { method: "PATCH", path: "/v2/apis/{apiId}", operationId: "UpdateApi" },
  {
    method: "DELETE",
    path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
    operationId: "DeleteApiMapping",
  },
  {
    method: "GET",
    path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
    operationId: "GetApiMapping",
  },
  {
    method: "PATCH",
    path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
    operationId: "UpdateApiMapping",
  },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
    operationId: "DeleteAuthorizer",
  },
  { method: "GET", path: "/v2/apis/{apiId}/authorizers/{authorizerId}", operationId: "GetAuthorizer" },
  {
    method: "PATCH",
    path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
    operationId: "UpdateAuthorizer",
  },
  { method: "DELETE", path: "/v2/apis/{apiId}/cors", operationId: "DeleteCorsConfiguration" },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/deployments/{deploymentId}",
    operationId: "DeleteDeployment",
  },
  { method: "GET", path: "/v2/apis/{apiId}/deployments/{deploymentId}", operationId: "GetDeployment" },
  {
    method: "PATCH",
    path: "/v2/apis/{apiId}/deployments/{deploymentId}",
    operationId: "UpdateDeployment",
  },
  { method: "DELETE", path: "/v2/domainnames/{domainName}", operationId: "DeleteDomainName" },
  { method: "GET", path: "/v2/domainnames/{domainName}", operationId: "GetDomainName" },
  { method: "PATCH", path: "/v2/domainnames/{domainName}", operationId: "UpdateDomainName" },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/integrations/{integrationId}",
    operationId: "DeleteIntegration",
  },
  {
    method: "GET",
    path: "/v2/apis/{apiId}/integrations/{integrationId}",
    operationId: "GetIntegration",
  },
  {
    method: "PATCH",
    path: "/v2/apis/{apiId}/integrations/{integrationId}",
    operationId: "UpdateIntegration",
  },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
    operationId: "DeleteIntegrationResponse",
  },
  {
    method: "GET",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
    operationId: "GetIntegrationResponse",
  },
  {
    method: "PATCH",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
    operationId: "UpdateIntegrationResponse",
  },
  { method: "DELETE", path: "/v2/apis/{apiId}/models/{modelId}", operationId: "DeleteModel" },
  { method: "GET", path: "/v2/apis/{apiId}/models/{modelId}", operationId: "GetModel" },
  { method: "PATCH", path: "/v2/apis/{apiId}/models/{modelId}", operationId: "UpdateModel" },
  { method: "DELETE", path: "/v2/apis/{apiId}/routes/{routeId}", operationId: "DeleteRoute" },
  { method: "GET", path: "/v2/apis/{apiId}/routes/{routeId}", operationId: "GetRoute" },
  { method: "PATCH", path: "/v2/apis/{apiId}/routes/{routeId}", operationId: "UpdateRoute" },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/routes/{routeId}/requestparameters/{requestParameterKey}",
    operationId: "DeleteRouteRequestParameter",
  },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
    operationId: "DeleteRouteResponse",
  },
  {
    method: "GET",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
    operationId: "GetRouteResponse",
  },
  {
    method: "PATCH",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
    operationId: "UpdateRouteResponse",
  },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}/routesettings/{routeKey}",
    operationId: "DeleteRouteSettings",
  },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}",
    operationId: "DeleteStage",
  },
  { method: "GET", path: "/v2/apis/{apiId}/stages/{stageName}", operationId: "GetStage" },
  { method: "PATCH", path: "/v2/apis/{apiId}/stages/{stageName}", operationId: "UpdateStage" },
  { method: "DELETE", path: "/v2/vpclinks/{vpcLinkId}", operationId: "DeleteVpcLink" },
  { method: "GET", path: "/v2/vpclinks/{vpcLinkId}", operationId: "GetVpcLink" },
  { method: "PATCH", path: "/v2/vpclinks/{vpcLinkId}", operationId: "UpdateVpcLink" },
  {
    method: "GET",
    path: "/v2/apis/{apiId}/exports/{specification}#outputType",
    operationId: "ExportApi",
  },
  {
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}/cache/authorizers",
    operationId: "ResetAuthorizersCache",
  },
  {
    method: "GET",
    path: "/v2/apis/{apiId}/models/{modelId}/template",
    operationId: "GetModelTemplate",
  },
  { method: "GET", path: "/v2/tags/{resource-arn}", operationId: "GetTags" },
  { method: "POST", path: "/v2/tags/{resource-arn}", operationId: "TagResource" },
  { method: "DELETE", path: "/v2/tags/{resource-arn}#tagKeys", operationId: "UntagResource" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface Operation {
  operationId: string;
  method: string;
  path: string;
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
 * Client for the Amazon API Gateway V2 API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link ApiGatewayV2Client.request}, so each endpoint method
 * stays a thin typed wrapper over one OpenAPI operation.
 */
export class ApiGatewayV2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ApiGatewayV2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://apigateway.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const hashAt = path.indexOf("#");
    const template = hashAt < 0 ? path : path.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, template);
  }

  private async request<T>(op: Operation): Promise<T> {
    const hashAt = op.path.indexOf("#");
    const template = hashAt < 0 ? op.path : op.path.slice(0, hashAt);
    const withParams = fillPath(template, op.pathParams ?? {});
    const url = resolveSameOrigin(this.baseUrl, appendQuery(withParams, op.query ?? {}));
    const external = op.signal ?? this.signal;
    const payload = op.body === undefined ? undefined : JSON.stringify(op.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(op.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: op.method,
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
        throw new ApiGatewayV2Error(
          `HTTP ${response.status} for ${op.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApiGatewayV2Error) {
          throw error;
        }
        if (external?.aborted === true || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.baseDelayMs, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates an Api resource (CreateApi). */
  createApi(body: CreateApiRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateApi",
      method: "POST",
      path: "/v2/apis",
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a collection of Api resources (GetApis). */
  getApis(query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetApis",
      method: "GET",
      path: "/v2/apis",
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Imports an API (ImportApi). */
  importApi(
    body: ImportApiRequest,
    query: ImportApiQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "ImportApi",
      method: "PUT",
      path: "/v2/apis",
      query: { basepath: query.basepath, failOnWarnings: query.failOnWarnings },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates an API mapping (CreateApiMapping). */
  createApiMapping(
    domainName: string,
    body: CreateApiMappingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateApiMapping",
      method: "POST",
      path: "/v2/domainnames/{domainName}/apimappings",
      pathParams: { domainName },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets API mappings (GetApiMappings). */
  getApiMappings(
    domainName: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetApiMappings",
      method: "GET",
      path: "/v2/domainnames/{domainName}/apimappings",
      pathParams: { domainName },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates an Authorizer for an API (CreateAuthorizer). */
  createAuthorizer(
    apiId: string,
    body: CreateAuthorizerRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateAuthorizer",
      method: "POST",
      path: "/v2/apis/{apiId}/authorizers",
      pathParams: { apiId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the Authorizers for an API (GetAuthorizers). */
  getAuthorizers(
    apiId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetAuthorizers",
      method: "GET",
      path: "/v2/apis/{apiId}/authorizers",
      pathParams: { apiId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a Deployment for an API (CreateDeployment). */
  createDeployment(
    apiId: string,
    body: CreateDeploymentRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateDeployment",
      method: "POST",
      path: "/v2/apis/{apiId}/deployments",
      pathParams: { apiId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the Deployments for an API (GetDeployments). */
  getDeployments(
    apiId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetDeployments",
      method: "GET",
      path: "/v2/apis/{apiId}/deployments",
      pathParams: { apiId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a domain name (CreateDomainName). */
  createDomainName(body: CreateDomainNameRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateDomainName",
      method: "POST",
      path: "/v2/domainnames",
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the domain names for an AWS account (GetDomainNames). */
  getDomainNames(query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetDomainNames",
      method: "GET",
      path: "/v2/domainnames",
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates an Integration (CreateIntegration). */
  createIntegration(
    apiId: string,
    body: CreateIntegrationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateIntegration",
      method: "POST",
      path: "/v2/apis/{apiId}/integrations",
      pathParams: { apiId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the Integrations for an API (GetIntegrations). */
  getIntegrations(
    apiId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetIntegrations",
      method: "GET",
      path: "/v2/apis/{apiId}/integrations",
      pathParams: { apiId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates an IntegrationResponses (CreateIntegrationResponse). */
  createIntegrationResponse(
    apiId: string,
    integrationId: string,
    body: CreateIntegrationResponseRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateIntegrationResponse",
      method: "POST",
      path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses",
      pathParams: { apiId, integrationId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the IntegrationResponses for an Integration (GetIntegrationResponses). */
  getIntegrationResponses(
    apiId: string,
    integrationId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetIntegrationResponses",
      method: "GET",
      path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses",
      pathParams: { apiId, integrationId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a Model for an API (CreateModel). */
  createModel(apiId: string, body: CreateModelRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateModel",
      method: "POST",
      path: "/v2/apis/{apiId}/models",
      pathParams: { apiId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the Models for an API (GetModels). */
  getModels(
    apiId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetModels",
      method: "GET",
      path: "/v2/apis/{apiId}/models",
      pathParams: { apiId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a Route for an API (CreateRoute). */
  createRoute(apiId: string, body: CreateRouteRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateRoute",
      method: "POST",
      path: "/v2/apis/{apiId}/routes",
      pathParams: { apiId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the Routes for an API (GetRoutes). */
  getRoutes(
    apiId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetRoutes",
      method: "GET",
      path: "/v2/apis/{apiId}/routes",
      pathParams: { apiId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a RouteResponse for a Route (CreateRouteResponse). */
  createRouteResponse(
    apiId: string,
    routeId: string,
    body: CreateRouteResponseRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateRouteResponse",
      method: "POST",
      path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses",
      pathParams: { apiId, routeId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the RouteResponses for a Route (GetRouteResponses). */
  getRouteResponses(
    apiId: string,
    routeId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetRouteResponses",
      method: "GET",
      path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses",
      pathParams: { apiId, routeId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a Stage for an API (CreateStage). */
  createStage(apiId: string, body: CreateStageRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateStage",
      method: "POST",
      path: "/v2/apis/{apiId}/stages",
      pathParams: { apiId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the Stages for an API (GetStages). */
  getStages(
    apiId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetStages",
      method: "GET",
      path: "/v2/apis/{apiId}/stages",
      pathParams: { apiId },
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a VPC link (CreateVpcLink). */
  createVpcLink(body: CreateVpcLinkRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "CreateVpcLink",
      method: "POST",
      path: "/v2/vpclinks",
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a collection of VPC links (GetVpcLinks). */
  getVpcLinks(query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.request<CollectionResponse>({
      operationId: "GetVpcLinks",
      method: "GET",
      path: "/v2/vpclinks",
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes the AccessLogSettings for a Stage (DeleteAccessLogSettings). */
  deleteAccessLogSettings(
    apiId: string,
    stageName: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>({
      operationId: "DeleteAccessLogSettings",
      method: "DELETE",
      path: "/v2/apis/{apiId}/stages/{stageName}/accesslogsettings",
      pathParams: { apiId, stageName },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes an Api resource (DeleteApi). */
  deleteApi(apiId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteApi",
      method: "DELETE",
      path: "/v2/apis/{apiId}",
      pathParams: { apiId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets an Api resource (GetApi). */
  getApi(apiId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetApi",
      method: "GET",
      path: "/v2/apis/{apiId}",
      pathParams: { apiId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Puts an Api resource (ReimportApi). */
  reimportApi(
    apiId: string,
    body: ImportApiRequest,
    query: ImportApiQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "ReimportApi",
      method: "PUT",
      path: "/v2/apis/{apiId}",
      pathParams: { apiId },
      query: { basepath: query.basepath, failOnWarnings: query.failOnWarnings },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates an Api resource (UpdateApi). */
  updateApi(apiId: string, body: UpdateApiRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateApi",
      method: "PATCH",
      path: "/v2/apis/{apiId}",
      pathParams: { apiId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes an API mapping (DeleteApiMapping). */
  deleteApiMapping(domainName: string, apiMappingId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteApiMapping",
      method: "DELETE",
      path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
      pathParams: { domainName, apiMappingId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets an API mapping (GetApiMapping). */
  getApiMapping(
    domainName: string,
    apiMappingId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetApiMapping",
      method: "GET",
      path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
      pathParams: { domainName, apiMappingId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates an API mapping (UpdateApiMapping). */
  updateApiMapping(
    domainName: string,
    apiMappingId: string,
    body: UpdateApiMappingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateApiMapping",
      method: "PATCH",
      path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
      pathParams: { domainName, apiMappingId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes an Authorizer (DeleteAuthorizer). */
  deleteAuthorizer(apiId: string, authorizerId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteAuthorizer",
      method: "DELETE",
      path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
      pathParams: { apiId, authorizerId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets an Authorizer (GetAuthorizer). */
  getAuthorizer(apiId: string, authorizerId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetAuthorizer",
      method: "GET",
      path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
      pathParams: { apiId, authorizerId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates an Authorizer (UpdateAuthorizer). */
  updateAuthorizer(
    apiId: string,
    authorizerId: string,
    body: UpdateAuthorizerRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateAuthorizer",
      method: "PATCH",
      path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
      pathParams: { apiId, authorizerId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a CORS configuration (DeleteCorsConfiguration). */
  deleteCorsConfiguration(apiId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteCorsConfiguration",
      method: "DELETE",
      path: "/v2/apis/{apiId}/cors",
      pathParams: { apiId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a Deployment (DeleteDeployment). */
  deleteDeployment(apiId: string, deploymentId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteDeployment",
      method: "DELETE",
      path: "/v2/apis/{apiId}/deployments/{deploymentId}",
      pathParams: { apiId, deploymentId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a Deployment (GetDeployment). */
  getDeployment(apiId: string, deploymentId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetDeployment",
      method: "GET",
      path: "/v2/apis/{apiId}/deployments/{deploymentId}",
      pathParams: { apiId, deploymentId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates a Deployment (UpdateDeployment). */
  updateDeployment(
    apiId: string,
    deploymentId: string,
    body: UpdateDeploymentRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateDeployment",
      method: "PATCH",
      path: "/v2/apis/{apiId}/deployments/{deploymentId}",
      pathParams: { apiId, deploymentId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a domain name (DeleteDomainName). */
  deleteDomainName(domainName: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteDomainName",
      method: "DELETE",
      path: "/v2/domainnames/{domainName}",
      pathParams: { domainName },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a domain name (GetDomainName). */
  getDomainName(domainName: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetDomainName",
      method: "GET",
      path: "/v2/domainnames/{domainName}",
      pathParams: { domainName },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates a domain name (UpdateDomainName). */
  updateDomainName(
    domainName: string,
    body: UpdateDomainNameRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateDomainName",
      method: "PATCH",
      path: "/v2/domainnames/{domainName}",
      pathParams: { domainName },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes an Integration (DeleteIntegration). */
  deleteIntegration(apiId: string, integrationId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteIntegration",
      method: "DELETE",
      path: "/v2/apis/{apiId}/integrations/{integrationId}",
      pathParams: { apiId, integrationId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets an Integration (GetIntegration). */
  getIntegration(
    apiId: string,
    integrationId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetIntegration",
      method: "GET",
      path: "/v2/apis/{apiId}/integrations/{integrationId}",
      pathParams: { apiId, integrationId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates an Integration (UpdateIntegration). */
  updateIntegration(
    apiId: string,
    integrationId: string,
    body: UpdateIntegrationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateIntegration",
      method: "PATCH",
      path: "/v2/apis/{apiId}/integrations/{integrationId}",
      pathParams: { apiId, integrationId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes an IntegrationResponses (DeleteIntegrationResponse). */
  deleteIntegrationResponse(
    apiId: string,
    integrationId: string,
    integrationResponseId: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>({
      operationId: "DeleteIntegrationResponse",
      method: "DELETE",
      path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
      pathParams: { apiId, integrationId, integrationResponseId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets an IntegrationResponses (GetIntegrationResponse). */
  getIntegrationResponse(
    apiId: string,
    integrationId: string,
    integrationResponseId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetIntegrationResponse",
      method: "GET",
      path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
      pathParams: { apiId, integrationId, integrationResponseId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates an IntegrationResponses (UpdateIntegrationResponse). */
  updateIntegrationResponse(
    apiId: string,
    integrationId: string,
    integrationResponseId: string,
    body: UpdateIntegrationResponseRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateIntegrationResponse",
      method: "PATCH",
      path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
      pathParams: { apiId, integrationId, integrationResponseId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a Model (DeleteModel). */
  deleteModel(apiId: string, modelId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteModel",
      method: "DELETE",
      path: "/v2/apis/{apiId}/models/{modelId}",
      pathParams: { apiId, modelId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a Model (GetModel). */
  getModel(apiId: string, modelId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetModel",
      method: "GET",
      path: "/v2/apis/{apiId}/models/{modelId}",
      pathParams: { apiId, modelId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates a Model (UpdateModel). */
  updateModel(
    apiId: string,
    modelId: string,
    body: UpdateModelRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateModel",
      method: "PATCH",
      path: "/v2/apis/{apiId}/models/{modelId}",
      pathParams: { apiId, modelId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a Route (DeleteRoute). */
  deleteRoute(apiId: string, routeId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteRoute",
      method: "DELETE",
      path: "/v2/apis/{apiId}/routes/{routeId}",
      pathParams: { apiId, routeId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a Route (GetRoute). */
  getRoute(apiId: string, routeId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetRoute",
      method: "GET",
      path: "/v2/apis/{apiId}/routes/{routeId}",
      pathParams: { apiId, routeId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates a Route (UpdateRoute). */
  updateRoute(
    apiId: string,
    routeId: string,
    body: UpdateRouteRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateRoute",
      method: "PATCH",
      path: "/v2/apis/{apiId}/routes/{routeId}",
      pathParams: { apiId, routeId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a route request parameter (DeleteRouteRequestParameter). */
  deleteRouteRequestParameter(
    apiId: string,
    routeId: string,
    requestParameterKey: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>({
      operationId: "DeleteRouteRequestParameter",
      method: "DELETE",
      path: "/v2/apis/{apiId}/routes/{routeId}/requestparameters/{requestParameterKey}",
      pathParams: { apiId, routeId, requestParameterKey },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a RouteResponse (DeleteRouteResponse). */
  deleteRouteResponse(
    apiId: string,
    routeId: string,
    routeResponseId: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>({
      operationId: "DeleteRouteResponse",
      method: "DELETE",
      path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
      pathParams: { apiId, routeId, routeResponseId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a RouteResponse (GetRouteResponse). */
  getRouteResponse(
    apiId: string,
    routeId: string,
    routeResponseId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetRouteResponse",
      method: "GET",
      path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
      pathParams: { apiId, routeId, routeResponseId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates a RouteResponse (UpdateRouteResponse). */
  updateRouteResponse(
    apiId: string,
    routeId: string,
    routeResponseId: string,
    body: UpdateRouteResponseRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateRouteResponse",
      method: "PATCH",
      path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
      pathParams: { apiId, routeId, routeResponseId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes the RouteSettings for a stage (DeleteRouteSettings). */
  deleteRouteSettings(
    apiId: string,
    stageName: string,
    routeKey: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>({
      operationId: "DeleteRouteSettings",
      method: "DELETE",
      path: "/v2/apis/{apiId}/stages/{stageName}/routesettings/{routeKey}",
      pathParams: { apiId, stageName, routeKey },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a Stage (DeleteStage). */
  deleteStage(apiId: string, stageName: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "DeleteStage",
      method: "DELETE",
      path: "/v2/apis/{apiId}/stages/{stageName}",
      pathParams: { apiId, stageName },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a Stage (GetStage). */
  getStage(apiId: string, stageName: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetStage",
      method: "GET",
      path: "/v2/apis/{apiId}/stages/{stageName}",
      pathParams: { apiId, stageName },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates a Stage (UpdateStage). */
  updateStage(
    apiId: string,
    stageName: string,
    body: UpdateStageRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateStage",
      method: "PATCH",
      path: "/v2/apis/{apiId}/stages/{stageName}",
      pathParams: { apiId, stageName },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a VPC link (DeleteVpcLink). */
  deleteVpcLink(vpcLinkId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "DeleteVpcLink",
      method: "DELETE",
      path: "/v2/vpclinks/{vpcLinkId}",
      pathParams: { vpcLinkId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a VPC link (GetVpcLink). */
  getVpcLink(vpcLinkId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "GetVpcLink",
      method: "GET",
      path: "/v2/vpclinks/{vpcLinkId}",
      pathParams: { vpcLinkId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates a VPC link (UpdateVpcLink). */
  updateVpcLink(
    vpcLinkId: string,
    body: UpdateVpcLinkRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "UpdateVpcLink",
      method: "PATCH",
      path: "/v2/vpclinks/{vpcLinkId}",
      pathParams: { vpcLinkId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Exports an API definition (ExportApi). */
  exportApi(apiId: string, specification: string, query: ExportApiQuery, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "ExportApi",
      method: "GET",
      path: "/v2/apis/{apiId}/exports/{specification}",
      pathParams: { apiId, specification },
      query: {
        outputType: query.outputType,
        exportVersion: query.exportVersion,
        includeExtensions: query.includeExtensions,
        stageName: query.stageName,
      },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Resets all authorizer cache entries on a stage (ResetAuthorizersCache). */
  resetAuthorizersCache(apiId: string, stageName: string, options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "ResetAuthorizersCache",
      method: "DELETE",
      path: "/v2/apis/{apiId}/stages/{stageName}/cache/authorizers",
      pathParams: { apiId, stageName },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a model template (GetModelTemplate). */
  getModelTemplate(apiId: string, modelId: string, options?: RequestOptions): Promise<TemplateResponse> {
    return this.request<TemplateResponse>({
      operationId: "GetModelTemplate",
      method: "GET",
      path: "/v2/apis/{apiId}/models/{modelId}/template",
      pathParams: { apiId, modelId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets a collection of Tag resources (GetTags). */
  getTags(resourceArn: string, options?: RequestOptions): Promise<TagsResponse> {
    return this.request<TagsResponse>({
      operationId: "GetTags",
      method: "GET",
      path: "/v2/tags/{resource-arn}",
      pathParams: { "resource-arn": resourceArn },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a new Tag resource to represent a tag (TagResource). */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      operationId: "TagResource",
      method: "POST",
      path: "/v2/tags/{resource-arn}",
      pathParams: { "resource-arn": resourceArn },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a Tag (UntagResource). */
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<void> {
    return this.request<void>({
      operationId: "UntagResource",
      method: "DELETE",
      path: "/v2/tags/{resource-arn}",
      pathParams: { "resource-arn": resourceArn },
      query: { tagKeys },
      headers: options?.headers,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ApiGatewayV2ClientConfig = {}): ApiGatewayV2Client {
  return new ApiGatewayV2Client(config);
}
