/** One OpenAPI operation: `[method, path, operationId]`. */
import type { EndpointSpec } from "./types";

/** A single endpoint table row. */
export type Row = readonly [string, string, string];

const ARM = "/providers/Microsoft.Peering";
const SUB = `/subscriptions/{subscriptionId}${ARM}`;
const RG = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ARM}`;
const SVC = `${RG}/peeringServices/{peeringServiceName}`;
const PEERING = `${RG}/peerings/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const ROWS: readonly Row[] = [
  ["GET", ARM + "/operations", "Operations_List"],
  ["POST", `${SUB}/CheckServiceProviderAvailability`, "CheckServiceProviderAvailability"],
  ["GET", `${SUB}/legacyPeerings`, "LegacyPeerings_List"],
  ["GET", `${SUB}/peerAsns`, "PeerAsns_ListBySubscription"],
  ["DELETE", `${SUB}/peerAsns/{peerAsnName}`, "PeerAsns_Delete"],
  ["GET", `${SUB}/peerAsns/{peerAsnName}`, "PeerAsns_Get"],
  ["PUT", `${SUB}/peerAsns/{peerAsnName}`, "PeerAsns_CreateOrUpdate"],
  ["GET", `${SUB}/peeringLocations`, "PeeringLocations_List"],
  ["GET", `${SUB}/peeringServiceCountries`, "PeeringServiceCountries_List"],
  ["GET", `${SUB}/peeringServiceLocations`, "PeeringServiceLocations_List"],
  ["GET", `${SUB}/peeringServiceProviders`, "PeeringServiceProviders_List"],
  ["GET", `${SUB}/peeringServices`, "PeeringServices_ListBySubscription"],
  ["GET", `${SUB}/peerings`, "Peerings_ListBySubscription"],
  ["GET", `${RG}/peeringServices`, "PeeringServices_ListByResourceGroup"],
  ["DELETE", SVC, "PeeringServices_Delete"],
  ["GET", SVC, "PeeringServices_Get"],
  ["PATCH", SVC, "PeeringServices_Update"],
  ["PUT", SVC, "PeeringServices_CreateOrUpdate"],
  ["GET", `${SVC}/prefixes`, "Prefixes_ListByPeeringService"],
  ["DELETE", `${SVC}/prefixes/{prefixName}`, "Prefixes_Delete"],
  ["GET", `${SVC}/prefixes/{prefixName}`, "Prefixes_Get"],
  ["PUT", `${SVC}/prefixes/{prefixName}`, "Prefixes_CreateOrUpdate"],
  ["GET", `${RG}/peerings`, "Peerings_ListByResourceGroup"],
  ["DELETE", PEERING, "Peerings_Delete"],
  ["GET", PEERING, "Peerings_Get"],
  ["PATCH", PEERING, "Peerings_Update"],
  ["PUT", PEERING, "Peerings_CreateOrUpdate"],
  ["GET", `${PEERING}/registeredAsns`, "RegisteredAsns_ListByPeering"],
  ["DELETE", `${PEERING}/registeredAsns/{registeredAsnName}`, "RegisteredAsns_Delete"],
  ["GET", `${PEERING}/registeredAsns/{registeredAsnName}`, "RegisteredAsns_Get"],
  ["PUT", `${PEERING}/registeredAsns/{registeredAsnName}`, "RegisteredAsns_CreateOrUpdate"],
  ["GET", `${PEERING}/registeredPrefixes`, "RegisteredPrefixes_ListByPeering"],
  ["DELETE", `${PEERING}/registeredPrefixes/{registeredPrefixName}`, "RegisteredPrefixes_Delete"],
  ["GET", `${PEERING}/registeredPrefixes/{registeredPrefixName}`, "RegisteredPrefixes_Get"],
  ["PUT", `${PEERING}/registeredPrefixes/{registeredPrefixName}`, "RegisteredPrefixes_CreateOrUpdate"],
];

/** Operation id to its table row, built once at module load. */
export const BY_ID: ReadonlyMap<string, Row> = new Map(ROWS.map((row) => [row[2], row]));

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
