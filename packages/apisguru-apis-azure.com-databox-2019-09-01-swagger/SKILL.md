---
name: apisguru-apis-azure-com-databox-2019-09-01-swagger
description: Call the Azure Data Box API (DataBoxManagementClient, version 2019-09-01, 16 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-azure.com-databox-2019-09-01-swagger. Use when a task mentions Azure Data Box, shipping a physical device to import data into Azure, or operations such as jobs_list, jobs_get, jobs_create, jobs_cancel or service_validate_address.
---

# Azure Data Box

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about Azure Data Box jobs: ordering a device to move data into Azure, checking a job's status or progress, changing a job, cancelling it, booking a shipment pick-up, reading a job's credentials, or checking which SKUs (device models: DataBox, DataBoxDisk, DataBoxHeavy) a region supports. The OpenAPI document calls the API `DataBoxManagementClient`.

Concrete requests that should trigger it:

- "List my Data Box jobs" or "what is the status of job X" → `jobs_list`, `jobs_list_by_resource_group`, `jobs_get`.
- "Create / update / delete a Data Box order" → `jobs_create`, `jobs_update`, `jobs_delete`.
- "Cancel my Data Box job" → `jobs_cancel`.
- "Book a pick-up for the return shipment" → `jobs_book_shipment_pick_up`.
- "Get the device password or share credentials" → `jobs_list_credentials`.
- "Which Data Box devices can I order in westus" → `service_list_available_skus`, `service_list_available_skus_by_resource_group`.
- "When can my order be scheduled, and who ships it" → `service_region_configuration`.
- "Is this shipping address valid" → `service_validate_address` (deprecated in the OpenAPI document, but still the only address check).
- "Check everything before I create the order" → `service_validate_inputs`, `service_validate_inputs_by_resource_group`.
- "What can the Data Box API do" → `operations_list`.

Do not use it for other Azure services, and do not use it to move the data itself: the copy runs on the physical device, not through this API.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-databox-2019-09-01-swagger/src/client.ts`. `OrchidClient` has one method per operation, and `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-databox-2019-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpServer(client)` gives you `listTools()` and `callTool(name, input)`.
3. Base URL: `https://management.azure.com`. Every call needs an `api-version` query parameter, which the client adds for you (default `2019-09-01`).
4. Authentication: OAuth 2.0 bearer token (`azure_auth`, implicit flow, scope `user_impersonation`). The client does not sign in; pass `headers: { Authorization: "Bearer ..." }`.
5. Most job operations need `resourceGroupName` and `jobName` (3 to 24 characters: letters, digits, underscore, dash, dot). `subscriptionId` can be set on the client or passed per call.

## Operations (16)

- `operations_list` (`Operations_List`) — `GET /providers/Microsoft.DataBox/operations`: list the supported operations.
- `jobs_list` (`Jobs_List`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs`: list jobs in the subscription. Supports `skipToken`.
- `service_list_available_skus` (`Service_ListAvailableSkus`) — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus`: available SKUs for a location.
- `service_region_configuration` (`Service_RegionConfiguration`) — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/regionConfiguration`: schedule and transport options for a region.
- `service_validate_address` (`Service_ValidateAddress`) — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress`: validate a shipping address (deprecated).
- `service_validate_inputs` (`Service_ValidateInputs`) — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateInputs`: pre-creation validations for the subscription.
- `jobs_list_by_resource_group` (`Jobs_ListByResourceGroup`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs`: list jobs in a resource group.
- `jobs_get` (`Jobs_Get`) — `GET .../jobs/{jobName}`: read one job. Pass `expand: "details"` for stage details.
- `jobs_create` (`Jobs_Create`) — `PUT .../jobs/{jobName}`: create a job from a `JobResource` body.
- `jobs_delete` (`Jobs_Delete`) — `DELETE .../jobs/{jobName}`: delete a job.
- `jobs_update` (`Jobs_Update`) — `PATCH .../jobs/{jobName}`: patch a job. Optional `ifMatch` sends an `If-Match` ETag.
- `jobs_book_shipment_pick_up` (`Jobs_BookShipmentPickUp`) — `POST .../jobs/{jobName}/bookShipmentPickUp`: book a pick-up window with `startTime`, `endTime` and `shipmentLocation`.
- `jobs_cancel` (`Jobs_Cancel`) — `POST .../jobs/{jobName}/cancel`: cancel with a `reason`.
- `jobs_list_credentials` (`Jobs_ListCredentials`) — `POST .../jobs/{jobName}/listCredentials`: unencrypted device and share credentials.
- `service_list_available_skus_by_resource_group` (`Service_ListAvailableSkusByResourceGroup`) — `POST .../resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/locations/{location}/availableSkus`: available SKUs for a resource group.
- `service_validate_inputs_by_resource_group` (`Service_ValidateInputsByResourceGroup`) — `POST .../resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/locations/{location}/validateInputs`: pre-creation validations for a resource group.

## Behavior to expect

- Failures throw `ApiError` with `status` and `body`; MCP tool handlers return `{ isError: true, content: [{ type: "text", text: "400: ..." }] }` instead of throwing.
- 429, 502, 503 and 504 responses and network errors are retried (2 retries by default), honouring `Retry-After`.
- Path values with `..`, `\` or a line break are rejected before any request is sent.
- `jobs_delete` and `jobs_cancel` resolve to `undefined` on success.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-databox-2019-09-01-swagger/`.
