---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-fbbc1
description: Call the ApiManagementClient API (version 2022-04-01-preview, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-32. Use when a task mentions ApiManagementClient or operations such as GatewayListByService, GatewayGet, GatewayCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when a task involves gateways in an Azure API Management service and you want a typed client
or ready-made MCP tools instead of writing HTTP calls by hand. The API is the Azure Resource Manager
(REST) API for the Gateway resource, version `2022-04-01-preview`.

Typical requests that should trigger this package:

- "List the gateways in my API Management service" / "which gateways are registered?" →
  `gatewayListByService` (`Gateway_ListByService`).
- "Show me the details of gateway gw-1" / "does this gateway exist?" → `gatewayGet`
  (`Gateway_Get`), or `gatewayGetEntityTag` (`Gateway_GetEntityTag`) when you only need its ETag.
- "Create a gateway" / "update the gateway description" / "delete the gateway" →
  `gatewayCreateOrUpdate`, `gatewayUpdate`, `gatewayDelete`.
- "Get the gateway keys" / "rotate the primary key" / "issue a shared access token for the gateway" →
  `gatewayListKeys`, `gatewayRegenerateKey`, `gatewayGenerateToken`.
- "Which hostnames are configured on this gateway?" / "add a custom hostname with TLS 1.2" →
  `gatewayHostnameConfigurationListByService`, `gatewayHostnameConfigurationCreateOrUpdate`,
  `gatewayHostnameConfigurationGet`, `gatewayHostnameConfigurationDelete`.
- "Which APIs are attached to the gateway?" / "attach API petstore to the gateway" / "detach it" →
  `gatewayApiListByService`, `gatewayApiCreateOrUpdate`, `gatewayApiDelete`.
- "List the certificate authorities the gateway trusts" / "trust this certificate on the gateway" /
  "stop trusting it" → `gatewayCertificateAuthorityListByService`,
  `gatewayCertificateAuthorityCreateOrUpdate`, `gatewayCertificateAuthorityDelete`.

Do not use it for other Azure services, or for API Management resources other than gateways
(APIs, policies, products, subscriptions) that are not in the spec this package was built from.

## How to use it

1. SDK: the client lives in `src/client.ts` of this package. `SDK_ENDPOINTS` lists every operation
   (method, path, operation id); `OrchidClient` has one camelCase method per operation, such as
   `client.gatewayListKeys(...)`.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod
   input schema, named in snake case after the operation, such as `gateway_list_keys`. Call them with
   `createMcpServer(client).callTool("gateway_list_keys", input)`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass the bearer token as `accessToken` in the client
   options.
5. Every call needs `subscriptionId`, `resourceGroupName` and `serviceName`; entity calls add
   `gatewayId`, and nested calls add `hcId`, `apiId` or `certificateId`.
6. Writes that accept `If-Match` take it in the per-call options (`{ ifMatch: etag }`), and list
   operations accept `filter`, `top` and `skip`.

## Operations (23)

Every operation, with its method and path. The shared prefix
`/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`
is written `...` below.

- `Gateway_ListByService` — `GET .../gateways`: lists gateways registered with the service.
- `Gateway_GetEntityTag` — `HEAD .../gateways/{gatewayId}`: gets the ETag of the gateway.
- `Gateway_Get` — `GET .../gateways/{gatewayId}`: gets the gateway details.
- `Gateway_CreateOrUpdate` — `PUT .../gateways/{gatewayId}`: creates or updates a gateway.
- `Gateway_Update` — `PATCH .../gateways/{gatewayId}`: updates the gateway details.
- `Gateway_Delete` — `DELETE .../gateways/{gatewayId}`: deletes the gateway.
- `Gateway_ListKeys` — `POST .../gateways/{gatewayId}/listKeys`: retrieves the gateway keys.
- `Gateway_RegenerateKey` — `POST .../gateways/{gatewayId}/regenerateKey`: regenerates a gateway key.
- `Gateway_GenerateToken` — `POST .../gateways/{gatewayId}/generateToken`: gets a shared access token.
- `GatewayHostnameConfiguration_ListByService` — `GET .../gateways/{gatewayId}/hostnameConfigurations`:
  lists the hostname configurations.
- `GatewayHostnameConfiguration_GetEntityTag` — `HEAD .../hostnameConfigurations/{hcId}`: checks the
  hostname configuration exists.
- `GatewayHostnameConfiguration_Get` — `GET .../hostnameConfigurations/{hcId}`: gets its details.
- `GatewayHostnameConfiguration_CreateOrUpdate` — `PUT .../hostnameConfigurations/{hcId}`: creates or
  updates it.
- `GatewayHostnameConfiguration_Delete` — `DELETE .../hostnameConfigurations/{hcId}`: deletes it.
- `GatewayApi_ListByService` — `GET .../gateways/{gatewayId}/apis`: lists the APIs on the gateway.
- `GatewayApi_GetEntityTag` — `HEAD .../apis/{apiId}`: checks the API is associated with the gateway.
- `GatewayApi_CreateOrUpdate` — `PUT .../apis/{apiId}`: adds an API to the gateway.
- `GatewayApi_Delete` — `DELETE .../apis/{apiId}`: removes the API from the gateway.
- `GatewayCertificateAuthority_ListByService` — `GET .../gateways/{gatewayId}/certificateAuthorities`:
  lists the certificate authorities.
- `GatewayCertificateAuthority_GetEntityTag` — `HEAD .../certificateAuthorities/{certificateId}`:
  checks the certificate is assigned as a certificate authority.
- `GatewayCertificateAuthority_Get` — `GET .../certificateAuthorities/{certificateId}`: gets the
  assignment details.
- `GatewayCertificateAuthority_CreateOrUpdate` — `PUT .../certificateAuthorities/{certificateId}`:
  assigns the certificate as a certificate authority.
- `GatewayCertificateAuthority_Delete` — `DELETE .../certificateAuthorities/{certificateId}`:
  removes the assignment.

## Practical notes

- Writes are retried only for `429`, `502`, `503`, `504` and network failures, so a lost response on a
  `POST` such as `Gateway_RegenerateKey` can still have happened on the server. Re-read the entity
  before retrying by hand.
- `Gateway_Update`, `Gateway_Delete`, `GatewayHostnameConfiguration_Delete` and
  `GatewayCertificateAuthority_Delete` require the `If-Match` header in the spec; pass the ETag you
  read with the matching `HEAD` call.
- Read timeouts default to 15 seconds per attempt with 2 retries; raise them for large list calls.

## Verify

Run `bun test` inside
`packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-32/`.
