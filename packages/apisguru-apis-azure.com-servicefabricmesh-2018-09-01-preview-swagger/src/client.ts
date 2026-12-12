/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Mesh Management
 * API (`apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger`).
 *
 * The request engine, the endpoint table, the type surface and the MCP tool
 * factory live in `@factory/core`, so this package only keeps its thin public
 * entry point. Built exclusively on Web Standards: `fetch`, `URL`, `Headers`
 * and `AbortController`. No runtime npm dependencies.
 */
export { ApiError, ServiceFabricMeshClient, createClient } from "@factory/core/kits/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/transport";
export type { OperationMethods } from "@factory/core/kits/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/transport";
export { BY_OPERATION, SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/table";
export type { EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/table";
export type * from "@factory/core/kits/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/types";
export type { MeshOperations } from "@factory/core/kits/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/surface";
