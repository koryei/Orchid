/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) and is
 * hardened against SSRF, path traversal, header injection, prototype pollution
 * and payload amplification. The transport, the operation table and the input
 * guards live in the shared `@factory/core` kit, so this file only re-exports.
 */
export {
  VirtualNetworkGatewayClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger/client-impl";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger/endpoints";
export { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger/transport";
export type * from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-08-01-swagger/types";
