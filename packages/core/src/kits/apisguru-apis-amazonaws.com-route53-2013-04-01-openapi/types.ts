/**
 * Data model of the Amazon Route 53 API (2013-04-01).
 *
 * Every identifier alias and request/response interface of the SDK lives
 * here, so the transport and the MCP server only import types.
 */

/** Loose object shape used by open-ended Route 53 payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Identifier of a hosted zone, e.g. `Z1D633PJN98FT9`. */
export type HostedZoneId = string;
/** Identifier of a health check. */
export type HealthCheckId = string;
/** Identifier of a change batch, e.g. `/change/C2D3E4F5G6`. */
export type ChangeId = string;
/** Name of a hosted zone or record, e.g. `example.com.`. */
export type DNSName = string;
/** Name of a key-signing key. */
export type KeySigningKeyName = string;
/** UUID of a CIDR collection. */
export type CidrCollectionId = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Amazon Web Services region an Amazon VPC lives in. */
export type VPCRegion =
  | "us-east-1"
  | "us-east-2"
  | "us-west-1"
  | "us-west-2"
  | "eu-west-1"
  | "eu-west-2"
  | "eu-west-3"
  | "eu-central-1"
  | "eu-central-2"
  | "ap-east-1"
  | "me-south-1"
  | "us-gov-west-1"
  | "us-gov-east-1"
  | "us-iso-east-1"
  | "us-iso-west-1"
  | "us-isob-east-1"
  | "me-central-1"
  | "ap-southeast-1"
  | "ap-southeast-2"
  | "ap-southeast-3"
  | "ap-south-1"
  | "ap-south-2"
  | "ap-northeast-1"
  | "ap-northeast-2"
  | "ap-northeast-3"
  | "eu-north-1"
  | "sa-east-1"
  | "ca-central-1"
  | "cn-north-1"
  | "af-south-1"
  | "eu-south-1"
  | "eu-south-2"
  | "ap-southeast-4"
  | "il-central-1";

/** DNS record type supported by Route 53. */
export type RRType =
  | "SOA"
  | "A"
  | "TXT"
  | "NS"
  | "CNAME"
  | "MX"
  | "NAPTR"
  | "PTR"
  | "SRV"
  | "SPF"
  | "AAAA"
  | "CAA"
  | "DS";

/** Resource kind accepted by the tagging endpoints. */
export type TagResourceType = "healthcheck" | "hostedzone";

/** Status of a change batch: `PENDING` or `INSYNC`. */
export type ChangeStatus = "PENDING" | "INSYNC";

/** Information about a submitted change batch. */
export interface ChangeInfo {
  Id?: ChangeId;
  Status?: ChangeStatus | string;
  SubmittedAt?: Timestamp;
  Comment?: string;
}

/** A complex type that contains information about an Amazon VPC. */
export interface VPC {
  VPCRegion?: VPCRegion;
  VPCId?: string;
}

/** Optional configuration of a hosted zone. */
export interface HostedZoneConfig {
  Comment?: string;
  PrivateZone?: boolean;
}

/** A service that created a hosted zone or health check. */
export interface LinkedService {
  ServicePrincipal?: string;
  Description?: string;
}

/** A hosted zone. */
export interface HostedZone {
  Id: HostedZoneId;
  Name: DNSName;
  CallerReference: string;
  Config?: HostedZoneConfig;
  ResourceRecordSetCount?: number;
  LinkedService?: LinkedService;
}

/** A set of name servers that can be reused across hosted zones. */
export interface DelegationSet {
  Id?: string;
  CallerReference?: string;
  NameServers: string[];
}

/** One tag key/value pair. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** Configuration of a health check. */
export interface HealthCheckConfig {
  IPAddress?: string;
  Port?: number;
  Type?: string;
  ResourcePath?: string;
  FullyQualifiedDomainName?: string;
  SearchString?: string;
  RequestInterval?: number;
  FailureThreshold?: number;
  MeasureLatency?: boolean;
  Inverted?: boolean;
  Disabled?: boolean;
  HealthThreshold?: number;
  ChildHealthChecks?: string[];
  EnableSNI?: boolean;
  Regions?: string[];
  AlarmIdentifier?: { Region?: string; Name?: string };
  InsufficientDataHealthStatus?: string;
  RoutingControlArn?: string;
}

/** A health check. */
export interface HealthCheck {
  Id: HealthCheckId;
  CallerReference: string;
  HealthCheckConfig: HealthCheckConfig;
  HealthCheckVersion?: number;
  LinkedService?: LinkedService;
}

