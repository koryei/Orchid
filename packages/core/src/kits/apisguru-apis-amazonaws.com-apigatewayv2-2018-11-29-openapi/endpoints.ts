/**
 * Endpoint table for the Amazon API Gateway V2 API (2018-11-29).
 *
 * Every operation is one compact `"METHOD path operationId"` row, in OpenAPI
 * order. The SDK dispatches by row index and the MCP server derives one tool
 * per row, so no verb, path or operation id is ever written twice.
 */
import type { EndpointSpec } from "./transport";

/** Raw rows, in OpenAPI order. A `#name` suffix marks a query-only parameter. */
const ROWS: readonly string[] = [
  "POST /v2/apis CreateApi",
  "GET /v2/apis GetApis",
  "PUT /v2/apis ImportApi",
  "POST /v2/domainnames/{domainName}/apimappings CreateApiMapping",
  "GET /v2/domainnames/{domainName}/apimappings GetApiMappings",
  "POST /v2/apis/{apiId}/authorizers CreateAuthorizer",
  "GET /v2/apis/{apiId}/authorizers GetAuthorizers",
  "POST /v2/apis/{apiId}/deployments CreateDeployment",
  "GET /v2/apis/{apiId}/deployments GetDeployments",
  "POST /v2/domainnames CreateDomainName",
  "GET /v2/domainnames GetDomainNames",
  "POST /v2/apis/{apiId}/integrations CreateIntegration",
  "GET /v2/apis/{apiId}/integrations GetIntegrations",
  "POST /v2/apis/{apiId}/integrations/{integrationId}/integrationresponses CreateIntegrationResponse",
  "GET /v2/apis/{apiId}/integrations/{integrationId}/integrationresponses GetIntegrationResponses",
  "POST /v2/apis/{apiId}/models CreateModel",
  "GET /v2/apis/{apiId}/models GetModels",
  "POST /v2/apis/{apiId}/routes CreateRoute",
  "GET /v2/apis/{apiId}/routes GetRoutes",
  "POST /v2/apis/{apiId}/routes/{routeId}/routeresponses CreateRouteResponse",
  "GET /v2/apis/{apiId}/routes/{routeId}/routeresponses GetRouteResponses",
  "POST /v2/apis/{apiId}/stages CreateStage",
  "GET /v2/apis/{apiId}/stages GetStages",
  "POST /v2/vpclinks CreateVpcLink",
  "GET /v2/vpclinks GetVpcLinks",
  "DELETE /v2/apis/{apiId}/stages/{stageName}/accesslogsettings DeleteAccessLogSettings",
  "DELETE /v2/apis/{apiId} DeleteApi",
  "GET /v2/apis/{apiId} GetApi",
  "PUT /v2/apis/{apiId} ReimportApi",
  "PATCH /v2/apis/{apiId} UpdateApi",
  "DELETE /v2/domainnames/{domainName}/apimappings/{apiMappingId} DeleteApiMapping",
  "GET /v2/domainnames/{domainName}/apimappings/{apiMappingId} GetApiMapping",
  "PATCH /v2/domainnames/{domainName}/apimappings/{apiMappingId} UpdateApiMapping",
  "DELETE /v2/apis/{apiId}/authorizers/{authorizerId} DeleteAuthorizer",
  "GET /v2/apis/{apiId}/authorizers/{authorizerId} GetAuthorizer",
  "PATCH /v2/apis/{apiId}/authorizers/{authorizerId} UpdateAuthorizer",
  "DELETE /v2/apis/{apiId}/cors DeleteCorsConfiguration",
  "DELETE /v2/apis/{apiId}/deployments/{deploymentId} DeleteDeployment",
  "GET /v2/apis/{apiId}/deployments/{deploymentId} GetDeployment",
  "PATCH /v2/apis/{apiId}/deployments/{deploymentId} UpdateDeployment",
  "DELETE /v2/domainnames/{domainName} DeleteDomainName",
  "GET /v2/domainnames/{domainName} GetDomainName",
  "PATCH /v2/domainnames/{domainName} UpdateDomainName",
  "DELETE /v2/apis/{apiId}/integrations/{integrationId} DeleteIntegration",
  "GET /v2/apis/{apiId}/integrations/{integrationId} GetIntegration",
  "PATCH /v2/apis/{apiId}/integrations/{integrationId} UpdateIntegration",
  "DELETE /v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId} DeleteIntegrationResponse",
  "GET /v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId} GetIntegrationResponse",
  "PATCH /v2/apis/{apiId}/integrations/{integrationId}/integrationresponses/{integrationResponseId} UpdateIntegrationResponse",
  "DELETE /v2/apis/{apiId}/models/{modelId} DeleteModel",
  "GET /v2/apis/{apiId}/models/{modelId} GetModel",
  "PATCH /v2/apis/{apiId}/models/{modelId} UpdateModel",
  "DELETE /v2/apis/{apiId}/routes/{routeId} DeleteRoute",
  "GET /v2/apis/{apiId}/routes/{routeId} GetRoute",
  "PATCH /v2/apis/{apiId}/routes/{routeId} UpdateRoute",
  "DELETE /v2/apis/{apiId}/routes/{routeId}/requestparameters/{requestParameterKey} DeleteRouteRequestParameter",
  "DELETE /v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId} DeleteRouteResponse",
  "GET /v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId} GetRouteResponse",
  "PATCH /v2/apis/{apiId}/routes/{routeId}/routeresponses/{routeResponseId} UpdateRouteResponse",
  "DELETE /v2/apis/{apiId}/stages/{stageName}/routesettings/{routeKey} DeleteRouteSettings",
  "DELETE /v2/apis/{apiId}/stages/{stageName} DeleteStage",
  "GET /v2/apis/{apiId}/stages/{stageName} GetStage",
  "PATCH /v2/apis/{apiId}/stages/{stageName} UpdateStage",
  "DELETE /v2/vpclinks/{vpcLinkId} DeleteVpcLink",
  "GET /v2/vpclinks/{vpcLinkId} GetVpcLink",
  "PATCH /v2/vpclinks/{vpcLinkId} UpdateVpcLink",
  "GET /v2/apis/{apiId}/exports/{specification}#outputType ExportApi",
  "DELETE /v2/apis/{apiId}/stages/{stageName}/cache/authorizers ResetAuthorizersCache",
  "GET /v2/apis/{apiId}/models/{modelId}/template GetModelTemplate",
  "GET /v2/tags/{resource-arn} GetTags",
  "POST /v2/tags/{resource-arn} TagResource",
  "DELETE /v2/tags/{resource-arn}#tagKeys UntagResource",
];

/** Every (method, path) pair exposed by the SDK, in OpenAPI order. */
export const ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

/** Names of the `{placeholder}` path parameters of `path`, in order. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}
