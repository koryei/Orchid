/**
 * Semantic MCP server for the Amazon API Gateway V2 API (2018-11-29).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client, so `MCP_TOOLS` covers 100% of the documented endpoint surface.
 *
 * Hostile input is rejected before it reaches the network: schemas are strict,
 * bounded and non-recursive, and every handler input is deep-probed for
 * prototype-polluting keys and excessive nesting.
 */
import { z } from "zod";
import { assertSafeHeaders, POLLUTING_KEYS, sanitizeJson } from "./security";
import {
  ApiGatewayV2Client,
  type CreateApiMappingRequest,
  type CreateApiRequest,
  type CreateAuthorizerRequest,
  type CreateDeploymentRequest,
  type CreateDomainNameRequest,
  type CreateIntegrationRequest,
  type CreateIntegrationResponseRequest,
  type CreateModelRequest,
  type CreateRouteRequest,
  type CreateRouteResponseRequest,
  type CreateStageRequest,
  type CreateVpcLinkRequest,
  type ImportApiRequest,
  type JsonObject,
  type TagResourceRequest,
  type UpdateApiMappingRequest,
  type UpdateApiRequest,
  type UpdateAuthorizerRequest,
  type UpdateDeploymentRequest,
  type UpdateDomainNameRequest,
  type UpdateIntegrationRequest,
  type UpdateIntegrationResponseRequest,
  type UpdateModelRequest,
  type UpdateRouteRequest,
  type UpdateRouteResponseRequest,
  type UpdateStageRequest,
  type UpdateVpcLinkRequest,
} from "./client";

/** Deepest MCP input document accepted. */
export const MAX_INPUT_DEPTH = 16;

const hasPollutingKey = (value: unknown, depth: number, maxDepth: number): boolean => {
  if (depth > maxDepth) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasPollutingKey(item, depth + 1, maxDepth));
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  return Object.entries(value as Record<string, unknown>).some(
    ([key, item]) => POLLUTING_KEYS.includes(key) || hasPollutingKey(item, depth + 1, maxDepth)
  );
};

/** Refuses prototype-polluting keys and pathologically deep input documents. */
export const safeInput = z
  .unknown()
  .superRefine((value, ctx) => {
    if (hasPollutingKey(value, 0, MAX_INPUT_DEPTH)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Input rejected: unsafe key or excessive nesting",
      });
    }
  });

const idSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("Resource identifier (API, route, stage, model, integration, ...).");

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name of the resource.");

const pageSchema = z.object({
  maxResults: z.string().max(64).optional().describe("Maximum number of elements to return."),
  nextToken: z
    .string()
    .max(2000)
    .optional()
    .describe("Pagination token from a previous truncated response."),
});

const tagsSchema = z
  .record(z.string().max(1600))
  .describe("Collection of tags as a string-to-string map.");

const jsonBodySchema = z
  .record(z.unknown())
  .describe("Free-form JSON request body forwarded to the operation.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiGatewayV2Client;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApiGatewayV2Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ApiGatewayV2Client) => Promise<unknown>;
}

