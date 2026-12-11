/**
 * Table of every (METHOD, path, operationId) declared by the
 * Microsoft.ApiManagement aigateways OpenAPI document (2026-11-01).
 * Both the SDK manifest and the MCP tool list are derived from this table.
 */

export type EndpointRow = readonly [method: string, path: string, operationId: string];

const GW = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/aigateways";
const WS = `${GW}/{aiGatewayName}/workspaces/{workspaceName}`;

export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.ApiManagement/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/aigateways", "AiGatewayResources_ListBySubscription"],
  ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/checkNameAvailability", "AiGatewayNameAvailabilityOperations_CheckNameAvailability"],
  ["GET", GW, "AiGatewayResources_ListByResourceGroup"],
  ["GET", `${GW}/{aiGatewayName}`, "AiGatewayResources_Get"],
  ["PUT", `${GW}/{aiGatewayName}`, "AiGatewayResources_CreateOrUpdate"],
  ["PATCH", `${GW}/{aiGatewayName}`, "AiGatewayResources_Update"],
  ["DELETE", `${GW}/{aiGatewayName}`, "AiGatewayResources_Delete"],

  ["GET", `${GW}/{aiGatewayName}/apiKeys`, "AiGatewayApiKeyResources_ListByAiGateway"],
  ["GET", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}`, "AiGatewayApiKeyResources_Get"],
  ["PUT", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}`, "AiGatewayApiKeyResources_CreateOrUpdate"],
  ["PATCH", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}`, "AiGatewayApiKeyResources_Update"],
  ["DELETE", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}`, "AiGatewayApiKeyResources_Delete"],
  ["HEAD", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}`, "AiGatewayApiKeyResources_CheckExistence"],
  ["POST", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}/listSecrets`, "AiGatewayApiKeyResources_ListSecrets"],
  ["POST", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}/regeneratePrimaryKey`, "AiGatewayApiKeyResources_RegeneratePrimaryKey"],
  ["POST", `${GW}/{aiGatewayName}/apiKeys/{apiKeyName}/regenerateSecondaryKey`, "AiGatewayApiKeyResources_RegenerateSecondaryKey"],

  ["GET", `${GW}/{aiGatewayName}/privateEndpointConnections`, "AiGatewayPrivateEndpointConnections_ListByAiGateway"],
  ["GET", `${GW}/{aiGatewayName}/privateEndpointConnections/{privateEndpointConnectionName}`, "AiGatewayPrivateEndpointConnections_Get"],
  ["PUT", `${GW}/{aiGatewayName}/privateEndpointConnections/{privateEndpointConnectionName}`, "AiGatewayPrivateEndpointConnections_CreateOrUpdate"],
  ["DELETE", `${GW}/{aiGatewayName}/privateEndpointConnections/{privateEndpointConnectionName}`, "AiGatewayPrivateEndpointConnections_Delete"],
  ["GET", `${GW}/{aiGatewayName}/privateLinkResources`, "AiGatewayPrivateLinkResources_ListByAiGateway"],
  ["GET", `${GW}/{aiGatewayName}/privateLinkResources/{privateLinkResourceName}`, "AiGatewayPrivateLinkResources_Get"],

  ["GET", `${GW}/{aiGatewayName}/workspaces`, "AiGatewayWorkspaceResources_ListByAiGateway"],
  ["GET", WS, "AiGatewayWorkspaceResources_Get"],
  ["PATCH", WS, "AiGatewayWorkspaceResources_Update"],
  ["HEAD", WS, "AiGatewayWorkspaceResources_CheckExistence"],

  ["GET", `${WS}/aliases`, "AiGatewayAliasResources_ListByWorkspace"],
  ["GET", `${WS}/aliases/{aliasId}`, "AiGatewayAliasResources_Get"],
  ["PUT", `${WS}/aliases/{aliasId}`, "AiGatewayAliasResources_CreateOrUpdate"],
  ["PATCH", `${WS}/aliases/{aliasId}`, "AiGatewayAliasResources_Update"],
  ["DELETE", `${WS}/aliases/{aliasId}`, "AiGatewayAliasResources_Delete"],
  ["HEAD", `${WS}/aliases/{aliasId}`, "AiGatewayAliasResources_CheckExistence"],

  ["GET", `${WS}/modelProviders`, "AiGatewayModelProviderResources_ListByWorkspace"],
  ["GET", `${WS}/modelProviders/{modelProviderName}`, "AiGatewayModelProviderResources_Get"],
  ["PUT", `${WS}/modelProviders/{modelProviderName}`, "AiGatewayModelProviderResources_CreateOrUpdate"],
  ["PATCH", `${WS}/modelProviders/{modelProviderName}`, "AiGatewayModelProviderResources_Update"],
  ["DELETE", `${WS}/modelProviders/{modelProviderName}`, "AiGatewayModelProviderResources_Delete"],
  ["HEAD", `${WS}/modelProviders/{modelProviderName}`, "AiGatewayModelProviderResources_CheckExistence"],
  ["POST", `${WS}/modelProviders/{modelProviderName}/listSecrets`, "AiGatewayModelProviderResources_ListSecrets"],
  ["GET", `${WS}/modelProviders/{modelProviderName}/models`, "AiGatewayModelResources_ListByModelProvider"],
  ["GET", `${WS}/modelProviders/{modelProviderName}/models/{modelName}`, "AiGatewayModelResources_Get"],
  ["PUT", `${WS}/modelProviders/{modelProviderName}/models/{modelName}`, "AiGatewayModelResources_CreateOrUpdate"],
  ["PATCH", `${WS}/modelProviders/{modelProviderName}/models/{modelName}`, "AiGatewayModelResources_Update"],
  ["DELETE", `${WS}/modelProviders/{modelProviderName}/models/{modelName}`, "AiGatewayModelResources_Delete"],
  ["HEAD", `${WS}/modelProviders/{modelProviderName}/models/{modelName}`, "AiGatewayModelResources_CheckExistence"],

  ["GET", `${WS}/models`, "AiGatewayWorkspaceModelOperations_ListByWorkspace"],
  ["GET", `${WS}/telemetryExporters`, "AiGatewayTelemetryExporterResources_ListByWorkspace"],
  ["GET", `${WS}/telemetryExporters/{telemetryExporterName}`, "AiGatewayTelemetryExporterResources_Get"],
  ["PUT", `${WS}/telemetryExporters/{telemetryExporterName}`, "AiGatewayTelemetryExporterResources_CreateOrUpdate"],
  ["PATCH", `${WS}/telemetryExporters/{telemetryExporterName}`, "AiGatewayTelemetryExporterResources_Update"],
  ["DELETE", `${WS}/telemetryExporters/{telemetryExporterName}`, "AiGatewayTelemetryExporterResources_Delete"],
  ["HEAD", `${WS}/telemetryExporters/{telemetryExporterName}`, "AiGatewayTelemetryExporterResources_CheckExistence"],

  ["GET", `${WS}/toolServers`, "AiGatewayToolServerResources_ListByWorkspace"],
  ["GET", `${WS}/toolServers/{toolServerName}`, "AiGatewayToolServerResources_Get"],
  ["PUT", `${WS}/toolServers/{toolServerName}`, "AiGatewayToolServerResources_CreateOrUpdate"],
  ["PATCH", `${WS}/toolServers/{toolServerName}`, "AiGatewayToolServerResources_Update"],
  ["DELETE", `${WS}/toolServers/{toolServerName}`, "AiGatewayToolServerResources_Delete"],
  ["HEAD", `${WS}/toolServers/{toolServerName}`, "AiGatewayToolServerResources_CheckExistence"],
  ["POST", `${WS}/toolServers/{toolServerName}/getOauth2LoginLinks`, "AiGatewayToolServerResources_GetOauth2LoginLinks"],
  ["POST", `${WS}/toolServers/{toolServerName}/listSecrets`, "AiGatewayToolServerResources_ListSecrets"],
];

/** Every `{name}` placeholder of a path template, in declaration order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  const re = /\{([^{}]+)\}/g;
  let match = re.exec(template);
  while (match) {
    const name = match[1];
    if (name && !names.includes(name)) names.push(name);
    match = re.exec(template);
  }
  return names;
}

/** Substitute `{name}` placeholders with URI-encoded values. */
export function resolvePath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^{}]+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === undefined ? whole : encodeURIComponent(String(value));
  });
}