/** One key-signing key (KSK) of a hosted zone. */
export interface KeySigningKey {
  Name?: KeySigningKeyName;
  KmsArn?: string;
  Status?: string;
  CallerReference?: string;
  LastModifiedDate?: Timestamp;
  CreatedDate?: Timestamp;
  DnskeyRecord?: string;
  DsRecord?: string;
  KeyTag?: number;
  DigestAlgorithmMnemonic?: string;
  DigestAlgorithmType?: number;
  DigestValue?: string;
  PublicKey?: string;
  SigningAlgorithmMnemonic?: string;
  SigningAlgorithmType?: number;
  Flag?: number;
}

/** Status of DNSSEC signing for a hosted zone. */
export interface DNSSECStatus {
  ServeSignature?: string;
  StatusMessage?: string;
}

/** A DNS query logging configuration. */
export interface QueryLoggingConfig {
  Id: string;
  HostedZoneId: HostedZoneId;
  CloudWatchLogsLogGroupArn: string;
}

/** A traffic policy. */
export interface TrafficPolicy {
  Id: string;
  Version: number;
  Name: string;
  Type: RRType;
  Document: string;
  Comment?: string;
}

/** A traffic policy instance. */
export interface TrafficPolicyInstance {
  Id: string;
  HostedZoneId: HostedZoneId;
  Name: DNSName;
  TTL: number;
  State: string;
  Message: string;
  TrafficPolicyId: string;
  TrafficPolicyVersion: number;
  TrafficPolicyType: RRType;
}

/** A CIDR location and the blocks it owns. */
export interface LocationSummary {
  LocationName?: string;
}

/** A CIDR collection. */
export interface CidrCollection {
  Id?: CidrCollectionId;
  Name?: string;
  Version?: number;
  Locations?: LocationSummary[];
}

/** A CIDR block change within a collection. */
export interface CidrCollectionChange {
  LocationName: string;
  Action: string;
  CidrList: string[];
}

/** Geolocation details for one location code. */
export interface GeoLocationDetails {
  ContinentCode?: string;
  ContinentName?: string;
  CountryCode?: string;
  CountryName?: string;
  SubdivisionCode?: string;
  SubdivisionName?: string;
}

/** One DNS record value. */
export interface ResourceRecord {
  Value: string;
}

/** Alias target of a record set. */
export interface AliasTarget {
  HostedZoneId: HostedZoneId;
  DNSName: DNSName;
  EvaluateTargetHealth: boolean;
}

/** Geolocation routing properties of a record set. */
export interface GeoLocation {
  ContinentCode?: string;
  CountryCode?: string;
  SubdivisionCode?: string;
}

/** A DNS resource record set. */
export interface ResourceRecordSet {
  Name: DNSName;
  Type: RRType;
  SetIdentifier?: string;
  Weight?: number;
  Region?: string;
  GeoLocation?: GeoLocation;
  Failover?: string;
  MultiValueAnswer?: boolean;
  TTL?: number;
  ResourceRecords?: ResourceRecord[];
  AliasTarget?: AliasTarget;
  HealthCheckId?: HealthCheckId;
  TrafficPolicyInstanceId?: string;
  CidrRoutingConfig?: JsonObject;
}

/** A change to one resource record set. */
export interface Change {
  Action: "CREATE" | "DELETE" | "UPSERT";
  ResourceRecordSet: ResourceRecordSet;
}

/** A batch of resource record set changes. */
export interface ChangeBatch {
  Comment?: string;
  Changes: Change[];
}

/** A limit and its current usage. */
export interface AccountLimit {
  Type?: string;
  Value?: number;
}

/** A limit applied to one hosted zone or delegation set. */
export interface HostedZoneLimit {
  Type?: string;
  Value?: number;
}

/** Response wrapper for change batches. */
export interface ChangeResponse {
  ChangeInfo: ChangeInfo;
}

/** Response wrapper for `GetChange`. */
export interface GetChangeResponse {
  ChangeInfo: ChangeInfo;
}

/** Response wrapper for `CreateHostedZone`. */
export interface CreateHostedZoneResponse {
  HostedZone: HostedZone;
  ChangeInfo: ChangeInfo;
  DelegationSet: DelegationSet;
  VPC?: VPC;
}

/** Response wrapper for `GetHostedZone`. */
export interface GetHostedZoneResponse {
  HostedZone: HostedZone;
  DelegationSet?: DelegationSet;
  VPCs?: VPC[];
}

/** Response wrapper for `ListHostedZones`. */
export interface ListHostedZonesResponse {
  HostedZones: HostedZone[];
  Marker: string;
  IsTruncated: boolean;
  NextMarker?: string;
  MaxItems: string;
}

/** Response wrapper for `ListHostedZonesByName`. */
export interface ListHostedZonesByNameResponse {
  HostedZones: HostedZone[];
  DNSName?: DNSName;
  HostedZoneId?: HostedZoneId;
  IsTruncated: boolean;
  NextDNSName?: DNSName;
  NextHostedZoneId?: HostedZoneId;
  MaxItems: string;
}

