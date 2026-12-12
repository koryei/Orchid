/**
 * Zero-dependency TypeScript SDK for the Azure Kusto management API.
 *
 * The request engine, the endpoint table and the type surface live in
 * `@factory/core` so this package only keeps its thin public entry point.
 */

export {
  ApiError,
  KustoClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-azure-kusto-2019-01-21-swagger/transport";
export type * from "@factory/core/kits/apisguru-apis-azure.com-azure-kusto-2019-01-21-swagger/types";
export type { EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-azure-kusto-2019-01-21-swagger/table";
export { ENDPOINTS as SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-azure-kusto-2019-01-21-swagger/table";