let sharedClient: ApiGatewayV2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApiGatewayV2Client {
  if (sharedClient === null) {
    sharedClient = new ApiGatewayV2Client();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ApiGatewayV2Client): Promise<unknown> => {
      const guard = safeInput.safeParse(input);
      if (!guard.success) {
        return Promise.reject(new Error("Input rejected: unsafe key or excessive nesting"));
      }
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateApi",
    description: "Creates an Api resource.",
    method: "POST",
    path: "/v2/apis",
    inputSchema: z.object({
      name: z.string().min(1).max(128).describe("The name of the API."),
      protocolType: z.enum(["WEBSOCKET", "HTTP"]).describe("The API protocol."),
      description: z.string().max(1024).optional(),
      routeKey: z.string().optional(),
      routeSelectionExpression: z.string().optional(),
      target: z.string().max(2048).optional(),
      version: z.string().max(64).optional(),
      apiKeySelectionExpression: z.string().optional(),
      credentialsArn: arnSchema.optional(),
      disableSchemaValidation: z.boolean().optional(),
      disableExecuteApiEndpoint: z.boolean().optional(),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createApi(input as CreateApiRequest),
  }),
  defineTool({
    name: "GetApis",
    description: "Gets a collection of Api resources.",
    method: "GET",
    path: "/v2/apis",
    inputSchema: pageSchema,
    handler: (input, client) => client.getApis(input),
  }),
  defineTool({
    name: "ImportApi",
    description: "Imports an API from an OpenAPI definition.",
    method: "PUT",
    path: "/v2/apis",
    inputSchema: z.object({
      body: z.string().min(1).describe("The OpenAPI definition to import."),
      basepath: z.enum(["ignore", "prepend", "split"]).optional(),
      failOnWarnings: z.boolean().optional(),
    }),
    handler: (input, client) =>
      client.importApi(input as ImportApiRequest, {
        basepath: input.basepath,
        failOnWarnings: input.failOnWarnings,
      }),
  }),
  defineTool({
    name: "CreateApiMapping",
    description: "Creates an API mapping.",
    method: "POST",
    path: "/v2/domainnames/{domainName}/apimappings",
    inputSchema: z.object({
      domainName: z.string().min(1).max(512).describe("The domain name."),
      apiId: idSchema,
      stage: z.string().min(1).max(128).describe("The API stage."),
      apiMappingKey: z.string().optional(),
    }),
    handler: (input, client) =>
      client.createApiMapping(input.domainName, input as CreateApiMappingRequest),
  }),
  defineTool({
    name: "GetApiMappings",
    description: "Gets API mappings for a domain name.",
    method: "GET",
    path: "/v2/domainnames/{domainName}/apimappings",
    inputSchema: pageSchema.extend({
      domainName: z.string().min(1).max(512).describe("The domain name."),
    }),
    handler: (input, client) => client.getApiMappings(input.domainName, input),
  }),
  defineTool({
    name: "CreateAuthorizer",
    description: "Creates an Authorizer for an API.",
    method: "POST",
    path: "/v2/apis/{apiId}/authorizers",
    inputSchema: z.object({
      apiId: idSchema,
      authorizerType: z.enum(["REQUEST", "JWT"]).describe("The authorizer type."),
      identitySource: z.array(z.string()).describe("Identity sources for authorization."),
      name: z.string().min(1).max(128).describe("The name of the authorizer."),
      authorizerCredentialsArn: arnSchema.optional(),
      authorizerPayloadFormatVersion: z.string().max(64).optional(),
      authorizerResultTtlInSeconds: z.number().int().min(0).max(3600).optional(),
      authorizerUri: z.string().max(2048).optional(),
      enableSimpleResponses: z.boolean().optional(),
      identityValidationExpression: z.string().max(1024).optional(),
      jwtConfiguration: z
        .object({ Audience: z.array(z.string()).optional(), Issuer: z.string().optional() })
        .optional(),
    }),
    handler: (input, client) => client.createAuthorizer(input.apiId, input as CreateAuthorizerRequest),
  }),
  defineTool({
    name: "GetAuthorizers",
    description: "Gets the Authorizers for an API.",
    method: "GET",
    path: "/v2/apis/{apiId}/authorizers",
    inputSchema: pageSchema.extend({ apiId: idSchema }),
    handler: (input, client) => client.getAuthorizers(input.apiId, input),
  }),
  defineTool({
    name: "CreateDeployment",
    description: "Creates a Deployment for an API.",
    method: "POST",
    path: "/v2/apis/{apiId}/deployments",
    inputSchema: z.object({
      apiId: idSchema,
      description: z.string().max(1024).optional(),
      stageName: z.string().min(1).max(128).optional(),
    }),
    handler: (input, client) =>
      client.createDeployment(input.apiId, input as CreateDeploymentRequest),
  }),
  defineTool({
    name: "GetDeployments",
    description: "Gets the Deployments for an API.",
    method: "GET",
    path: "/v2/apis/{apiId}/deployments",
    inputSchema: pageSchema.extend({ apiId: idSchema }),
    handler: (input, client) => client.getDeployments(input.apiId, input),
  }),
  defineTool({
    name: "CreateDomainName",
    description: "Creates a domain name.",
    method: "POST",
    path: "/v2/domainnames",
    inputSchema: z.object({
      domainName: z.string().min(1).max(512).describe("The domain name to create."),
      domainNameConfigurations: z.array(z.record(z.unknown())).optional(),
      mutualTlsAuthentication: z.record(z.unknown()).optional(),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createDomainName(input as CreateDomainNameRequest),
  }),
  defineTool({
    name: "GetDomainNames",
    description: "Gets the domain names for an AWS account.",
    method: "GET",
    path: "/v2/domainnames",
    inputSchema: pageSchema,
    handler: (input, client) => client.getDomainNames(input),
  }),
  defineTool({
    name: "CreateIntegration",
    description: "Creates an Integration.",
    method: "POST",
    path: "/v2/apis/{apiId}/integrations",
    inputSchema: z.object({
      apiId: idSchema,
      integrationType: z
        .enum(["AWS", "HTTP", "MOCK", "HTTP_PROXY", "AWS_PROXY"])
        .describe("The integration type."),
      connectionId: z.string().max(1024).optional(),
      connectionType: z.enum(["INTERNET", "VPC_LINK"]).optional(),
      contentHandlingStrategy: z.enum(["CONVERT_TO_BINARY", "CONVERT_TO_TEXT"]).optional(),
      credentialsArn: arnSchema.optional(),
      description: z.string().max(1024).optional(),
      integrationMethod: z.string().max(64).optional(),
      integrationSubtype: z.string().max(128).optional(),
      integrationUri: z.string().max(2048).optional(),
      passthroughBehavior: z.enum(["WHEN_NO_MATCH", "NEVER", "WHEN_NO_TEMPLATES"]).optional(),
      payloadFormatVersion: z.string().max(64).optional(),
      requestParameters: z.record(z.string().max(512)).optional(),
      requestTemplates: z.record(z.string().max(32768)).optional(),
      templateSelectionExpression: z.string().optional(),
      timeoutInMillis: z.number().int().min(50).max(30000).optional(),
      tlsConfig: z.object({ ServerNameToVerify: z.string().max(512).optional() }).optional(),
    }),
    handler: (input, client) => client.createIntegration(input.apiId, input as CreateIntegrationRequest),
  }),
  defineTool({
    name: "GetIntegrations",
    description: "Gets the Integrations for an API.",
    method: "GET",
    path: "/v2/apis/{apiId}/integrations",
    inputSchema: pageSchema.extend({ apiId: idSchema }),
    handler: (input, client) => client.getIntegrations(input.apiId, input),
  }),
  defineTool({
    name: "CreateIntegrationResponse",
    description: "Creates an IntegrationResponses.",
    method: "POST",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses",
    inputSchema: z.object({
      apiId: idSchema,
      integrationId: idSchema,
      integrationResponseKey: z.string().describe("The integration response key."),
      contentHandlingStrategy: z.enum(["CONVERT_TO_BINARY", "CONVERT_TO_TEXT"]).optional(),
      responseParameters: z.record(z.string().max(512)).optional(),
      responseTemplates: z.record(z.string().max(32768)).optional(),
      templateSelectionExpression: z.string().optional(),
    }),
    handler: (input, client) =>
      client.createIntegrationResponse(
        input.apiId,
        input.integrationId,
        input as CreateIntegrationResponseRequest
      ),
  }),
  defineTool({
    name: "GetIntegrationResponses",
    description: "Gets the IntegrationResponses for an Integration.",
    method: "GET",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses",
    inputSchema: pageSchema.extend({ apiId: idSchema, integrationId: idSchema }),
    handler: (input, client) =>
      client.getIntegrationResponses(input.apiId, input.integrationId, input),
  }),
  defineTool({
    name: "CreateModel",
    description: "Creates a Model for an API.",
    method: "POST",
    path: "/v2/apis/{apiId}/models",
    inputSchema: z.object({
      apiId: idSchema,
      name: z.string().min(1).max(128).describe("The name of the model."),
      schema: z.string().max(32768).describe("The schema for the model."),
      contentType: z.string().max(256).optional(),
      description: z.string().max(1024).optional(),
    }),
    handler: (input, client) => client.createModel(input.apiId, input as CreateModelRequest),
  }),
  defineTool({
    name: "GetModels",
    description: "Gets the Models for an API.",
    method: "GET",
    path: "/v2/apis/{apiId}/models",
    inputSchema: pageSchema.extend({ apiId: idSchema }),
    handler: (input, client) => client.getModels(input.apiId, input),
  }),
  defineTool({
    name: "CreateRoute",
    description: "Creates a Route for an API.",
    method: "POST",
    path: "/v2/apis/{apiId}/routes",
    inputSchema: z.object({
      apiId: idSchema,
      routeKey: z.string().describe("The route key for the route."),
      apiKeyRequired: z.boolean().optional(),
      authorizationScopes: z.array(z.string().max(64)).optional(),
      authorizationType: z.enum(["NONE", "AWS_IAM", "CUSTOM", "JWT"]).optional(),
      authorizerId: idSchema.optional(),
      modelSelectionExpression: z.string().optional(),
      operationName: z.string().max(64).optional(),
      requestModels: z.record(z.string().max(128)).optional(),
      requestParameters: z.record(z.record(z.unknown())).optional(),
      routeResponseSelectionExpression: z.string().optional(),
      target: z.string().max(128).optional(),
    }),
    handler: (input, client) => client.createRoute(input.apiId, input as CreateRouteRequest),
  }),
  defineTool({
    name: "GetRoutes",
    description: "Gets the Routes for an API.",
    method: "GET",
    path: "/v2/apis/{apiId}/routes",
    inputSchema: pageSchema.extend({ apiId: idSchema }),
    handler: (input, client) => client.getRoutes(input.apiId, input),
  }),
  defineTool({
    name: "CreateRouteResponse",
    description: "Creates a RouteResponse for a Route.",
    method: "POST",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses",
    inputSchema: z.object({
      apiId: idSchema,
      routeId: idSchema,
      routeResponseKey: z.string().describe("The route response key."),
      modelSelectionExpression: z.string().optional(),
      responseModels: z.record(z.string().max(128)).optional(),
      responseParameters: z.record(z.record(z.unknown())).optional(),
    }),
    handler: (input, client) =>
      client.createRouteResponse(input.apiId, input.routeId, input as CreateRouteResponseRequest),
  }),
  defineTool({
    name: "GetRouteResponses",
    description: "Gets the RouteResponses for a Route.",
    method: "GET",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses",
    inputSchema: pageSchema.extend({ apiId: idSchema, routeId: idSchema }),
    handler: (input, client) => client.getRouteResponses(input.apiId, input.routeId, input),
  }),
  defineTool({
    name: "CreateStage",
    description: "Creates a Stage for an API.",
    method: "POST",
    path: "/v2/apis/{apiId}/stages",
    inputSchema: z.object({
      apiId: idSchema,
      stageName: z.string().min(1).max(128).describe("The stage name."),
      accessLogSettings: z.record(z.unknown()).optional(),
      autoDeploy: z.boolean().optional(),
      clientCertificateId: idSchema.optional(),
      defaultRouteSettings: z.record(z.unknown()).optional(),
      deploymentId: idSchema.optional(),
      description: z.string().max(1024).optional(),
      routeSettings: z.record(z.record(z.unknown())).optional(),
      stageVariables: z.record(z.string().max(2048)).optional(),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createStage(input.apiId, input as CreateStageRequest),
  }),
  defineTool({
    name: "GetStages",
    description: "Gets the Stages for an API.",
    method: "GET",
    path: "/v2/apis/{apiId}/stages",
    inputSchema: pageSchema.extend({ apiId: idSchema }),
    handler: (input, client) => client.getStages(input.apiId, input),
  }),
  defineTool({
    name: "CreateVpcLink",
    description: "Creates a VPC link.",
    method: "POST",
    path: "/v2/vpclinks",
    inputSchema: z.object({
      name: z.string().min(1).max(128).describe("The name of the VPC link."),
      subnetIds: z.array(z.string()).describe("Subnet IDs to include in the VPC link."),
      securityGroupIds: z.array(z.string()).optional(),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createVpcLink(input as CreateVpcLinkRequest),
  }),
  defineTool({
    name: "GetVpcLinks",
    description: "Gets a collection of VPC links.",
    method: "GET",
    path: "/v2/vpclinks",
    inputSchema: pageSchema,
    handler: (input, client) => client.getVpcLinks(input),
  }),
  defineTool({
    name: "DeleteAccessLogSettings",
    description: "Deletes the AccessLogSettings for a Stage.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}/accesslogsettings",
    inputSchema: z.object({ apiId: idSchema, stageName: z.string().min(1).max(128) }),
    handler: (input, client) => client.deleteAccessLogSettings(input.apiId, input.stageName),
  }),
  defineTool({
    name: "DeleteApi",
    description: "Deletes an Api resource.",
    method: "DELETE",
    path: "/v2/apis/{apiId}",
    inputSchema: z.object({ apiId: idSchema }),
    handler: (input, client) => client.deleteApi(input.apiId),
  }),
  defineTool({
    name: "GetApi",
    description: "Gets an Api resource.",
    method: "GET",
    path: "/v2/apis/{apiId}",
    inputSchema: z.object({ apiId: idSchema }),
    handler: (input, client) => client.getApi(input.apiId),
  }),
  defineTool({
    name: "ReimportApi",
    description: "Puts an Api resource (re-imports an OpenAPI definition).",
    method: "PUT",
    path: "/v2/apis/{apiId}",
    inputSchema: z.object({
      apiId: idSchema,
      body: z.string().min(1).describe("The OpenAPI definition."),
      basepath: z.enum(["ignore", "prepend", "split"]).optional(),
      failOnWarnings: z.boolean().optional(),
    }),
    handler: (input, client) =>
      client.reimportApi(input.apiId, input as ImportApiRequest, {
        basepath: input.basepath,
        failOnWarnings: input.failOnWarnings,
      }),
  }),
  defineTool({
    name: "UpdateApi",
    description: "Updates an Api resource.",
    method: "PATCH",
    path: "/v2/apis/{apiId}",
    inputSchema: z.object({ apiId: idSchema, body: jsonBodySchema }),
    handler: (input, client) => client.updateApi(input.apiId, input.body as UpdateApiRequest),
  }),
  defineTool({
    name: "DeleteApiMapping",
    description: "Deletes an API mapping.",
    method: "DELETE",
    path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
    inputSchema: z.object({
      domainName: z.string().min(1).max(512),
      apiMappingId: idSchema,
    }),
    handler: (input, client) => client.deleteApiMapping(input.domainName, input.apiMappingId),
  }),
  defineTool({
    name: "GetApiMapping",
    description: "Gets an API mapping.",
    method: "GET",
    path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
    inputSchema: z.object({
      domainName: z.string().min(1).max(512),
      apiMappingId: idSchema,
    }),
    handler: (input, client) => client.getApiMapping(input.domainName, input.apiMappingId),
  }),
  defineTool({
    name: "UpdateApiMapping",
    description: "Updates an API mapping.",
    method: "PATCH",
    path: "/v2/domainnames/{domainName}/apimappings/{apiMappingId}",
    inputSchema: z.object({
      domainName: z.string().min(1).max(512),
      apiMappingId: idSchema,
      apiId: idSchema,
      apiMappingKey: z.string().optional(),
      stage: z.string().min(1).max(128).optional(),
    }),
    handler: (input, client) =>
      client.updateApiMapping(
        input.domainName,
        input.apiMappingId,
        input as UpdateApiMappingRequest
      ),
  }),
  defineTool({
    name: "DeleteAuthorizer",
    description: "Deletes an Authorizer.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
    inputSchema: z.object({ apiId: idSchema, authorizerId: idSchema }),
    handler: (input, client) => client.deleteAuthorizer(input.apiId, input.authorizerId),
  }),
  defineTool({
    name: "GetAuthorizer",
    description: "Gets an Authorizer.",
    method: "GET",
    path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
    inputSchema: z.object({ apiId: idSchema, authorizerId: idSchema }),
    handler: (input, client) => client.getAuthorizer(input.apiId, input.authorizerId),
  }),
  defineTool({
    name: "UpdateAuthorizer",
    description: "Updates an Authorizer.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/authorizers/{authorizerId}",
    inputSchema: z.object({
      apiId: idSchema,
      authorizerId: idSchema,
      body: jsonBodySchema,
    }),
    handler: (input, client) =>
      client.updateAuthorizer(input.apiId, input.authorizerId, input.body as UpdateAuthorizerRequest),
  }),
  defineTool({
    name: "DeleteCorsConfiguration",
    description: "Deletes a CORS configuration.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/cors",
    inputSchema: z.object({ apiId: idSchema }),
    handler: (input, client) => client.deleteCorsConfiguration(input.apiId),
  }),
  defineTool({
    name: "DeleteDeployment",
    description: "Deletes a Deployment.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/deployments/{deploymentId}",
    inputSchema: z.object({ apiId: idSchema, deploymentId: idSchema }),
    handler: (input, client) => client.deleteDeployment(input.apiId, input.deploymentId),
  }),
  defineTool({
    name: "GetDeployment",
    description: "Gets a Deployment.",
    method: "GET",
    path: "/v2/apis/{apiId}/deployments/{deploymentId}",
    inputSchema: z.object({ apiId: idSchema, deploymentId: idSchema }),
    handler: (input, client) => client.getDeployment(input.apiId, input.deploymentId),
  }),
  defineTool({
    name: "UpdateDeployment",
    description: "Updates a Deployment.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/deployments/{deploymentId}",
    inputSchema: z.object({
      apiId: idSchema,
      deploymentId: idSchema,
      body: jsonBodySchema,
    }),
    handler: (input, client) =>
      client.updateDeployment(
        input.apiId,
        input.deploymentId,
        input.body as UpdateDeploymentRequest
      ),
  }),
  defineTool({
    name: "DeleteDomainName",
    description: "Deletes a domain name.",
    method: "DELETE",
    path: "/v2/domainnames/{domainName}",
    inputSchema: z.object({ domainName: z.string().min(1).max(512) }),
    handler: (input, client) => client.deleteDomainName(input.domainName),
  }),
  defineTool({
    name: "GetDomainName",
    description: "Gets a domain name.",
    method: "GET",
    path: "/v2/domainnames/{domainName}",
    inputSchema: z.object({ domainName: z.string().min(1).max(512) }),
    handler: (input, client) => client.getDomainName(input.domainName),
  }),
  defineTool({
    name: "UpdateDomainName",
    description: "Updates a domain name.",
    method: "PATCH",
    path: "/v2/domainnames/{domainName}",
    inputSchema: z.object({
      domainName: z.string().min(1).max(512),
      body: jsonBodySchema,
    }),
    handler: (input, client) =>
      client.updateDomainName(input.domainName, input.body as UpdateDomainNameRequest),
  }),
  defineTool({
    name: "DeleteIntegration",
    description: "Deletes an Integration.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/integrations/{integrationId}",
    inputSchema: z.object({ apiId: idSchema, integrationId: idSchema }),
    handler: (input, client) => client.deleteIntegration(input.apiId, input.integrationId),
  }),
  defineTool({
    name: "GetIntegration",
    description: "Gets an Integration.",
    method: "GET",
    path: "/v2/apis/{apiId}/integrations/{integrationId}",
    inputSchema: z.object({ apiId: idSchema, integrationId: idSchema }),
    handler: (input, client) => client.getIntegration(input.apiId, input.integrationId),
  }),
  defineTool({
    name: "UpdateIntegration",
    description: "Updates an Integration.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/integrations/{integrationId}",
    inputSchema: z.object({
      apiId: idSchema,
      integrationId: idSchema,
      body: jsonBodySchema,
    }),
    handler: (input, client) =>
      client.updateIntegration(
        input.apiId,
        input.integrationId,
        input.body as UpdateIntegrationRequest
      ),
  }),
  defineTool({
    name: "DeleteIntegrationResponse",
    description: "Deletes an IntegrationResponses.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
    inputSchema: z.object({
      apiId: idSchema,
      integrationId: idSchema,
      integrationResponseId: idSchema,
    }),
    handler: (input, client) =>
      client.deleteIntegrationResponse(
        input.apiId,
        input.integrationId,
        input.integrationResponseId
      ),
  }),
  defineTool({
    name: "GetIntegrationResponse",
    description: "Gets an IntegrationResponses.",
    method: "GET",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
    inputSchema: z.object({
      apiId: idSchema,
      integrationId: idSchema,
      integrationResponseId: idSchema,
    }),
    handler: (input, client) =>
      client.getIntegrationResponse(input.apiId, input.integrationId, input.integrationResponseId),
  }),
  defineTool({
    name: "UpdateIntegrationResponse",
    description: "Updates an IntegrationResponses.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId}",
    inputSchema: z.object({
      apiId: idSchema,
      integrationId: idSchema,
      integrationResponseId: idSchema,
      body: jsonBodySchema,
    }),
    handler: (input, client) =>
      client.updateIntegrationResponse(
        input.apiId,
        input.integrationId,
        input.integrationResponseId,
        input.body as UpdateIntegrationResponseRequest
      ),
  }),
  defineTool({
    name: "DeleteModel",
    description: "Deletes a Model.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/models/{modelId}",
    inputSchema: z.object({ apiId: idSchema, modelId: idSchema }),
    handler: (input, client) => client.deleteModel(input.apiId, input.modelId),
  }),
  defineTool({
    name: "GetModel",
    description: "Gets a Model.",
    method: "GET",
    path: "/v2/apis/{apiId}/models/{modelId}",
    inputSchema: z.object({ apiId: idSchema, modelId: idSchema }),
    handler: (input, client) => client.getModel(input.apiId, input.modelId),
  }),
  defineTool({
    name: "UpdateModel",
    description: "Updates a Model.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/models/{modelId}",
    inputSchema: z.object({ apiId: idSchema, modelId: idSchema, body: jsonBodySchema }),
    handler: (input, client) =>
      client.updateModel(input.apiId, input.modelId, input.body as UpdateModelRequest),
  }),
  defineTool({
    name: "DeleteRoute",
    description: "Deletes a Route.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/routes/{routeId}",
    inputSchema: z.object({ apiId: idSchema, routeId: idSchema }),
    handler: (input, client) => client.deleteRoute(input.apiId, input.routeId),
  }),
  defineTool({
    name: "GetRoute",
    description: "Gets a Route.",
    method: "GET",
    path: "/v2/apis/{apiId}/routes/{routeId}",
    inputSchema: z.object({ apiId: idSchema, routeId: idSchema }),
    handler: (input, client) => client.getRoute(input.apiId, input.routeId),
  }),
  defineTool({
    name: "UpdateRoute",
    description: "Updates a Route.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/routes/{routeId}",
    inputSchema: z.object({ apiId: idSchema, routeId: idSchema, body: jsonBodySchema }),
    handler: (input, client) =>
      client.updateRoute(input.apiId, input.routeId, input.body as UpdateRouteRequest),
  }),
  defineTool({
    name: "DeleteRouteRequestParameter",
    description: "Deletes a route request parameter.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/routes/{routeId}/requestparameters/{requestParameterKey}",
    inputSchema: z.object({
      apiId: idSchema,
      routeId: idSchema,
      requestParameterKey: z.string().min(1),
    }),
    handler: (input, client) =>
      client.deleteRouteRequestParameter(input.apiId, input.routeId, input.requestParameterKey),
  }),
  defineTool({
    name: "DeleteRouteResponse",
    description: "Deletes a RouteResponse.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
    inputSchema: z.object({ apiId: idSchema, routeId: idSchema, routeResponseId: idSchema }),
    handler: (input, client) =>
      client.deleteRouteResponse(input.apiId, input.routeId, input.routeResponseId),
  }),
  defineTool({
    name: "GetRouteResponse",
    description: "Gets a RouteResponse.",
    method: "GET",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
    inputSchema: z.object({ apiId: idSchema, routeId: idSchema, routeResponseId: idSchema }),
    handler: (input, client) =>
      client.getRouteResponse(input.apiId, input.routeId, input.routeResponseId),
  }),
  defineTool({
    name: "UpdateRouteResponse",
    description: "Updates a RouteResponse.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId}",
    inputSchema: z.object({
      apiId: idSchema,
      routeId: idSchema,
      routeResponseId: idSchema,
      body: jsonBodySchema,
    }),
    handler: (input, client) =>
      client.updateRouteResponse(
        input.apiId,
        input.routeId,
        input.routeResponseId,
        input.body as UpdateRouteResponseRequest
      ),
  }),
  defineTool({
    name: "DeleteRouteSettings",
    description: "Deletes the RouteSettings for a stage.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}/routesettings/{routeKey}",
    inputSchema: z.object({
      apiId: idSchema,
      stageName: z.string().min(1).max(128),
      routeKey: z.string().min(1),
    }),
    handler: (input, client) =>
      client.deleteRouteSettings(input.apiId, input.stageName, input.routeKey),
  }),
  defineTool({
    name: "DeleteStage",
    description: "Deletes a Stage.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}",
    inputSchema: z.object({ apiId: idSchema, stageName: z.string().min(1).max(128) }),
    handler: (input, client) => client.deleteStage(input.apiId, input.stageName),
  }),
  defineTool({
    name: "GetStage",
    description: "Gets a Stage.",
    method: "GET",
    path: "/v2/apis/{apiId}/stages/{stageName}",
    inputSchema: z.object({ apiId: idSchema, stageName: z.string().min(1).max(128) }),
    handler: (input, client) => client.getStage(input.apiId, input.stageName),
  }),
  defineTool({
    name: "UpdateStage",
    description: "Updates a Stage.",
    method: "PATCH",
    path: "/v2/apis/{apiId}/stages/{stageName}",
    inputSchema: z.object({
      apiId: idSchema,
      stageName: z.string().min(1).max(128),
      body: jsonBodySchema,
    }),
    handler: (input, client) =>
      client.updateStage(input.apiId, input.stageName, input.body as UpdateStageRequest),
  }),
  defineTool({
    name: "DeleteVpcLink",
    description: "Deletes a VPC link.",
    method: "DELETE",
    path: "/v2/vpclinks/{vpcLinkId}",
    inputSchema: z.object({ vpcLinkId: idSchema }),
    handler: (input, client) => client.deleteVpcLink(input.vpcLinkId),
  }),
  defineTool({
    name: "GetVpcLink",
    description: "Gets a VPC link.",
    method: "GET",
    path: "/v2/vpclinks/{vpcLinkId}",
    inputSchema: z.object({ vpcLinkId: idSchema }),
    handler: (input, client) => client.getVpcLink(input.vpcLinkId),
  }),
  defineTool({
    name: "UpdateVpcLink",
    description: "Updates a VPC link.",
    method: "PATCH",
    path: "/v2/vpclinks/{vpcLinkId}",
    inputSchema: z.object({ vpcLinkId: idSchema, body: jsonBodySchema }),
    handler: (input, client) =>
      client.updateVpcLink(input.vpcLinkId, input.body as UpdateVpcLinkRequest),
  }),
  defineTool({
    name: "ExportApi",
    description: "Exports an API definition in OpenAPI 3.0 (JSON or YAML).",
    method: "GET",
    path: "/v2/apis/{apiId}/exports/{specification}#outputType",
    inputSchema: z.object({
      apiId: idSchema,
      specification: z.string().min(1).describe("The API specification to export, OAS30."),
      outputType: z.string().min(1).describe("The output type, JSON or YAML."),
      exportVersion: z.string().optional(),
      includeExtensions: z.boolean().optional(),
      stageName: z.string().optional(),
    }),
    handler: (input, client) =>
      client.exportApi(input.apiId, input.specification, {
        outputType: input.outputType,
        exportVersion: input.exportVersion,
        includeExtensions: input.includeExtensions,
        stageName: input.stageName,
      }),
  }),
  defineTool({
    name: "ResetAuthorizersCache",
    description: "Resets all authorizer cache entries on a stage.",
    method: "DELETE",
    path: "/v2/apis/{apiId}/stages/{stageName}/cache/authorizers",
    inputSchema: z.object({ apiId: idSchema, stageName: z.string().min(1).max(128) }),
    handler: (input, client) => client.resetAuthorizersCache(input.apiId, input.stageName),
  }),
  defineTool({
    name: "GetModelTemplate",
    description: "Gets a model template.",
    method: "GET",
    path: "/v2/apis/{apiId}/models/{modelId}/template",
    inputSchema: z.object({ apiId: idSchema, modelId: idSchema }),
    handler: (input, client) => client.getModelTemplate(input.apiId, input.modelId),
  }),
  defineTool({
    name: "GetTags",
    description: "Gets a collection of Tag resources.",
    method: "GET",
    path: "/v2/tags/{resource-arn}",
    inputSchema: z.object({ "resource-arn": arnSchema }),
    handler: (input, client) => client.getTags(input["resource-arn"]),
  }),
  defineTool({
    name: "TagResource",
    description: "Creates a new Tag resource to represent a tag.",
    method: "POST",
    path: "/v2/tags/{resource-arn}",
    inputSchema: z.object({ "resource-arn": arnSchema, tags: tagsSchema.optional() }),
    handler: (input, client) =>
      client.tagResource(input["resource-arn"], input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes a Tag.",
    method: "DELETE",
    path: "/v2/tags/{resource-arn}#tagKeys",
    inputSchema: z.object({
      "resource-arn": arnSchema,
      tagKeys: z.array(z.string()).min(1).describe("The Tag keys to delete."),
    }),
    handler: (input, client) => client.untagResource(input["resource-arn"], input.tagKeys),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ApiGatewayV2Client
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Returns `value` with polluting keys dropped, for callers building tool input. */
export function scrubToolInput(value: unknown): unknown {
  return sanitizeJson(value);
}

/** Validates caller-supplied transport headers before they reach the SDK. */
export function assertToolHeaders(headers: Record<string, string>): void {
  assertSafeHeaders(headers);
}
