# Endpoint parity map

Generated from `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-21.json`
(7 operations). Both `SDK_ENDPOINTS` in `src/client.ts` and `MCP_TOOLS` in `src/mcp.ts` cover
every row below.

| Method | Path | operationId | SDK method | MCP tool |
| --- | --- | --- | --- | --- |
| GET | `.../service/{serviceName}/backends` | `Backend_ListByService` | `backendListByService` | `backend_list_by_service` |
| HEAD | `.../service/{serviceName}/backends/{backendId}` | `Backend_GetEntityTag` | `backendGetEntityTag` | `backend_get_entity_tag` |
| GET | `.../service/{serviceName}/backends/{backendId}` | `Backend_Get` | `backendGet` | `backend_get` |
| PUT | `.../service/{serviceName}/backends/{backendId}` | `Backend_CreateOrUpdate` | `backendCreateOrUpdate` | `backend_create_or_update` |
| PATCH | `.../service/{serviceName}/backends/{backendId}` | `Backend_Update` | `backendUpdate` | `backend_update` |
| DELETE | `.../service/{serviceName}/backends/{backendId}` | `Backend_Delete` | `backendDelete` | `backend_delete` |
| POST | `.../service/{serviceName}/backends/{backendId}/reconnect` | `Backend_Reconnect` | `backendReconnect` | `backend_reconnect` |

`.../service/{serviceName}` expands to
`/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}`.
