/**
 * Hand-written TypeScript types mirroring the Azure Network public IP address
 * OpenAPI 3.0 document (2017-06-01). Zero runtime dependencies.
 */

/** Common Azure resource envelope. */
export interface Resource {
  /** Resource ID. */
  id?: string;
  /** Resource location. */
  location?: string;
  /** Resource name (read-only). */
  readonly name?: string;
  /** Resource tags. */
  tags?: Record<string, string>;
  /** Resource type (read-only). */
  readonly type?: string;
}

/** DNS settings of a public IP address. */
export interface PublicIPAddressDnsSettings {
  /** Domain name label used to build the regionalized FQDN. */
  domainNameLabel?: string;
  /** Fully qualified domain name of the A DNS record. */
  fqdn?: string;
  /** Reverse FQDN used for the PTR DNS record. */
  reverseFqdn?: string;
}

/** Public IP address version. */
export type IPVersion = "IPv4" | "IPv6";

/** Public IP allocation method. */
export type IPAllocationMethod = "Static" | "Dynamic";

/** Properties of a public IP address. */
export interface PublicIPAddressPropertiesFormat {
  dnsSettings?: PublicIPAddressDnsSettings;
  /** Idle timeout of the public IP address, in minutes. */
  idleTimeoutInMinutes?: number;
  /** The IP address associated with the resource. */
  ipAddress?: string;
  /** Reference to the IP configuration using this address. */
  ipConfiguration?: { id?: string };
  /** Provisioning state: Updating, Deleting or Failed. */
  provisioningState?: string;
  publicIPAddressVersion?: IPVersion;
  publicIPAllocationMethod?: IPAllocationMethod;
  /** Resource GUID of the public IP resource. */
  resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress extends Resource {
  /** Unique read-only string that changes whenever the resource is updated. */
  etag?: string;
  properties?: PublicIPAddressPropertiesFormat;
  /** Availability zones the IP is allocated from. */
  zones?: string[];
}

/** Response for the ListPublicIpAddresses API call. */
export interface PublicIPAddressListResult {
  /** URL to the next page of results. */
  nextLink?: string;
  /** Public IP addresses that exist in the queried scope. */
  value?: PublicIPAddress[];
}
