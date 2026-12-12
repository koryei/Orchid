/**
 * Zero-dependency TypeScript SDK for the Amazon API Gateway V2 API
 * (2018-11-29).
 *
 * Transport (origin locking, retries, timeouts, abort signals) and the
 * endpoint table live in @factory/core; this file only declares the API's
 * types and the typed method surface.
 */
import {
  AbortError,
  ApiError,
  Transport,
  type CallArgs,
  type EndpointSpec,
  type JsonObject,
  type RequestOptions,
  type TransportConfig,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/transport";
import { ENDPOINTS } from "@factory/core/kits/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/endpoints";
import type { QueryValue } from "@factory/core/kits/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/urls";

export type { EndpointSpec, JsonObject, RequestOptions };
export type { QueryValue };

/** Pagination parameters shared by every collection operation. */
export type PageQuery = {
  maxResults?: string;
  nextToken?: string;
};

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
export class ApiGatewayV2Error extends ApiError {
  constructor(message: string, status: number, body: unknown) {
    super(message, status, body);
    this.name = "ApiGatewayV2Error";
  }
}

/** Error thrown when a caller aborts a request (in flight or while backing off). */
export class ApiGatewayV2AbortError extends AbortError {
  constructor(message = "Request aborted") {
    super(message);
    this.name = "ApiGatewayV2AbortError";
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
export type ExportApiQuery = {
  outputType: string;
  exportVersion?: string;
  includeExtensions?: boolean;
  stageName?: string;
};

/** Query parameters of ImportApi and ReimportApi. */
export type ImportApiQuery = {
  basepath?: string;
  failOnWarnings?: boolean;
};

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

/**
 * Every (method, path) pair exposed by this SDK, in OpenAPI order. This table
 * is the single source of truth: endpoint methods dispatch by their row index,
 * so no path, verb or operation id is ever duplicated in the bundle.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

export type SdkEndpoint = EndpointSpec;

/**
 * Client for the Amazon API Gateway V2 API.
 *
 * Transport concerns live in the shared {@link Transport}, so each endpoint
 * method stays a thin typed wrapper over one OpenAPI operation.
 */
export class ApiGatewayV2Client {
  private readonly transport: Transport;

  constructor(config: ApiGatewayV2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const settings: TransportConfig = {
      baseUrl: (config.baseUrl ?? DEFAULT_BASE_URL.replace(DEFAULT_REGION, region)).replace(/\/+$/, ""),
      headers: { Accept: "application/json", ...config.headers },
      fetch: config.fetch ?? globalThis.fetch,
      timeoutMs: config.timeoutMs ?? 15_000,
      maxRetries: config.maxRetries ?? 2,
      baseDelayMs: config.baseDelayMs ?? 50,
      signal: config.signal,
    };
    this.transport = new Transport(settings);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return this.transport.buildUrl(path);
  }

  private async call<T>(index: number, args: CallArgs = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index];
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${index}`);
    }
    try {
      return await this.transport.request<T>(endpoint, args);
    } catch (error) {
      if (error instanceof ApiError) {
        throw new ApiGatewayV2Error(error.message, error.status, error.body);
      }
      throw error;
    }
  }

  /** Creates an Api resource (CreateApi). */
  createApi(body: CreateApiRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(0, { b: body, o: options });
  }

  /** Gets a collection of Api resources (GetApis). */
  getApis(query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(1, { q: query, o: options });
  }

  /** Imports an API (ImportApi). */
  importApi(body: ImportApiRequest, query: ImportApiQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call(2, { b: body, q: query, o: options });
  }

  /** Creates an API mapping (CreateApiMapping). */
  createApiMapping(domainName: string, body: CreateApiMappingRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(3, { p: { domainName }, b: body, o: options });
  }

  /** Gets API mappings (GetApiMappings). */
  getApiMappings(domainName: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(4, { p: { domainName }, q: query, o: options });
  }

  /** Creates an Authorizer for an API (CreateAuthorizer). */
  createAuthorizer(apiId: string, body: CreateAuthorizerRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(5, { p: { apiId }, b: body, o: options });
  }

  /** Gets the Authorizers for an API (GetAuthorizers). */
  getAuthorizers(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(6, { p: { apiId }, q: query, o: options });
  }

  /** Creates a Deployment for an API (CreateDeployment). */
  createDeployment(apiId: string, body: CreateDeploymentRequest = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call(7, { p: { apiId }, b: body, o: options });
  }

  /** Gets the Deployments for an API (GetDeployments). */
  getDeployments(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(8, { p: { apiId }, q: query, o: options });
  }

  /** Creates a domain name (CreateDomainName). */
  createDomainName(body: CreateDomainNameRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(9, { b: body, o: options });
  }

  /** Gets the domain names for an AWS account (GetDomainNames). */
  getDomainNames(query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(10, { q: query, o: options });
  }

  /** Creates an Integration (CreateIntegration). */
  createIntegration(apiId: string, body: CreateIntegrationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(11, { p: { apiId }, b: body, o: options });
  }

  /** Gets the Integrations for an API (GetIntegrations). */
  getIntegrations(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(12, { p: { apiId }, q: query, o: options });
  }

  /** Creates an IntegrationResponses (CreateIntegrationResponse). */
  createIntegrationResponse(apiId: string, integrationId: string, body: CreateIntegrationResponseRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(13, { p: { apiId, integrationId }, b: body, o: options });
  }

  /** Gets the IntegrationResponses for an Integration (GetIntegrationResponses). */
  getIntegrationResponses(apiId: string, integrationId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(14, { p: { apiId, integrationId }, q: query, o: options });
  }

  /** Creates a Model for an API (CreateModel). */
  createModel(apiId: string, body: CreateModelRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(15, { p: { apiId }, b: body, o: options });
  }

  /** Gets the Models for an API (GetModels). */
  getModels(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(16, { p: { apiId }, q: query, o: options });
  }

  /** Creates a Route for an API (CreateRoute). */
  createRoute(apiId: string, body: CreateRouteRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(17, { p: { apiId }, b: body, o: options });
  }

  /** Gets the Routes for an API (GetRoutes). */
  getRoutes(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(18, { p: { apiId }, q: query, o: options });
  }

  /** Creates a RouteResponse for a Route (CreateRouteResponse). */
  createRouteResponse(apiId: string, routeId: string, body: CreateRouteResponseRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(19, { p: { apiId, routeId }, b: body, o: options });
  }

  /** Gets the RouteResponses for a Route (GetRouteResponses). */
  getRouteResponses(apiId: string, routeId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(20, { p: { apiId, routeId }, q: query, o: options });
  }

  /** Creates a Stage for an API (CreateStage). */
  createStage(apiId: string, body: CreateStageRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(21, { p: { apiId }, b: body, o: options });
  }

  /** Gets the Stages for an API (GetStages). */
  getStages(apiId: string, query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(22, { p: { apiId }, q: query, o: options });
  }

  /** Creates a VPC link (CreateVpcLink). */
  createVpcLink(body: CreateVpcLinkRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(23, { b: body, o: options });
  }

  /** Gets a collection of VPC links (GetVpcLinks). */
  getVpcLinks(query: PageQuery = {}, options?: RequestOptions): Promise<CollectionResponse> {
    return this.call(24, { q: query, o: options });
  }

  /** Deletes the AccessLogSettings for a Stage (DeleteAccessLogSettings). */
  deleteAccessLogSettings(apiId: string, stageName: string, options?: RequestOptions): Promise<void> {
    return this.call(25, { p: { apiId, stageName }, o: options });
  }

  /** Deletes an Api resource (DeleteApi). */
  deleteApi(apiId: string, options?: RequestOptions): Promise<void> {
    return this.call(26, { p: { apiId }, o: options });
  }

  /** Gets an Api resource (GetApi). */
  getApi(apiId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(27, { p: { apiId }, o: options });
  }

  /** Puts an Api resource (ReimportApi). */
  reimportApi(apiId: string, body: ImportApiRequest, query: ImportApiQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call(28, { p: { apiId }, b: body, q: query, o: options });
  }

  /** Updates an Api resource (UpdateApi). */
  updateApi(apiId: string, body: UpdateApiRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(29, { p: { apiId }, b: body, o: options });
  }

  /** Deletes an API mapping (DeleteApiMapping). */
  deleteApiMapping(domainName: string, apiMappingId: string, options?: RequestOptions): Promise<void> {
    return this.call(30, { p: { domainName, apiMappingId }, o: options });
  }

  /** Gets an API mapping (GetApiMapping). */
  getApiMapping(domainName: string, apiMappingId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(31, { p: { domainName, apiMappingId }, o: options });
  }

  /** Updates an API mapping (UpdateApiMapping). */
  updateApiMapping(domainName: string, apiMappingId: string, body: UpdateApiMappingRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(32, { p: { domainName, apiMappingId }, b: body, o: options });
  }

  /** Deletes an Authorizer (DeleteAuthorizer). */
  deleteAuthorizer(apiId: string, authorizerId: string, options?: RequestOptions): Promise<void> {
    return this.call(33, { p: { apiId, authorizerId }, o: options });
  }

  /** Gets an Authorizer (GetAuthorizer). */
  getAuthorizer(apiId: string, authorizerId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(34, { p: { apiId, authorizerId }, o: options });
  }

  /** Updates an Authorizer (UpdateAuthorizer). */
  updateAuthorizer(apiId: string, authorizerId: string, body: UpdateAuthorizerRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(35, { p: { apiId, authorizerId }, b: body, o: options });
  }

  /** Deletes a CORS configuration (DeleteCorsConfiguration). */
  deleteCorsConfiguration(apiId: string, options?: RequestOptions): Promise<void> {
    return this.call(36, { p: { apiId }, o: options });
  }

  /** Deletes a Deployment (DeleteDeployment). */
  deleteDeployment(apiId: string, deploymentId: string, options?: RequestOptions): Promise<void> {
    return this.call(37, { p: { apiId, deploymentId }, o: options });
  }

  /** Gets a Deployment (GetDeployment). */
  getDeployment(apiId: string, deploymentId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(38, { p: { apiId, deploymentId }, o: options });
  }

  /** Updates a Deployment (UpdateDeployment). */
  updateDeployment(apiId: string, deploymentId: string, body: UpdateDeploymentRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(39, { p: { apiId, deploymentId }, b: body, o: options });
  }

  /** Deletes a domain name (DeleteDomainName). */
  deleteDomainName(domainName: string, options?: RequestOptions): Promise<void> {
    return this.call(40, { p: { domainName }, o: options });
  }

  /** Gets a domain name (GetDomainName). */
  getDomainName(domainName: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(41, { p: { domainName }, o: options });
  }

  /** Updates a domain name (UpdateDomainName). */
  updateDomainName(domainName: string, body: UpdateDomainNameRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(42, { p: { domainName }, b: body, o: options });
  }

  /** Deletes an Integration (DeleteIntegration). */
  deleteIntegration(apiId: string, integrationId: string, options?: RequestOptions): Promise<void> {
    return this.call(43, { p: { apiId, integrationId }, o: options });
  }

  /** Gets an Integration (GetIntegration). */
  getIntegration(apiId: string, integrationId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(44, { p: { apiId, integrationId }, o: options });
  }

  /** Updates an Integration (UpdateIntegration). */
  updateIntegration(apiId: string, integrationId: string, body: UpdateIntegrationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(45, { p: { apiId, integrationId }, b: body, o: options });
  }

  /** Deletes an IntegrationResponses (DeleteIntegrationResponse). */
  deleteIntegrationResponse(apiId: string, integrationId: string, integrationResponseId: string, options?: RequestOptions): Promise<void> {
    return this.call(46, { p: { apiId, integrationId, integrationResponseId }, o: options });
  }

  /** Gets an IntegrationResponses (GetIntegrationResponse). */
  getIntegrationResponse(apiId: string, integrationId: string, integrationResponseId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(47, { p: { apiId, integrationId, integrationResponseId }, o: options });
  }

  /** Updates an IntegrationResponses (UpdateIntegrationResponse). */
  updateIntegrationResponse(apiId: string, integrationId: string, integrationResponseId: string, body: UpdateIntegrationResponseRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(48, { p: { apiId, integrationId, integrationResponseId }, b: body, o: options });
  }

  /** Deletes a Model (DeleteModel). */
  deleteModel(apiId: string, modelId: string, options?: RequestOptions): Promise<void> {
    return this.call(49, { p: { apiId, modelId }, o: options });
  }

  /** Gets a Model (GetModel). */
  getModel(apiId: string, modelId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(50, { p: { apiId, modelId }, o: options });
  }

  /** Updates a Model (UpdateModel). */
  updateModel(apiId: string, modelId: string, body: UpdateModelRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(51, { p: { apiId, modelId }, b: body, o: options });
  }

  /** Deletes a Route (DeleteRoute). */
  deleteRoute(apiId: string, routeId: string, options?: RequestOptions): Promise<void> {
    return this.call(52, { p: { apiId, routeId }, o: options });
  }

  /** Gets a Route (GetRoute). */
  getRoute(apiId: string, routeId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(53, { p: { apiId, routeId }, o: options });
  }

  /** Updates a Route (UpdateRoute). */
  updateRoute(apiId: string, routeId: string, body: UpdateRouteRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(54, { p: { apiId, routeId }, b: body, o: options });
  }

  /** Deletes a route request parameter (DeleteRouteRequestParameter). */
  deleteRouteRequestParameter(apiId: string, routeId: string, requestParameterKey: string, options?: RequestOptions): Promise<void> {
    return this.call(55, { p: { apiId, routeId, requestParameterKey }, o: options });
  }

  /** Deletes a RouteResponse (DeleteRouteResponse). */
  deleteRouteResponse(apiId: string, routeId: string, routeResponseId: string, options?: RequestOptions): Promise<void> {
    return this.call(56, { p: { apiId, routeId, routeResponseId }, o: options });
  }

  /** Gets a RouteResponse (GetRouteResponse). */
  getRouteResponse(apiId: string, routeId: string, routeResponseId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(57, { p: { apiId, routeId, routeResponseId }, o: options });
  }

  /** Updates a RouteResponse (UpdateRouteResponse). */
  updateRouteResponse(apiId: string, routeId: string, routeResponseId: string, body: UpdateRouteResponseRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(58, { p: { apiId, routeId, routeResponseId }, b: body, o: options });
  }

  /** Deletes the RouteSettings for a stage (DeleteRouteSettings). */
  deleteRouteSettings(apiId: string, stageName: string, routeKey: string, options?: RequestOptions): Promise<void> {
    return this.call(59, { p: { apiId, stageName, routeKey }, o: options });
  }

  /** Deletes a Stage (DeleteStage). */
  deleteStage(apiId: string, stageName: string, options?: RequestOptions): Promise<void> {
    return this.call(60, { p: { apiId, stageName }, o: options });
  }

  /** Gets a Stage (GetStage). */
  getStage(apiId: string, stageName: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(61, { p: { apiId, stageName }, o: options });
  }

  /** Updates a Stage (UpdateStage). */
  updateStage(apiId: string, stageName: string, body: UpdateStageRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(62, { p: { apiId, stageName }, b: body, o: options });
  }

  /** Deletes a VPC link (DeleteVpcLink). */
  deleteVpcLink(vpcLinkId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(63, { p: { vpcLinkId }, o: options });
  }

  /** Gets a VPC link (GetVpcLink). */
  getVpcLink(vpcLinkId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call(64, { p: { vpcLinkId }, o: options });
  }

  /** Updates a VPC link (UpdateVpcLink). */
  updateVpcLink(vpcLinkId: string, body: UpdateVpcLinkRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call(65, { p: { vpcLinkId }, b: body, o: options });
  }

  /** Exports an API definition (ExportApi). */
  exportApi(apiId: string, specification: string, query: ExportApiQuery, options?: RequestOptions): Promise<JsonObject> {
    return this.call(66, { p: { apiId, specification }, q: query, o: options });
  }

  /** Resets all authorizer cache entries on a stage (ResetAuthorizersCache). */
  resetAuthorizersCache(apiId: string, stageName: string, options?: RequestOptions): Promise<void> {
    return this.call(67, { p: { apiId, stageName }, o: options });
  }

  /** Gets a model template (GetModelTemplate). */
  getModelTemplate(apiId: string, modelId: string, options?: RequestOptions): Promise<TemplateResponse> {
    return this.call(68, { p: { apiId, modelId }, o: options });
  }

  /** Gets a collection of Tag resources (GetTags). */
  getTags(resourceArn: string, options?: RequestOptions): Promise<TagsResponse> {
    return this.call(69, { p: { "resource-arn": resourceArn }, o: options });
  }

  /** Creates a new Tag resource to represent a tag (TagResource). */
  tagResource(resourceArn: string, body: TagResourceRequest = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call(70, { p: { "resource-arn": resourceArn }, b: body, o: options });
  }

  /** Deletes a Tag (UntagResource). */
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<void> {
    return this.call(71, { p: { "resource-arn": resourceArn }, q: { tagKeys }, o: options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ApiGatewayV2ClientConfig = {}): ApiGatewayV2Client {
  return new ApiGatewayV2Client(config);
}


/** Internal dispatcher shape used by the table-driven MCP server. */
interface Dispatcher {
  call<T>(index: number, args?: CallArgs): Promise<T>;
}

/**
 * Dispatches an operation by its endpoint-table index.
 *
 * This is the single generic entry point the MCP server uses: it needs no
 * per-endpoint wrapper, because the endpoint row already carries the method,
 * the path and the operation id.
 */
export function sendOperation<T>(
  client: ApiGatewayV2Client,
  index: number,
  args: CallArgs = {}
): Promise<T> {
  const dispatcher = client as unknown as Dispatcher;
  return dispatcher.call<T>(index, args);
}
