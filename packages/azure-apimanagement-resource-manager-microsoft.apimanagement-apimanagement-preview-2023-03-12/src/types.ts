/**
 * Type definitions mirroring the `NetworkStatus` schemas of the Azure API
 * Management `2023-03-01-preview` OpenAPI document.
 */

/** Connectivity status of a single resource the service depends on. */
export interface ConnectivityStatusContract {
  /** Hostname of the depended-upon resource (database, storage, ...). */
  name: string;
  /** Resource connectivity status type identifier. */
  status: "initializing" | "success" | "failure";
  /** Error details of the connectivity to the resource. */
  error?: string;
  /** Last time the connectivity status was refreshed (ISO 8601). */
  lastUpdated: string;
  /** Last time the status flipped between success and failure (ISO 8601). */
  lastStatusChange: string;
  /** Resource type. */
  resourceType: string;
  /** Whether the resource is optional for the service. */
  isOptional: boolean;
}

/** Network status details for the API Management service. */
export interface NetworkStatusContract {
  /** IPv4 addresses of the DNS servers visible to the deployment. */
  dnsServers: string[];
  /** Connectivity status for every resource the service depends on. */
  connectivityStatus: ConnectivityStatusContract[];
}

/** Network status paired with the location it was reported for. */
export interface NetworkStatusContractByLocation {
  /** Location of the service. */
  location?: string;
  /** Network status details for that location. */
  networkStatus?: NetworkStatusContract;
}

/** Error body returned by the Azure management plane on failure. */
export interface ErrorResponse {
  /** Error payload. */
  error?: {
    code?: string;
    message?: string;
    target?: string;
  };
}