/** One private hosted zone owned by an account or a service. */
export interface HostedZoneSummary {
  HostedZoneId: HostedZoneId;
  Name: DNSName;
  Owner: { OwningAccount?: string; OwningService?: string };
}

/** Response wrapper for `ListHostedZonesByVPC`. */
export interface ListHostedZonesByVPCResponse {
  HostedZoneSummaries: HostedZoneSummary[];
  MaxItems: string;
  NextToken?: PaginationToken;
}

/** Response wrapper for `CreateHealthCheck`. */
export interface CreateHealthCheckResponse {
  HealthCheck: HealthCheck;
  Location: string;
}

/** Response wrapper for `GetHealthCheck`. */
export interface GetHealthCheckResponse {
  HealthCheck: HealthCheck;
}

/** Response wrapper for `ListHealthChecks`. */
export interface ListHealthChecksResponse {
  HealthChecks: HealthCheck[];
  Marker: string;
  IsTruncated: boolean;
  NextMarker?: string;
  MaxItems: string;
}

/** Response wrapper for a health check count. */
export interface GetHealthCheckCountResponse {
  HealthCheckCount: number;
}

/** One health checker's status report. */
export interface StatusReport {
  Status?: string;
  CheckedTime?: Timestamp;
}

/** One health checker's observation of a health check. */
export interface HealthCheckObservation {
  Region?: string;
  IPAddress?: string;
  StatusReport?: StatusReport;
}

/** Response wrapper for the last failure reason of a health check. */
export interface GetHealthCheckLastFailureReasonResponse {
  HealthCheck: HealthCheck;
  HealthCheckObservations: HealthCheckObservation[];
}

/** Response wrapper for the current status of a health check. */
export interface GetHealthCheckStatusResponse {
  HealthCheck: HealthCheck;
  HealthCheckObservations: HealthCheckObservation[];
}

/** Response wrapper for a hosted zone count. */
export interface GetHostedZoneCountResponse {
  HostedZoneCount: number;
}

/** Response wrapper for `ListResourceRecordSets`. */
export interface ListResourceRecordSetsResponse {
  ResourceRecordSets: ResourceRecordSet[];
  IsTruncated: boolean;
  NextRecordName?: DNSName;
  NextRecordType?: RRType;
  NextRecordIdentifier?: string;
  MaxItems: string;
}

/** Response wrapper for `GetAccountLimit`. */
export interface GetAccountLimitResponse {
  Limit: AccountLimit;
  Count: number;
}

/** Response wrapper for `GetHostedZoneLimit`. */
export interface GetHostedZoneLimitResponse {
  Limit: HostedZoneLimit;
  Count: number;
}

/** Response wrapper for `GetReusableDelegationSetLimit`. */
export interface GetReusableDelegationSetLimitResponse {
  Limit: HostedZoneLimit;
  Count: number;
}

/** Response wrapper for `GetDNSSEC`. */
export interface GetDNSSECResponse {
  Status: DNSSECStatus;
  KeySigningKeys: KeySigningKey[];
}

/** Response wrapper for `CreateKeySigningKey`. */
export interface CreateKeySigningKeyResponse {
  ChangeInfo: ChangeInfo;
  KeySigningKey: KeySigningKey;
}

/** Response wrapper for `CreateQueryLoggingConfig`. */
export interface CreateQueryLoggingConfigResponse {
  QueryLoggingConfig: QueryLoggingConfig;
}

/** Response wrapper for `GetQueryLoggingConfig`. */
export interface GetQueryLoggingConfigResponse {
  QueryLoggingConfig: QueryLoggingConfig;
}

/** Response wrapper for `ListQueryLoggingConfigs`. */
export interface ListQueryLoggingConfigsResponse {
  QueryLoggingConfigs: QueryLoggingConfig[];
  NextToken?: PaginationToken;
}

/** Response wrapper for `GetCheckerIpRanges`. */
export interface GetCheckerIpRangesResponse {
  CheckerIpRanges: string[];
}

/** Response wrapper for `GetGeoLocation`. */
export interface GetGeoLocationResponse {
  GeoLocationDetails: GeoLocationDetails;
}

/** Response wrapper for `ListGeoLocations`. */
export interface ListGeoLocationsResponse {
  GeoLocationDetailsList: GeoLocationDetails[];
  IsTruncated: boolean;
  NextContinentCode?: string;
  NextCountryCode?: string;
  NextSubdivisionCode?: string;
  MaxItems: string;
}

/** Response wrapper for `CreateTrafficPolicy`. */
export interface CreateTrafficPolicyResponse {
  TrafficPolicy: TrafficPolicy;
}

