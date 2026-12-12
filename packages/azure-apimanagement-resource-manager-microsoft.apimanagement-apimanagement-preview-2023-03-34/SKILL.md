---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-542b7
description: Call the ApiManagementClient API (version 2023-03-01-preview, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-34. Use when a task mentions ApiManagementClient, an Azure API Management gateway, or operations such as Gateway_ListByService, Gateway_Get, Gateway_CreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about the gateway resources of an Azure API Management service and you want a typed client or ready-made MCP tools instead of writing HTTPS calls to `https://management.azure.com` by hand.

Trigger phrases that should bring you here:

- "List the gateways in my API Management service" or "show me gateway gw-1" (`list_gateways`, `get_gateway`).
- "Create a gateway", "update the gateway description", "delete gateway gw-1" (`create_or_update_gateway`, `update_gateway`, `delete_gateway`).
- "Has this gateway changed?" or "get the ETag of the gateway" (`get_gateway_entity_tag`).
- "Rotate the primary key of the gateway", "read the gateway keys", "get a shared access token for the gateway" (`regenerate_gateway_key`, `list_gateway_keys`, `generate_gateway_token`).
- "Add a hostname to the gateway", "list the gateway hostnames", "remove hostname hc-1" (`create_or_update_hostname_configuration`, `list_gateway_hostname_configurations`, `delete_hostname_configuration`).
- "Attach API api-1 to the gateway", "which APIs are on this gateway?", "detach an API from the gateway" (`create_or_update_gateway_api`, `list_gateway_apis`, `delete_gateway_api`).
- "Trust certificate cert-1 on the gateway", "list the gateway certificate authorities", "untrust a certificate" (`create_or_update_certificate_authority`, `list_gateway_certificate_authorities`, `delete_certificate_authority`).
- "Issue debug credentials for the gateway", "invalidate the gateway debug credentials", "fetch the gateway trace" (`list_debug_credentials`, `invalidate_debug_credentials`, `list_gateway_trace`).

Do not use it for APIs, products, policies, subscriptions or other API Management resources outside the gateway entity: this package covers the gateway operations only.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-34/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-34/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `callMcpTool(name, args, client)` runs one by name.
3. Base URL: `https://management.azure.com`. Every request carries `api-version=2023-03-01-preview`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass `token` or a `getToken` function to `new ApiManagementClient(...)`.
5. Every call needs `subscriptionId`, `resourceGroupName` and `serviceName`; most also need `gatewayId`, and some need `hcId`, `apiId` or `certificateId`.

## Operations (26)

- `Gateway_ListByService` (`list_gateways`) - `GET .../gateways`: Lists a collection of gateways registered with service instance.
- `Gateway_GetEntityTag` (`get_gateway_entity_tag`) - `HEAD .../gateways/{gatewayId}`: Gets the entity state (Etag) version of the Gateway specified by its identifier.
- `Gateway_Get` (`get_gateway`) - `GET .../gateways/{gatewayId}`: Gets the details of the Gateway specified by its identifier.
- `Gateway_CreateOrUpdate` (`create_or_update_gateway`) - `PUT .../gateways/{gatewayId}`: Creates or updates a Gateway to be used in Api Management instance.
- `Gateway_Update` (`update_gateway`) - `PATCH .../gateways/{gatewayId}`: Updates the details of the gateway specified by its identifier.
- `Gateway_Delete` (`delete_gateway`) - `DELETE .../gateways/{gatewayId}`: Deletes specific Gateway.
- `Gateway_ListKeys` (`list_gateway_keys`) - `POST .../gateways/{gatewayId}/listKeys`: Retrieves gateway keys.
- `Gateway_RegenerateKey` (`regenerate_gateway_key`) - `POST .../gateways/{gatewayId}/regenerateKey`: Regenerates specified gateway key invalidating any tokens created with it.
- `Gateway_GenerateToken` (`generate_gateway_token`) - `POST .../gateways/{gatewayId}/generateToken`: Gets the Shared Access Authorization Token for the gateway.
- `Gateway_InvalidateDebugCredentials` (`invalidate_debug_credentials`) - `POST .../gateways/{gatewayId}/invalidateDebugCredentials`: Action is invalidating all debug credentials issued for gateway.
- `Gateway_ListDebugCredentials` (`list_debug_credentials`) - `POST .../gateways/{gatewayId}/listDebugCredentials`: Create new debug credentials for gateway.
- `Gateway_ListTrace` (`list_gateway_trace`) - `POST .../gateways/{gatewayId}/listTrace`: Fetches trace collected by gateway.
- `GatewayHostnameConfiguration_ListByService` (`list_gateway_hostname_configurations`) - `GET .../gateways/{gatewayId}/hostnameConfigurations`: Lists the collection of hostname configurations for the specified gateway.
- `GatewayHostnameConfiguration_GetEntityTag` (`get_hostname_configuration_entity_tag`) - `HEAD .../gateways/{gatewayId}/hostnameConfigurations/{hcId}`: Checks that hostname configuration entity specified by identifier exists for specified Gateway.
- `GatewayHostnameConfiguration_Get` (`get_hostname_configuration`) - `GET .../gateways/{gatewayId}/hostnameConfigurations/{hcId}`: Get details of a hostname configuration.
- `GatewayHostnameConfiguration_CreateOrUpdate` (`create_or_update_hostname_configuration`) - `PUT .../gateways/{gatewayId}/hostnameConfigurations/{hcId}`: Creates of updates hostname configuration for a Gateway.
- `GatewayHostnameConfiguration_Delete` (`delete_hostname_configuration`) - `DELETE .../gateways/{gatewayId}/hostnameConfigurations/{hcId}`: Deletes the specified hostname configuration from the specified Gateway.
- `GatewayApi_ListByService` (`list_gateway_apis`) - `GET .../gateways/{gatewayId}/apis`: Lists a collection of the APIs associated with a gateway.
- `GatewayApi_GetEntityTag` (`get_gateway_api_entity_tag`) - `HEAD .../gateways/{gatewayId}/apis/{apiId}`: Checks that API entity specified by identifier is associated with the Gateway entity.
- `GatewayApi_CreateOrUpdate` (`create_or_update_gateway_api`) - `PUT .../gateways/{gatewayId}/apis/{apiId}`: Adds an API to the specified Gateway.
- `GatewayApi_Delete` (`delete_gateway_api`) - `DELETE .../gateways/{gatewayId}/apis/{apiId}`: Deletes the specified API from the specified Gateway.
- `GatewayCertificateAuthority_ListByService` (`list_gateway_certificate_authorities`) - `GET .../gateways/{gatewayId}/certificateAuthorities`: Lists the collection of Certificate Authorities for the specified Gateway entity.
- `GatewayCertificateAuthority_GetEntityTag` (`get_certificate_authority_entity_tag`) - `HEAD .../gateways/{gatewayId}/certificateAuthorities/{certificateId}`: Checks if Certificate entity is assigned to Gateway entity as Certificate Authority.
- `GatewayCertificateAuthority_Get` (`get_certificate_authority`) - `GET .../gateways/{gatewayId}/certificateAuthorities/{certificateId}`: Get assigned Gateway Certificate Authority details.
- `GatewayCertificateAuthority_CreateOrUpdate` (`create_or_update_certificate_authority`) - `PUT .../gateways/{gatewayId}/certificateAuthorities/{certificateId}`: Assign Certificate entity to Gateway entity as Certificate Authority.
- `GatewayCertificateAuthority_Delete` (`delete_certificate_authority`) - `DELETE .../gateways/{gatewayId}/certificateAuthorities/{certificateId}`: Remove relationship between Certificate Authority and Gateway entity.

`...` stands for `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-34/`.
