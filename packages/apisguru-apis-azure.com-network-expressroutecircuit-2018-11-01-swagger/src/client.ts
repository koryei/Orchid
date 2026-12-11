/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  ApiError,
  OrchidHttpClient,
  type ClientOptions,
  type FetchLike,
  type PathValue,
  type QueryValue,
  type RawRequestOptions,
  type RequestOptions,
} from "./http";
import { sanitizePathParam } from "./security";

export { ApiError };
export type { ClientOptions, FetchLike, PathValue, QueryValue, RawRequestOptions, RequestOptions };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
    operationId: "ExpressRouteCircuits_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
    operationId: "ExpressRouteServiceProviders_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
    operationId: "ExpressRouteCircuits_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
    operationId: "ExpressRouteCircuitPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections",
    operationId: "ExpressRouteCircuitConnections_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
    operationId: "ExpressRouteCircuits_GetPeeringStats",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
    operationId: "ExpressRouteCircuits_GetStats",
  },
];

/** Any JSON value returned by the Azure REST API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic";
  readonly family?: "UnlimitedData" | "MeteredData";
}

/** Service provider properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitProperties {
  readonly allowClassicOperations?: boolean;
  readonly allowGlobalReach?: boolean;
  readonly circuitProvisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProvisioningState?:
    | "NotProvisioned"
    | "Provisioning"
    | "Provisioned"
    | "Deprovisioning";
  readonly stag?: number;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
}

/** An ExpressRoute circuit resource. */
export interface ExpressRouteCircuit extends AzureResource {
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: ExpressRouteCircuitProperties;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Authorization in an ExpressRoute circuit. */
export interface ExpressRouteCircuitAuthorization extends AzureResource {
  readonly properties?: {
    readonly authorizationKey?: string;
    readonly authorizationUseStatus?: "Available" | "InUse";
    readonly provisioningState?: string;
  };
}

/** Peering in an ExpressRoute circuit. */
export interface ExpressRouteCircuitPeering extends AzureResource {
  readonly properties?: {
    readonly azureASN?: number;
    readonly gatewayManagerEtag?: string;
    readonly lastModifiedBy?: string;
    readonly peerASN?: number;
    readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
    readonly primaryAzurePort?: string;
    readonly primaryPeerAddressPrefix?: string;
    readonly provisioningState?: string;
    readonly secondaryAzurePort?: string;
    readonly secondaryPeerAddressPrefix?: string;
    readonly sharedKey?: string;
    readonly state?: "Disabled" | "Enabled";
    readonly vlanId?: number;
    readonly connections?: readonly ExpressRouteCircuitConnection[];
  };
}

/** Global reach connection in an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitConnection extends AzureResource {
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly authorizationKey?: string;
    readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected";
    readonly provisioningState?: string;
  };
}

/** Traffic statistics of a circuit or peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** A single ARP table entry. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** A single routes table entry. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** A single routes table summary entry. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** ExpressRoute service provider resource. */
export interface ExpressRouteServiceProvider extends AzureResource {
  readonly properties?: {
    readonly bandwidthsOffered?: readonly { readonly offerName?: string; readonly valueInMbps?: number }[];
    readonly peeringLocations?: readonly string[];
    readonly provisioningState?: string;
  };
}

/** Standard Azure list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ token: azureToken });
 * const circuit = await client.circuits.get("sub", "rg", "circuit");
 */
export class OrchidClient extends OrchidHttpClient {
  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${sanitizePathParam(subscriptionId)}`;
  }

  private circuitPath(subscriptionId: string, resourceGroupName: string, circuitName?: string): string {
    const base = `${this.subscriptionPath(subscriptionId)}/resourceGroups/${sanitizePathParam(resourceGroupName)}/providers/Microsoft.Network/expressRouteCircuits`;
    return circuitName === undefined ? base : `${base}/${sanitizePathParam(circuitName)}`;
  }

  /** ExpressRoute circuit collection operations. */
  readonly circuits = {
    listAll: (subscriptionId: string, options: RequestOptions = {}): Promise<ListResult<ExpressRouteCircuit>> =>
      this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits", {
        pathParams: { subscriptionId },
        signal: options.signal,
      }),
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuit>> =>
      this.request(
        "GET",
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
        { pathParams: { subscriptionId, resourceGroupName }, signal: options.signal }
      ),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuit> =>
      this.request("GET", this.circuitPath(subscriptionId, resourceGroupName, circuitName), {
        signal: options.signal,
      }),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      body: ExpressRouteCircuit,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuit> =>
      this.request("PUT", this.circuitPath(subscriptionId, resourceGroupName, circuitName), {
        body,
        signal: options.signal,
      }),
    updateTags: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      body: TagsObject,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuit> =>
      this.request("PATCH", this.circuitPath(subscriptionId, resourceGroupName, circuitName), {
        body,
        signal: options.signal,
      }),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request("DELETE", this.circuitPath(subscriptionId, resourceGroupName, circuitName), {
        signal: options.signal,
      }),
    getStats: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitStats> =>
      this.request("GET", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/stats`, {
        signal: options.signal,
      }),
    listArpTable: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      devicePath: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitArpTable>> =>
      this.request(
        "POST",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/arpTables/${sanitizePathParam(devicePath)}`,
        { signal: options.signal }
      ),
    listRoutesTable: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      devicePath: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitRoutesTable>> =>
      this.request(
        "POST",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/routeTables/${sanitizePathParam(devicePath)}`,
        { signal: options.signal }
      ),
    listRoutesTableSummary: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      devicePath: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitRoutesTableSummary>> =>
      this.request(
        "POST",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/routeTablesSummary/${sanitizePathParam(devicePath)}`,
        { signal: options.signal }
      ),
  };

  /** ExpressRoute service provider operations. */
  readonly serviceProviders = {
    list: (subscriptionId: string, options: RequestOptions = {}): Promise<ListResult<ExpressRouteServiceProvider>> =>
      this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders", {
        pathParams: { subscriptionId },
        signal: options.signal,
      }),
  };

  /** ExpressRoute circuit authorization operations. */
  readonly authorizations = {
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitAuthorization>> =>
      this.request("GET", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations`, {
        signal: options.signal,
      }),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      authorizationName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitAuthorization> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations/${sanitizePathParam(
          authorizationName
        )}`,
        { signal: options.signal }
      ),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      authorizationName: string,
      body: ExpressRouteCircuitAuthorization,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitAuthorization> =>
      this.request(
        "PUT",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations/${sanitizePathParam(
          authorizationName
        )}`,
        { body, signal: options.signal }
      ),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      authorizationName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request(
        "DELETE",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations/${sanitizePathParam(
          authorizationName
        )}`,
        { signal: options.signal }
      ),
  };

  /** ExpressRoute circuit peering operations. */
  readonly peerings = {
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitPeering>> =>
      this.request("GET", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings`, {
        signal: options.signal,
      }),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitPeering> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(peeringName)}`,
        { signal: options.signal }
      ),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      body: ExpressRouteCircuitPeering,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitPeering> =>
      this.request(
        "PUT",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(peeringName)}`,
        { body, signal: options.signal }
      ),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request(
        "DELETE",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(peeringName)}`,
        { signal: options.signal }
      ),
    getStats: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitStats> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/stats`,
        { signal: options.signal }
      ),
  };

  /** ExpressRoute circuit connection operations. */
  readonly connections = {
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitConnection>> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections`,
        { signal: options.signal }
      ),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      connectionName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitConnection> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections/${sanitizePathParam(connectionName)}`,
        { signal: options.signal }
      ),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      connectionName: string,
      body: ExpressRouteCircuitConnection,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitConnection> =>
      this.request(
        "PUT",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections/${sanitizePathParam(connectionName)}`,
        { body, signal: options.signal }
      ),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      connectionName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request(
        "DELETE",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections/${sanitizePathParam(connectionName)}`,
        { signal: options.signal }
      ),
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
