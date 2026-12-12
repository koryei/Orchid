---
name: apisguru-apis-redhat-com-catalog-inventory-1-0-0-openapi
description: Call the Catalog Inventory API (version 1.0.0, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-redhat.com-cataloginventory-1.0.0-openapi. Use when a task mentions Catalog Inventory or operations such as postGraphQL, getDocumentation, listServiceCredentialTypes.
---

# Catalog Inventory

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Catalog Inventory API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloud.redhat.com/{basePath}`.
4. Authentication: HTTP Basic (`UserSecurity`).

## Operations (25 of 38 shown)

- `postGraphQL` — `POST /graphql`: Perform a GraphQL Query
- `getDocumentation` — `GET /openapi.json`: Return this API document in JSON format
- `listServiceCredentialTypes` — `GET /service_credential_types`: List ServiceCredentialTypes
- `showServiceCredentialType` — `GET /service_credential_types/{id}`: Show an existing ServiceCredentialType
- `listServiceCredentials` — `GET /service_credentials`: List ServiceCredentials
- `showServiceCredential` — `GET /service_credentials/{id}`: Show an existing ServiceCredential
- `listServiceInstances` — `GET /service_instances`: List ServiceInstances
- `showServiceInstance` — `GET /service_instances/{id}`: Show an existing ServiceInstance
- `listServiceInventories` — `GET /service_inventories`: List ServiceInventories
- `showServiceInventory` — `GET /service_inventories/{id}`: Show an existing ServiceInventory
- `tagServiceInventory` — `POST /service_inventories/{id}/tag`: Tag a ServiceInventory
- `listServiceInventoryTags` — `GET /service_inventories/{id}/tags`: List Tags for ServiceInventory
- `untagServiceInventory` — `POST /service_inventories/{id}/untag`: Untag a ServiceInventory
- `listServiceOfferingNodes` — `GET /service_offering_nodes`: List ServiceOfferingNodes
- `showServiceOfferingNode` — `GET /service_offering_nodes/{id}`: Show an existing ServiceOfferingNode
- `listServiceOfferings` — `GET /service_offerings`: List ServiceOfferings
- `showServiceOffering` — `GET /service_offerings/{id}`: Show an existing ServiceOffering
- `appliedInventoriesTagsForServiceOffering` — `POST /service_offerings/{id}/applied_inventories_tags`: Invokes computing of ServiceInventories tags for given ServiceOffering
- `orderServiceOffering` — `POST /service_offerings/{id}/order`: Order an existing ServiceOffering
- `listServiceOfferingServiceInstances` — `GET /service_offerings/{id}/service_instances`: List ServiceInstances for ServiceOffering
- `listServiceOfferingServiceOfferingNodes` — `GET /service_offerings/{id}/service_offering_nodes`: List ServiceOfferingNodes for ServiceOffering
- `listServiceOfferingServicePlans` — `GET /service_offerings/{id}/service_plans`: List ServicePlans for ServiceOffering
- `listServicePlans` — `GET /service_plans`: List ServicePlans
- `showServicePlan` — `GET /service_plans/{id}`: Show an existing ServicePlan
- `listSources` — `GET /sources`: List Sources

## Verify

Run `bun test` inside `packages/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi/`.
