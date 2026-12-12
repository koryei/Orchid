/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoute circuit management API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger`).
 *
 * ExpressRoute circuits, authorizations, peerings, connections, ARP/route tables and
 * statistics, using only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The table-driven engine and the operation table live in `@factory/core` so the
 * SDK, the MCP server and every sibling Azure package share one implementation.
 */
import { EXPRESS_ROUTE_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger/endpoints";
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger/types";

export {
  ApiError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  ExpressRouteCircuitClient,
  createClient,
  fillPath,
} from "@factory/core/kits/apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger/client";

export { CIRCUIT_BASE } from "@factory/core/kits/apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger/endpoints";

export type {
  AuthorizationListResult,
  AuthorizationPropertiesFormat,
  ClientOptions,
  EndpointSpec,
  ExpressRouteCircuit,
  ExpressRouteCircuitArpTable,
  ExpressRouteCircuitAuthorization,
  ExpressRouteCircuitConnection,
  ExpressRouteCircuitConnectionListResult,
  ExpressRouteCircuitConnectionPropertiesFormat,
  ExpressRouteCircuitListResult,
  ExpressRouteCircuitPeering,
  ExpressRouteCircuitPeeringConfig,
  ExpressRouteCircuitPeeringListResult,
  ExpressRouteCircuitPeeringPropertiesFormat,
  ExpressRouteCircuitPropertiesFormat,
  ExpressRouteCircuitRoutesTable,
  ExpressRouteCircuitRoutesTableSummary,
  ExpressRouteCircuitServiceProviderProperties,
  ExpressRouteCircuitSku,
  ExpressRouteCircuitStats,
  ExpressRouteCircuitsArpTableListResult,
  ExpressRouteCircuitsRoutesTableListResult,
  ExpressRouteCircuitsRoutesTableSummaryListResult,
  ExpressRouteServiceProvider,
  ExpressRouteServiceProviderBandwidthsOffered,
  ExpressRouteServiceProviderListResult,
  ExpressRouteServiceProviderPropertiesFormat,
  FetchLike,
  Ipv6ExpressRouteCircuitPeeringConfig,
  QueryValue,
  RequestOptions,
  Resource,
  SubResource,
  TagsObject,
} from "@factory/core/kits/apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger/types";

/** 100% of the operations defined in the ExpressRoute circuit OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = EXPRESS_ROUTE_ENDPOINTS;
