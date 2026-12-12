/**
 * Domain types of the Azure Peering Management API (2020-01-01-preview),
 * shared between the SDK client, the MCP server and the tests.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Result of the service provider availability probe. */
export type ServiceProviderAvailability = "Available" | "Unavailable";

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** A referenced sub-resource. */
export interface SubResource {
  id?: string;
}

/** The ARM resource tags envelope. */
export interface ResourceTags {
  tags?: Record<string, string>;
}

/** The contact detail of a peer. */
export interface ContactDetail {
  email?: string;
  phone?: string;
  role?: string;
}

/** The properties that define a peer's ASN. */
export interface PeerAsnProperties {
  peerAsn?: number;
  peerContactDetail?: ContactDetail[];
  peerName?: string;
  validationState?: string;
  errorMessage?: string;
}

/** The essential information related to the peer's ASN. */
export interface PeerAsn extends ArmResource {
  properties?: PeerAsnProperties;
}

/** A paginated list of peer ASNs. */
export interface PeerAsnListResult {
  value?: PeerAsn[];
  nextLink?: string;
}

/** The properties that define a BGP session. */
export interface BgpSession {
  maxPrefixesAdvertisedV4?: number;
  maxPrefixesAdvertisedV6?: number;
  md5AuthenticationKey?: string;
  microsoftSessionIPv4Address?: string;
  microsoftSessionIPv6Address?: string;
  peerSessionIPv4Address?: string;
  peerSessionIPv6Address?: string;
  sessionPrefixV4?: string;
  sessionPrefixV6?: string;
  sessionStateV4?: string;
  sessionStateV6?: string;
}

/** The properties that define a direct connection. */
export interface DirectConnection {
  bandwidthInMbps?: number;
  bgpSession?: BgpSession;
  connectionIdentifier?: string;
  connectionState?: string;
  errorMessage?: string;
  peeringDBFacilityId?: number;
  provisionedBandwidthInMbps?: number;
  sessionAddressProvider?: string;
  useForPeeringService?: boolean;
}

/** The properties that define an exchange connection. */
export interface ExchangeConnection {
  bgpSession?: BgpSession;
  connectionIdentifier?: string;
  connectionState?: string;
  errorMessage?: string;
  peeringDBFacilityId?: number;
}

/** The properties that define a direct peering. */
export interface PeeringPropertiesDirect {
  connections?: DirectConnection[];
  directPeeringType?: string;
  peerAsn?: SubResource;
  useForPeeringService?: boolean;
}

/** The properties that define an exchange peering. */
export interface PeeringPropertiesExchange {
  connections?: ExchangeConnection[];
  peerAsn?: SubResource;
}

/** The properties that define connectivity to the Microsoft Cloud Edge. */
export interface PeeringProperties {
  direct?: PeeringPropertiesDirect;
  exchange?: PeeringPropertiesExchange;
  peeringLocation?: string;
  provisioningState?: string;
}

/** The SKU that defines the tier and kind of the peering. */
export interface PeeringSku {
  name?: string;
  family?: string;
  size?: string;
  tier?: string;
}

/** Peering is a logical representation of connections to the Microsoft Cloud Edge. */
export interface Peering extends ArmResource {
  sku?: PeeringSku;
  kind?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: PeeringProperties;
}

/** A paginated list of peerings. */
export interface PeeringListResult {
  value?: Peering[];
  nextLink?: string;
}

/** A bandwidth offer available at a peering location. */
export interface PeeringBandwidthOffer {
  offerName?: string;
  valueInMbps?: number;
}

/** A direct peering facility. */
export interface DirectPeeringFacility {
  address?: string;
  directPeeringType?: string;
  peeringDBFacilityId?: number;
  peeringDBFacilityLink?: string;
}

/** An exchange peering facility. */
export interface ExchangePeeringFacility {
  bandwidthInMbps?: number;
  exchangeName?: string;
  facilityIPv4Prefix?: string;
  facilityIPv6Prefix?: string;
  microsoftIPv4Address?: string;
  microsoftIPv6Address?: string;
  peeringDBFacilityId?: number;
  peeringDBFacilityLink?: string;
}

/** The properties that define a direct peering location. */
export interface PeeringLocationPropertiesDirect {
  bandwidthOffers?: PeeringBandwidthOffer[];
  peeringFacilities?: DirectPeeringFacility[];
}

/** The properties that define an exchange peering location. */
export interface PeeringLocationPropertiesExchange {
  peeringFacilities?: ExchangePeeringFacility[];
}

/** The properties that define a peering location. */
export interface PeeringLocationProperties {
  azureRegion?: string;
  country?: string;
  direct?: PeeringLocationPropertiesDirect;
  exchange?: PeeringLocationPropertiesExchange;
  peeringLocation?: string;
}

/** Peering location is where connectivity could be established. */
export interface PeeringLocation extends ArmResource {
  kind?: string;
  properties?: PeeringLocationProperties;
}

/** A paginated list of peering locations. */
export interface PeeringLocationListResult {
  value?: PeeringLocation[];
  nextLink?: string;
}

/** The peering service country. */
export interface PeeringServiceCountry extends ArmResource {}

/** A paginated list of peering service countries. */
export interface PeeringServiceCountryListResult {
  value?: PeeringServiceCountry[];
  nextLink?: string;
}
