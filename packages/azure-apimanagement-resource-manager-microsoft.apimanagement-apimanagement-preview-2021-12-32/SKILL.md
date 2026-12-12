---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-84fa8
description: Call the ApiManagementClient API (version 2021-12-01-preview, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32. Use when a task mentions ApiManagementClient or operations such as Gateway_ListByService, Gateway_Get, Gateway_CreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure API Management Gateway API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Triggers

Reach for this package when the request sounds like one of these:

- "List the gateways in my API Management service." → `gatewayListByService` / `gateway_list_by_service`
- "Show the details of gateway gw-1." → `gatewayGet` / `gateway_get`
- "Create or update a gateway, or change its description." → `gatewayCreateOrUpdate`, `gatewayUpdate`
- "Delete gateway gw-1." → `gatewayDelete`
- "What is the ETag of this gateway?" → `gatewayGetEntityTag`
- "Get the gateway keys" or "rotate / regenerate the primary key" → `gatewayListKeys`, `gatewayRegenerateKey`
- "Mint a shared access token for the gateway." → `gatewayGenerateToken`
- "Which hostnames does this gateway answer on?" or "add a TLS hostname configuration." → `gatewayHostnameConfigurationListByService`, `gatewayHostnameConfigurationCreateOrUpdate`
- "Attach API orders-api to the gateway" or "remove it again." → `gatewayApiCreateOrUpdate`, `gatewayApiDelete`
- "Trust this certificate authority on the gateway." → `gatewayCertificateAuthorityCreateOrUpdate`

Each one needs `subscriptionId`, `resourceGroupName` and `serviceName`, plus `gatewayId` for anything below the gateway. Writes and deletes accept `ifMatch` for conditional requests.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`, scope `user_impersonation`). Pass the bearer token as `accessToken`.

```ts
import { OrchidClient } from "@orchid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32";

const client = new OrchidClient({ accessToken: "<azure-access-token>" });
const gateway = await client.gatewayGet({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "my-resource-group",
  serviceName: "my-apim-service",
  gatewayId: "my-gateway",
});
```

## Operations (23)

Format: `operationId` (MCP tool) — `METHOD path`.

- `Gateway_ListByService` (`gateway_list_by_service`) — `GET .../gateways`: Lists a collection of gateways registered with service instance.
- `Gateway_Get` (`gateway_get`) — `GET .../gateways/{gatewayId}`: Gets the details of the Gateway specified by its identifier.
- `Gateway_CreateOrUpdate` (`gateway_create_or_update`) — `PUT .../gateways/{gatewayId}`: Creates or updates a Gateway to be used in Api Management instance.
- `Gateway_Delete` (`gateway_delete`) — `DELETE .../gateways/{gatewayId}`: Deletes specific Gateway.
- `Gateway_Update` (`gateway_update`) — `PATCH .../gateways/{gatewayId}`: Updates the details of the gateway specified by its identifier.
- `Gateway_GetEntityTag` (`gateway_get_entity_tag`) — `HEAD .../gateways/{gatewayId}`: Gets the entity state (Etag) version of the Gateway specified by its identifier.
- `Gateway_ListKeys` (`gateway_list_keys`) — `POST .../gateways/{gatewayId}/listKeys`: Retrieves gateway keys.
- `Gateway_RegenerateKey` (`gateway_regenerate_key`) — `POST .../gateways/{gatewayId}/regenerateKey`: Regenerates specified gateway key invalidating any tokens created with it.
- `Gateway_GenerateToken` (`gateway_generate_token`) — `POST .../gateways/{gatewayId}/generateToken`: Gets the Shared Access Authorization Token for the gateway.
- `GatewayHostnameConfiguration_ListByService` (`gateway_hostname_configuration_list_by_service`) — `GET .../hostnameConfigurations`: Lists the collection of hostname configurations for the specified gateway.
- `GatewayHostnameConfiguration_Get` (`gateway_hostname_configuration_get`) — `GET .../hostnameConfigurations/{hcId}`: Get details of a hostname configuration
- `GatewayHostnameConfiguration_CreateOrUpdate` (`gateway_hostname_configuration_create_or_update`) — `PUT .../hostnameConfigurations/{hcId}`: Creates of updates hostname configuration for a Gateway.
- `GatewayHostnameConfiguration_Delete` (`gateway_hostname_configuration_delete`) — `DELETE .../hostnameConfigurations/{hcId}`: Deletes the specified hostname configuration from the specified Gateway.
- `GatewayHostnameConfiguration_GetEntityTag` (`gateway_hostname_configuration_get_entity_tag`) — `HEAD .../hostnameConfigurations/{hcId}`: Checks that hostname configuration entity specified by identifier exists for specified Gateway entity.
- `GatewayApi_ListByService` (`gateway_api_list_by_service`) — `GET .../apis`: Lists a collection of the APIs associated with a gateway.
- `GatewayApi_CreateOrUpdate` (`gateway_api_create_or_update`) — `PUT .../apis/{apiId}`: Adds an API to the specified Gateway.
- `GatewayApi_Delete` (`gateway_api_delete`) — `DELETE .../apis/{apiId}`: Deletes the specified API from the specified Gateway.
- `GatewayApi_GetEntityTag` (`gateway_api_get_entity_tag`) — `HEAD .../apis/{apiId}`: Checks that API entity specified by identifier is associated with the Gateway entity.
- `GatewayCertificateAuthority_ListByService` (`gateway_certificate_authority_list_by_service`) — `GET .../certificateAuthorities`: Lists the collection of Certificate Authorities for the specified Gateway entity.
- `GatewayCertificateAuthority_Get` (`gateway_certificate_authority_get`) — `GET .../certificateAuthorities/{certificateId}`: Get assigned Gateway Certificate Authority details.
- `GatewayCertificateAuthority_CreateOrUpdate` (`gateway_certificate_authority_create_or_update`) — `PUT .../certificateAuthorities/{certificateId}`: Assign Certificate entity to Gateway entity as Certificate Authority.
- `GatewayCertificateAuthority_Delete` (`gateway_certificate_authority_delete`) — `DELETE .../certificateAuthorities/{certificateId}`: Remove relationship between Certificate Authority and Gateway entity.
- `GatewayCertificateAuthority_GetEntityTag` (`gateway_certificate_authority_get_entity_tag`) — `HEAD .../certificateAuthorities/{certificateId}`: Checks if Certificate entity is assigned to Gateway entity as Certificate Authority.

Every path starts with `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32/`.