/** Response wrapper for `GetTrafficPolicy`. */
export interface GetTrafficPolicyResponse {
  TrafficPolicy: TrafficPolicy;
}

/** Response wrapper for `CreateTrafficPolicyInstance`. */
export interface CreateTrafficPolicyInstanceResponse {
  TrafficPolicyInstance: TrafficPolicyInstance;
}

/** Response wrapper for `GetTrafficPolicyInstance`. */
export interface GetTrafficPolicyInstanceResponse {
  TrafficPolicyInstance: TrafficPolicyInstance;
}

/** Response wrapper for a traffic policy instance count. */
export interface GetTrafficPolicyInstanceCountResponse {
  TrafficPolicyInstanceCount: number;
}

/** Summary of one traffic policy. */
export interface TrafficPolicySummary {
  Id: string;
  Name: string;
  Type: RRType;
  LatestVersion: number;
  TrafficPolicyCount: number;
}

/** Response wrapper for `ListTrafficPolicies`. */
export interface ListTrafficPoliciesResponse {
  TrafficPolicySummaries: TrafficPolicySummary[];
  IsTruncated: boolean;
  TrafficPolicyIdMarker: string;
  MaxItems: string;
}

/** Response wrapper for `ListTrafficPolicyVersions`. */
export interface ListTrafficPolicyVersionsResponse {
  TrafficPolicies: TrafficPolicy[];
  IsTruncated: boolean;
  TrafficPolicyVersionMarker: string;
  MaxItems: string;
}

/** Response wrapper for traffic policy instance listings. */
export interface ListTrafficPolicyInstancesResponse {
  TrafficPolicyInstances: TrafficPolicyInstance[];
  HostedZoneIdMarker?: HostedZoneId;
  TrafficPolicyInstanceNameMarker?: DNSName;
  TrafficPolicyInstanceTypeMarker?: RRType;
  IsTruncated: boolean;
  MaxItems: string;
}

/** Response wrapper for `CreateReusableDelegationSet`. */
export interface CreateReusableDelegationSetResponse {
  DelegationSet: DelegationSet;
}

/** Response wrapper for `GetReusableDelegationSet`. */
export interface GetReusableDelegationSetResponse {
  DelegationSet: DelegationSet;
}

/** Response wrapper for `ListReusableDelegationSets`. */
export interface ListReusableDelegationSetsResponse {
  DelegationSets: DelegationSet[];
  Marker: string;
  IsTruncated: boolean;
  NextMarker?: string;
  MaxItems: string;
}

/** Response wrapper for `CreateCidrCollection`. */
export interface CreateCidrCollectionResponse {
  Collection: CidrCollection;
}

/** Response wrapper for `ListCidrCollections`. */
export interface ListCidrCollectionsResponse {
  CidrCollections: CidrCollection[];
  NextToken?: PaginationToken;
}

/** Response wrapper for `ListCidrLocations`. */
export interface ListCidrLocationsResponse {
  Locations: LocationSummary[];
  NextToken?: PaginationToken;
}

/** One CIDR block owned by a location. */
export interface CidrBlockSummary {
  CidrBlock?: string;
  LocationName?: string;
}

/** Response wrapper for `ListCidrBlocks`. */
export interface ListCidrBlocksResponse {
  CidrBlocks: CidrBlockSummary[];
  NextToken?: PaginationToken;
}

/** Response wrapper for `ChangeCidrCollection`. */
export interface ChangeCidrCollectionResponse {
  Id: ChangeId;
}

/** Response wrapper for `ListTagsForResource`. */
export interface ListTagsForResourceResponse {
  ResourceTagSet: { ResourceType?: TagResourceType; ResourceId?: string; Tags?: Tag[] };
}

/** Response wrapper for `ListTagsForResources`. */
export interface ListTagsForResourcesResponse {
  ResourceTagSets: Array<{ ResourceType?: TagResourceType; ResourceId?: string; Tags?: Tag[] }>;
}

/** Response wrapper for `CreateVPCAssociationAuthorization`. */
export interface CreateVPCAssociationAuthorizationResponse {
  HostedZoneId: HostedZoneId;
  VPC: VPC;
}

/** Response wrapper for `ListVPCAssociationAuthorizations`. */
export interface ListVPCAssociationAuthorizationsResponse {
  HostedZoneId: HostedZoneId;
  NextToken?: PaginationToken;
  VPCs: VPC[];
}

/** Response wrapper for `TestDNSAnswer`. */
export interface TestDNSAnswerResponse {
  Nameserver: string;
  RecordName: DNSName;
  RecordType: RRType;
  RecordData: string[];
  ResponseCode: string;
  Protocol: string;
}
