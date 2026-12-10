/**
 * Zero-dependency TypeScript SDK for the Amazon Route 53 API (2013-04-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional request body described by
 * `specs/valid/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

/** Loose object shape used by open-ended Route 53 payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link Route53Client}. */
export interface Route53ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Route53ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "Route53ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://route53.amazonaws.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}/activate", operationId: "ActivateKeySigningKey" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}/associatevpc", operationId: "AssociateVPCWithHostedZone" },
  { method: "POST", path: "/2013-04-01/cidrcollection/{CidrCollectionId}", operationId: "ChangeCidrCollection" },
  { method: "DELETE", path: "/2013-04-01/cidrcollection/{CidrCollectionId}", operationId: "DeleteCidrCollection" },
  { method: "GET", path: "/2013-04-01/cidrcollection/{CidrCollectionId}", operationId: "ListCidrLocations" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}/rrset/", operationId: "ChangeResourceRecordSets" },
  { method: "POST", path: "/2013-04-01/tags/{ResourceType}/{ResourceId}", operationId: "ChangeTagsForResource" },
  { method: "GET", path: "/2013-04-01/tags/{ResourceType}/{ResourceId}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/2013-04-01/cidrcollection", operationId: "CreateCidrCollection" },
  { method: "GET", path: "/2013-04-01/cidrcollection", operationId: "ListCidrCollections" },
  { method: "POST", path: "/2013-04-01/healthcheck", operationId: "CreateHealthCheck" },
  { method: "GET", path: "/2013-04-01/healthcheck", operationId: "ListHealthChecks" },
  { method: "POST", path: "/2013-04-01/hostedzone", operationId: "CreateHostedZone" },
  { method: "GET", path: "/2013-04-01/hostedzone", operationId: "ListHostedZones" },
  { method: "POST", path: "/2013-04-01/keysigningkey", operationId: "CreateKeySigningKey" },
  { method: "POST", path: "/2013-04-01/queryloggingconfig", operationId: "CreateQueryLoggingConfig" },
  { method: "GET", path: "/2013-04-01/queryloggingconfig", operationId: "ListQueryLoggingConfigs" },
  { method: "POST", path: "/2013-04-01/delegationset", operationId: "CreateReusableDelegationSet" },
  { method: "GET", path: "/2013-04-01/delegationset", operationId: "ListReusableDelegationSets" },
  { method: "POST", path: "/2013-04-01/trafficpolicy", operationId: "CreateTrafficPolicy" },
  { method: "POST", path: "/2013-04-01/trafficpolicyinstance", operationId: "CreateTrafficPolicyInstance" },
  { method: "POST", path: "/2013-04-01/trafficpolicy/{Id}", operationId: "CreateTrafficPolicyVersion" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}/authorizevpcassociation", operationId: "CreateVPCAssociationAuthorization" },
  { method: "GET", path: "/2013-04-01/hostedzone/{Id}/authorizevpcassociation", operationId: "ListVPCAssociationAuthorizations" },
  { method: "POST", path: "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}/deactivate", operationId: "DeactivateKeySigningKey" },
  { method: "DELETE", path: "/2013-04-01/healthcheck/{HealthCheckId}", operationId: "DeleteHealthCheck" },
  { method: "GET", path: "/2013-04-01/healthcheck/{HealthCheckId}", operationId: "GetHealthCheck" },
  { method: "POST", path: "/2013-04-01/healthcheck/{HealthCheckId}", operationId: "UpdateHealthCheck" },
  { method: "DELETE", path: "/2013-04-01/hostedzone/{Id}", operationId: "DeleteHostedZone" },
  { method: "GET", path: "/2013-04-01/hostedzone/{Id}", operationId: "GetHostedZone" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}", operationId: "UpdateHostedZoneComment" },
  { method: "DELETE", path: "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}", operationId: "DeleteKeySigningKey" },
  { method: "DELETE", path: "/2013-04-01/queryloggingconfig/{Id}", operationId: "DeleteQueryLoggingConfig" },
  { method: "GET", path: "/2013-04-01/queryloggingconfig/{Id}", operationId: "GetQueryLoggingConfig" },
  { method: "DELETE", path: "/2013-04-01/delegationset/{Id}", operationId: "DeleteReusableDelegationSet" },
  { method: "GET", path: "/2013-04-01/delegationset/{Id}", operationId: "GetReusableDelegationSet" },
  { method: "DELETE", path: "/2013-04-01/trafficpolicy/{Id}/{Version}", operationId: "DeleteTrafficPolicy" },
  { method: "GET", path: "/2013-04-01/trafficpolicy/{Id}/{Version}", operationId: "GetTrafficPolicy" },
  { method: "POST", path: "/2013-04-01/trafficpolicy/{Id}/{Version}", operationId: "UpdateTrafficPolicyComment" },
  { method: "DELETE", path: "/2013-04-01/trafficpolicyinstance/{Id}", operationId: "DeleteTrafficPolicyInstance" },
  { method: "GET", path: "/2013-04-01/trafficpolicyinstance/{Id}", operationId: "GetTrafficPolicyInstance" },
  { method: "POST", path: "/2013-04-01/trafficpolicyinstance/{Id}", operationId: "UpdateTrafficPolicyInstance" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}/deauthorizevpcassociation", operationId: "DeleteVPCAssociationAuthorization" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}/disable-dnssec", operationId: "DisableHostedZoneDNSSEC" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}/disassociatevpc", operationId: "DisassociateVPCFromHostedZone" },
  { method: "POST", path: "/2013-04-01/hostedzone/{Id}/enable-dnssec", operationId: "EnableHostedZoneDNSSEC" },
  { method: "GET", path: "/2013-04-01/accountlimit/{Type}", operationId: "GetAccountLimit" },
  { method: "GET", path: "/2013-04-01/change/{Id}", operationId: "GetChange" },
  { method: "GET", path: "/2013-04-01/checkeripranges", operationId: "GetCheckerIpRanges" },
  { method: "GET", path: "/2013-04-01/hostedzone/{Id}/dnssec", operationId: "GetDNSSEC" },
  { method: "GET", path: "/2013-04-01/geolocation", operationId: "GetGeoLocation" },
  { method: "GET", path: "/2013-04-01/healthcheckcount", operationId: "GetHealthCheckCount" },
  { method: "GET", path: "/2013-04-01/healthcheck/{HealthCheckId}/lastfailurereason", operationId: "GetHealthCheckLastFailureReason" },
  { method: "GET", path: "/2013-04-01/healthcheck/{HealthCheckId}/status", operationId: "GetHealthCheckStatus" },
  { method: "GET", path: "/2013-04-01/hostedzonecount", operationId: "GetHostedZoneCount" },
  { method: "GET", path: "/2013-04-01/hostedzonelimit/{Id}/{Type}", operationId: "GetHostedZoneLimit" },
  { method: "GET", path: "/2013-04-01/reusabledelegationsetlimit/{Id}/{Type}", operationId: "GetReusableDelegationSetLimit" },
  { method: "GET", path: "/2013-04-01/trafficpolicyinstancecount", operationId: "GetTrafficPolicyInstanceCount" },
  { method: "GET", path: "/2013-04-01/cidrcollection/{CidrCollectionId}/cidrblocks", operationId: "ListCidrBlocks" },
  { method: "GET", path: "/2013-04-01/geolocations", operationId: "ListGeoLocations" },
  { method: "GET", path: "/2013-04-01/hostedzonesbyname", operationId: "ListHostedZonesByName" },
  { method: "GET", path: "/2013-04-01/hostedzonesbyvpc#vpcid&vpcregion", operationId: "ListHostedZonesByVPC" },
  { method: "GET", path: "/2013-04-01/hostedzone/{Id}/rrset", operationId: "ListResourceRecordSets" },
  { method: "POST", path: "/2013-04-01/tags/{ResourceType}", operationId: "ListTagsForResources" },
  { method: "GET", path: "/2013-04-01/trafficpolicies", operationId: "ListTrafficPolicies" },
  { method: "GET", path: "/2013-04-01/trafficpolicyinstances", operationId: "ListTrafficPolicyInstances" },
  { method: "GET", path: "/2013-04-01/trafficpolicyinstances/hostedzone#id", operationId: "ListTrafficPolicyInstancesByHostedZone" },
  { method: "GET", path: "/2013-04-01/trafficpolicyinstances/trafficpolicy#id&version", operationId: "ListTrafficPolicyInstancesByPolicy" },
  { method: "GET", path: "/2013-04-01/trafficpolicies/{Id}/versions", operationId: "ListTrafficPolicyVersions" },
  { method: "GET", path: "/2013-04-01/testdnsanswer#hostedzoneid&recordname&recordtype", operationId: "TestDNSAnswer" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon Route 53 API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class Route53Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Route53ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new Route53ApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof Route53ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Activates a key-signing key so DNSSEC can use it for signing. */
  activateKeySigningKey(
    input: { HostedZoneId: HostedZoneId; Name: KeySigningKeyName },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.request("POST", "ActivateKeySigningKey", "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}/activate", {
      pathParams: input,
      ...options,
    });
  }

  /** Associates an Amazon VPC with a private hosted zone. */
  associateVpcWithHostedZone(
    input: { Id: HostedZoneId; VPC: VPC; Comment?: string },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    const { Id, ...body } = input;
    return this.request("POST", "AssociateVPCWithHostedZone", "/2013-04-01/hostedzone/{Id}/associatevpc", {
      pathParams: { Id },
      body,
      ...options,
    });
  }

  /** Creates, changes or deletes CIDR blocks inside a collection. */
  changeCidrCollection(
    input: { CidrCollectionId: CidrCollectionId; Changes: CidrCollectionChange[]; CollectionVersion?: number },
    options?: RequestOptions
  ): Promise<ChangeCidrCollectionResponse> {
    const { CidrCollectionId, ...body } = input;
    return this.request("POST", "ChangeCidrCollection", "/2013-04-01/cidrcollection/{CidrCollectionId}", {
      pathParams: { CidrCollectionId },
      body,
      ...options,
    });
  }

  /** Deletes an empty CIDR collection. */
  deleteCidrCollection(
    input: { CidrCollectionId: CidrCollectionId },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteCidrCollection", "/2013-04-01/cidrcollection/{CidrCollectionId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Lists the CIDR locations of a collection. */
  listCidrLocations(
    input: {
      CidrCollectionId: CidrCollectionId;
      nexttoken?: PaginationToken;
      maxresults?: string;
      MaxResults?: string;
      NextToken?: PaginationToken;
    },
    options?: RequestOptions
  ): Promise<ListCidrLocationsResponse> {
    const { CidrCollectionId, ...query } = input;
    return this.request("GET", "ListCidrLocations", "/2013-04-01/cidrcollection/{CidrCollectionId}", {
      pathParams: { CidrCollectionId },
      query,
      ...options,
    });
  }

  /** Creates, changes or deletes resource record sets in one change batch. */
  changeResourceRecordSets(
    input: { Id: HostedZoneId; ChangeBatch: ChangeBatch },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    const { Id, ...body } = input;
    return this.request("POST", "ChangeResourceRecordSets", "/2013-04-01/hostedzone/{Id}/rrset/", {
      pathParams: { Id },
      body,
      ...options,
    });
  }

  /** Adds, edits or deletes tags for a health check or hosted zone. */
  changeTagsForResource(
    input: { ResourceType: TagResourceType; ResourceId: string; AddTags?: Tag[]; RemoveTagKeys?: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { ResourceType, ResourceId, ...body } = input;
    return this.request("POST", "ChangeTagsForResource", "/2013-04-01/tags/{ResourceType}/{ResourceId}", {
      pathParams: { ResourceType, ResourceId },
      body,
      ...options,
    });
  }

  /** Lists tags for one health check or hosted zone. */
  listTagsForResource(
    input: { ResourceType: TagResourceType; ResourceId: string },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request("GET", "ListTagsForResource", "/2013-04-01/tags/{ResourceType}/{ResourceId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Creates a CIDR collection in the current account. */
  createCidrCollection(
    input: { Name: string; CallerReference: string },
    options?: RequestOptions
  ): Promise<CreateCidrCollectionResponse> {
    return this.request("POST", "CreateCidrCollection", "/2013-04-01/cidrcollection", {
      body: input,
      ...options,
    });
  }

  /** Lists the CIDR collections of the current account. */
  listCidrCollections(
    input: { nexttoken?: PaginationToken; maxresults?: string; MaxResults?: string; NextToken?: PaginationToken } = {},
    options?: RequestOptions
  ): Promise<ListCidrCollectionsResponse> {
    return this.request("GET", "ListCidrCollections", "/2013-04-01/cidrcollection", {
      query: input,
      ...options,
    });
  }

  /** Creates a health check. */
  createHealthCheck(
    input: { CallerReference: string; HealthCheckConfig: HealthCheckConfig },
    options?: RequestOptions
  ): Promise<CreateHealthCheckResponse> {
    return this.request("POST", "CreateHealthCheck", "/2013-04-01/healthcheck", {
      body: input,
      ...options,
    });
  }

  /** Lists the health checks of the current account. */
  listHealthChecks(
    input: { marker?: string; maxitems?: string; MaxItems?: string; Marker?: string } = {},
    options?: RequestOptions
  ): Promise<ListHealthChecksResponse> {
    return this.request("GET", "ListHealthChecks", "/2013-04-01/healthcheck", {
      query: input,
      ...options,
    });
  }

  /** Creates a public or private hosted zone. */
  createHostedZone(
    input: {
      Name: DNSName;
      CallerReference: string;
      VPC?: VPC;
      HostedZoneConfig?: HostedZoneConfig;
      DelegationSetId?: string;
    },
    options?: RequestOptions
  ): Promise<CreateHostedZoneResponse> {
    return this.request("POST", "CreateHostedZone", "/2013-04-01/hostedzone", {
      body: input,
      ...options,
    });
  }

  /** Lists the public and private hosted zones of the current account. */
  listHostedZones(
    input: {
      marker?: string;
      maxitems?: string;
      delegationsetid?: string;
      MaxItems?: string;
      Marker?: string;
    } = {},
    options?: RequestOptions
  ): Promise<ListHostedZonesResponse> {
    return this.request("GET", "ListHostedZones", "/2013-04-01/hostedzone", {
      query: input,
      ...options,
    });
  }

  /** Creates a key-signing key associated with a hosted zone. */
  createKeySigningKey(
    input: {
      CallerReference: string;
      HostedZoneId: HostedZoneId;
      KeyManagementServiceArn: string;
      Name: KeySigningKeyName;
      Status: string;
    },
    options?: RequestOptions
  ): Promise<CreateKeySigningKeyResponse> {
    return this.request("POST", "CreateKeySigningKey", "/2013-04-01/keysigningkey", {
      body: input,
      ...options,
    });
  }

  /** Creates a DNS query logging configuration. */
  createQueryLoggingConfig(
    input: { HostedZoneId: HostedZoneId; CloudWatchLogsLogGroupArn: string },
    options?: RequestOptions
  ): Promise<CreateQueryLoggingConfigResponse> {
    return this.request("POST", "CreateQueryLoggingConfig", "/2013-04-01/queryloggingconfig", {
      body: input,
      ...options,
    });
  }

  /** Lists query logging configurations. */
  listQueryLoggingConfigs(
    input: {
      hostedzoneid?: HostedZoneId;
      nexttoken?: PaginationToken;
      maxresults?: string;
      MaxResults?: string;
      NextToken?: PaginationToken;
    } = {},
    options?: RequestOptions
  ): Promise<ListQueryLoggingConfigsResponse> {
    return this.request("GET", "ListQueryLoggingConfigs", "/2013-04-01/queryloggingconfig", {
      query: input,
      ...options,
    });
  }

  /** Creates a reusable delegation set. */
  createReusableDelegationSet(
    input: { CallerReference: string; HostedZoneId?: HostedZoneId },
    options?: RequestOptions
  ): Promise<CreateReusableDelegationSetResponse> {
    return this.request("POST", "CreateReusableDelegationSet", "/2013-04-01/delegationset", {
      body: input,
      ...options,
    });
  }

  /** Lists the reusable delegation sets of the current account. */
  listReusableDelegationSets(
    input: { marker?: string; maxitems?: string } = {},
    options?: RequestOptions
  ): Promise<ListReusableDelegationSetsResponse> {
    return this.request("GET", "ListReusableDelegationSets", "/2013-04-01/delegationset", {
      query: input,
      ...options,
    });
  }

  /** Creates a traffic policy. */
  createTrafficPolicy(
    input: { Name: string; Document: string; Comment?: string },
    options?: RequestOptions
  ): Promise<CreateTrafficPolicyResponse> {
    return this.request("POST", "CreateTrafficPolicy", "/2013-04-01/trafficpolicy", {
      body: input,
      ...options,
    });
  }

  /** Creates a traffic policy instance in a hosted zone. */
  createTrafficPolicyInstance(
    input: {
      HostedZoneId: HostedZoneId;
      Name: DNSName;
      TTL: number;
      TrafficPolicyId: string;
      TrafficPolicyVersion: number;
    },
    options?: RequestOptions
  ): Promise<CreateTrafficPolicyInstanceResponse> {
    return this.request("POST", "CreateTrafficPolicyInstance", "/2013-04-01/trafficpolicyinstance", {
      body: input,
      ...options,
    });
  }

  /** Creates a new version of an existing traffic policy. */
  createTrafficPolicyVersion(
    input: { Id: string; Document: string; Comment?: string },
    options?: RequestOptions
  ): Promise<CreateTrafficPolicyResponse> {
    const { Id, ...body } = input;
    return this.request("POST", "CreateTrafficPolicyVersion", "/2013-04-01/trafficpolicy/{Id}", {
      pathParams: { Id },
      body,
      ...options,
    });
  }

  /** Authorizes another account's VPC to be associated with a hosted zone. */
  createVpcAssociationAuthorization(
    input: { Id: HostedZoneId; VPC: VPC },
    options?: RequestOptions
  ): Promise<CreateVPCAssociationAuthorizationResponse> {
    const { Id, ...body } = input;
    return this.request(
      "POST",
      "CreateVPCAssociationAuthorization",
      "/2013-04-01/hostedzone/{Id}/authorizevpcassociation",
      { pathParams: { Id }, body, ...options }
    );
  }

  /** Lists the VPCs authorized to associate with a hosted zone. */
  listVpcAssociationAuthorizations(
    input: { Id: HostedZoneId; nexttoken?: PaginationToken; maxresults?: string },
    options?: RequestOptions
  ): Promise<ListVPCAssociationAuthorizationsResponse> {
    const { Id, ...query } = input;
    return this.request(
      "GET",
      "ListVPCAssociationAuthorizations",
      "/2013-04-01/hostedzone/{Id}/authorizevpcassociation",
      { pathParams: { Id }, query, ...options }
    );
  }

  /** Deactivates a key-signing key so DNSSEC stops using it for signing. */
  deactivateKeySigningKey(
    input: { HostedZoneId: HostedZoneId; Name: KeySigningKeyName },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.request("POST", "DeactivateKeySigningKey", "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}/deactivate", {
      pathParams: input,
      ...options,
    });
  }

  /** Deletes a health check. */
  deleteHealthCheck(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteHealthCheck", "/2013-04-01/healthcheck/{HealthCheckId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets information about a health check. */
  getHealthCheck(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<GetHealthCheckResponse> {
    return this.request("GET", "GetHealthCheck", "/2013-04-01/healthcheck/{HealthCheckId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates an existing health check. */
  updateHealthCheck(
    input: {
      HealthCheckId: HealthCheckId;
      HealthCheckVersion?: number;
      IPAddress?: string;
      Port?: number;
      ResourcePath?: string;
      FullyQualifiedDomainName?: string;
      SearchString?: string;
      FailureThreshold?: number;
      Inverted?: boolean;
      Disabled?: boolean;
      HealthThreshold?: number;
      ChildHealthChecks?: string[];
      EnableSNI?: boolean;
      Regions?: string[];
      AlarmIdentifier?: { Region?: string; Name?: string };
      InsufficientDataHealthStatus?: string;
      ResetElements?: string[];
    },
    options?: RequestOptions
  ): Promise<GetHealthCheckResponse> {
    const { HealthCheckId, ...body } = input;
    return this.request("POST", "UpdateHealthCheck", "/2013-04-01/healthcheck/{HealthCheckId}", {
      pathParams: { HealthCheckId },
      body,
      ...options,
    });
  }

  /** Deletes a hosted zone. */
  deleteHostedZone(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.request("DELETE", "DeleteHostedZone", "/2013-04-01/hostedzone/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets information about a hosted zone, including its name servers. */
  getHostedZone(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<GetHostedZoneResponse> {
    return this.request("GET", "GetHostedZone", "/2013-04-01/hostedzone/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates the comment for a hosted zone. */
  updateHostedZoneComment(
    input: { Id: HostedZoneId; Comment?: string },
    options?: RequestOptions
  ): Promise<GetHostedZoneResponse> {
    const { Id, ...body } = input;
    return this.request("POST", "UpdateHostedZoneComment", "/2013-04-01/hostedzone/{Id}", {
      pathParams: { Id },
      body,
      ...options,
    });
  }

  /** Deletes a key-signing key. */
  deleteKeySigningKey(
    input: { HostedZoneId: HostedZoneId; Name: KeySigningKeyName },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.request("DELETE", "DeleteKeySigningKey", "/2013-04-01/keysigningkey/{HostedZoneId}/{Name}", {
      pathParams: input,
      ...options,
    });
  }

  /** Deletes a query logging configuration. */
  deleteQueryLoggingConfig(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteQueryLoggingConfig", "/2013-04-01/queryloggingconfig/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets a query logging configuration. */
  getQueryLoggingConfig(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<GetQueryLoggingConfigResponse> {
    return this.request("GET", "GetQueryLoggingConfig", "/2013-04-01/queryloggingconfig/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Deletes a reusable delegation set. */
  deleteReusableDelegationSet(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteReusableDelegationSet", "/2013-04-01/delegationset/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets a reusable delegation set and its name servers. */
  getReusableDelegationSet(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<GetReusableDelegationSetResponse> {
    return this.request("GET", "GetReusableDelegationSet", "/2013-04-01/delegationset/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Deletes a traffic policy version. */
  deleteTrafficPolicy(
    input: { Id: string; Version: number },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteTrafficPolicy", "/2013-04-01/trafficpolicy/{Id}/{Version}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets one traffic policy version. */
  getTrafficPolicy(
    input: { Id: string; Version: number },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyResponse> {
    return this.request("GET", "GetTrafficPolicy", "/2013-04-01/trafficpolicy/{Id}/{Version}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates the comment of a traffic policy version. */
  updateTrafficPolicyComment(
    input: { Id: string; Version: number; Comment: string },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyResponse> {
    const { Id, Version, ...body } = input;
    return this.request("POST", "UpdateTrafficPolicyComment", "/2013-04-01/trafficpolicy/{Id}/{Version}", {
      pathParams: { Id, Version },
      body,
      ...options,
    });
  }

  /** Deletes a traffic policy instance and its record sets. */
  deleteTrafficPolicyInstance(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteTrafficPolicyInstance", "/2013-04-01/trafficpolicyinstance/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets a traffic policy instance. */
  getTrafficPolicyInstance(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyInstanceResponse> {
    return this.request("GET", "GetTrafficPolicyInstance", "/2013-04-01/trafficpolicyinstance/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates a traffic policy instance. */
  updateTrafficPolicyInstance(
    input: { Id: string; TTL: number; TrafficPolicyId: string; TrafficPolicyVersion: number },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyInstanceResponse> {
    const { Id, ...body } = input;
    return this.request("POST", "UpdateTrafficPolicyInstance", "/2013-04-01/trafficpolicyinstance/{Id}", {
      pathParams: { Id },
      body,
      ...options,
    });
  }

  /** Removes authorization for a VPC association. */
  deleteVpcAssociationAuthorization(
    input: { Id: HostedZoneId; VPC: VPC },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { Id, ...body } = input;
    return this.request(
      "POST",
      "DeleteVPCAssociationAuthorization",
      "/2013-04-01/hostedzone/{Id}/deauthorizevpcassociation",
      { pathParams: { Id }, body, ...options }
    );
  }

  /** Disables DNSSEC signing in a hosted zone. */
  disableHostedZoneDnssec(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.request("POST", "DisableHostedZoneDNSSEC", "/2013-04-01/hostedzone/{Id}/disable-dnssec", {
      pathParams: input,
      ...options,
    });
  }

  /** Disassociates a VPC from a private hosted zone. */
  disassociateVpcFromHostedZone(
    input: { Id: HostedZoneId; VPC: VPC; Comment?: string },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    const { Id, ...body } = input;
    return this.request("POST", "DisassociateVPCFromHostedZone", "/2013-04-01/hostedzone/{Id}/disassociatevpc", {
      pathParams: { Id },
      body,
      ...options,
    });
  }

  /** Enables DNSSEC signing in a hosted zone. */
  enableHostedZoneDnssec(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.request("POST", "EnableHostedZoneDNSSEC", "/2013-04-01/hostedzone/{Id}/enable-dnssec", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets one limit of the current account. */
  getAccountLimit(input: { Type: string }, options?: RequestOptions): Promise<GetAccountLimitResponse> {
    return this.request("GET", "GetAccountLimit", "/2013-04-01/accountlimit/{Type}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets the status of a change batch. */
  getChange(input: { Id: ChangeId }, options?: RequestOptions): Promise<GetChangeResponse> {
    return this.request("GET", "GetChange", "/2013-04-01/change/{Id}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets the IP ranges of the Route 53 health checkers. */
  getCheckerIpRanges(options?: RequestOptions): Promise<GetCheckerIpRangesResponse> {
    return this.request("GET", "GetCheckerIpRanges", "/2013-04-01/checkeripranges", options ?? {});
  }

  /** Gets DNSSEC information for a hosted zone. */
  getDnssec(input: { Id: HostedZoneId }, options?: RequestOptions): Promise<GetDNSSECResponse> {
    return this.request("GET", "GetDNSSEC", "/2013-04-01/hostedzone/{Id}/dnssec", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets information about a supported geolocation. */
  getGeoLocation(
    input: { continentcode?: string; countrycode?: string; subdivisioncode?: string } = {},
    options?: RequestOptions
  ): Promise<GetGeoLocationResponse> {
    return this.request("GET", "GetGeoLocation", "/2013-04-01/geolocation", {
      query: input,
      ...options,
    });
  }

  /** Counts the health checks of the current account. */
  getHealthCheckCount(options?: RequestOptions): Promise<GetHealthCheckCountResponse> {
    return this.request("GET", "GetHealthCheckCount", "/2013-04-01/healthcheckcount", options ?? {});
  }

  /** Gets the most recent failure reason of a health check. */
  getHealthCheckLastFailureReason(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<GetHealthCheckLastFailureReasonResponse> {
    return this.request(
      "GET",
      "GetHealthCheckLastFailureReason",
      "/2013-04-01/healthcheck/{HealthCheckId}/lastfailurereason",
      { pathParams: input, ...options }
    );
  }

  /** Gets the current status of a health check. */
  getHealthCheckStatus(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<GetHealthCheckStatusResponse> {
    return this.request("GET", "GetHealthCheckStatus", "/2013-04-01/healthcheck/{HealthCheckId}/status", {
      pathParams: input,
      ...options,
    });
  }

  /** Counts the hosted zones of the current account. */
  getHostedZoneCount(options?: RequestOptions): Promise<GetHostedZoneCountResponse> {
    return this.request("GET", "GetHostedZoneCount", "/2013-04-01/hostedzonecount", options ?? {});
  }

  /** Gets one limit of a hosted zone. */
  getHostedZoneLimit(
    input: { Id: HostedZoneId; Type: string },
    options?: RequestOptions
  ): Promise<GetHostedZoneLimitResponse> {
    return this.request("GET", "GetHostedZoneLimit", "/2013-04-01/hostedzonelimit/{Id}/{Type}", {
      pathParams: input,
      ...options,
    });
  }

  /** Gets one limit of a reusable delegation set. */
  getReusableDelegationSetLimit(
    input: { Id: string; Type: string },
    options?: RequestOptions
  ): Promise<GetReusableDelegationSetLimitResponse> {
    return this.request(
      "GET",
      "GetReusableDelegationSetLimit",
      "/2013-04-01/reusabledelegationsetlimit/{Id}/{Type}",
      { pathParams: input, ...options }
    );
  }

  /** Counts the traffic policy instances of the current account. */
  getTrafficPolicyInstanceCount(options?: RequestOptions): Promise<GetTrafficPolicyInstanceCountResponse> {
    return this.request(
      "GET",
      "GetTrafficPolicyInstanceCount",
      "/2013-04-01/trafficpolicyinstancecount",
      options ?? {}
    );
  }

  /** Lists the CIDR blocks of a collection location. */
  listCidrBlocks(
    input: {
      CidrCollectionId: CidrCollectionId;
      location?: string;
      nexttoken?: PaginationToken;
      maxresults?: string;
      MaxResults?: string;
      NextToken?: PaginationToken;
    },
    options?: RequestOptions
  ): Promise<ListCidrBlocksResponse> {
    const { CidrCollectionId, ...query } = input;
    return this.request(
      "GET",
      "ListCidrBlocks",
      "/2013-04-01/cidrcollection/{CidrCollectionId}/cidrblocks",
      { pathParams: { CidrCollectionId }, query, ...options }
    );
  }

  /** Lists the geographic locations supported for geolocation routing. */
  listGeoLocations(
    input: {
      startcontinentcode?: string;
      startcountrycode?: string;
      startsubdivisioncode?: string;
      maxitems?: string;
    } = {},
    options?: RequestOptions
  ): Promise<ListGeoLocationsResponse> {
    return this.request("GET", "ListGeoLocations", "/2013-04-01/geolocations", {
      query: input,
      ...options,
    });
  }

  /** Lists hosted zones in lexicographic order by domain name. */
  listHostedZonesByName(
    input: { dnsname?: DNSName; hostedzoneid?: HostedZoneId; maxitems?: string } = {},
    options?: RequestOptions
  ): Promise<ListHostedZonesByNameResponse> {
    return this.request("GET", "ListHostedZonesByName", "/2013-04-01/hostedzonesbyname", {
      query: input,
      ...options,
    });
  }

  /** Lists the private hosted zones associated with one VPC. */
  listHostedZonesByVpc(
    input: {
      vpcid: string;
      vpcregion: VPCRegion;
      maxitems?: string;
      nexttoken?: PaginationToken;
    },
    options?: RequestOptions
  ): Promise<ListHostedZonesByVPCResponse> {
    return this.request("GET", "ListHostedZonesByVPC", "/2013-04-01/hostedzonesbyvpc#vpcid&vpcregion", {
      query: input,
      ...options,
    });
  }

  /** Lists the resource record sets of a hosted zone. */
  listResourceRecordSets(
    input: {
      Id: HostedZoneId;
      name?: DNSName;
      type?: RRType;
      identifier?: string;
      maxitems?: string;
      MaxItems?: string;
      StartRecordName?: DNSName;
      StartRecordType?: string;
      StartRecordIdentifier?: string;
    },
    options?: RequestOptions
  ): Promise<ListResourceRecordSetsResponse> {
    const { Id, ...query } = input;
    return this.request("GET", "ListResourceRecordSets", "/2013-04-01/hostedzone/{Id}/rrset", {
      pathParams: { Id },
      query,
      ...options,
    });
  }

  /** Lists tags for up to ten health checks or hosted zones. */
  listTagsForResources(
    input: { ResourceType: TagResourceType; ResourceIds: string[] },
    options?: RequestOptions
  ): Promise<ListTagsForResourcesResponse> {
    const { ResourceType, ...body } = input;
    return this.request("POST", "ListTagsForResources", "/2013-04-01/tags/{ResourceType}", {
      pathParams: { ResourceType },
      body,
      ...options,
    });
  }

  /** Lists the traffic policies of the current account. */
  listTrafficPolicies(
    input: { trafficpolicyid?: string; maxitems?: string } = {},
    options?: RequestOptions
  ): Promise<ListTrafficPoliciesResponse> {
    return this.request("GET", "ListTrafficPolicies", "/2013-04-01/trafficpolicies", {
      query: input,
      ...options,
    });
  }

  /** Lists traffic policy instances of the current account. */
  listTrafficPolicyInstances(
    input: {
      hostedzoneid?: HostedZoneId;
      trafficpolicyinstancename?: DNSName;
      trafficpolicyinstancetype?: RRType;
      maxitems?: string;
    } = {},
    options?: RequestOptions
  ): Promise<ListTrafficPolicyInstancesResponse> {
    return this.request("GET", "ListTrafficPolicyInstances", "/2013-04-01/trafficpolicyinstances", {
      query: input,
      ...options,
    });
  }

  /** Lists traffic policy instances created in one hosted zone. */
  listTrafficPolicyInstancesByHostedZone(
    input: {
      id: HostedZoneId;
      trafficpolicyinstancename?: DNSName;
      trafficpolicyinstancetype?: RRType;
      maxitems?: string;
    },
    options?: RequestOptions
  ): Promise<ListTrafficPolicyInstancesResponse> {
    return this.request(
      "GET",
      "ListTrafficPolicyInstancesByHostedZone",
      "/2013-04-01/trafficpolicyinstances/hostedzone#id",
      { query: input, ...options }
    );
  }

  /** Lists traffic policy instances created from one traffic policy version. */
  listTrafficPolicyInstancesByPolicy(
    input: {
      id: string;
      version: number;
      hostedzoneid?: HostedZoneId;
      trafficpolicyinstancename?: DNSName;
      trafficpolicyinstancetype?: RRType;
      maxitems?: string;
    },
    options?: RequestOptions
  ): Promise<ListTrafficPolicyInstancesResponse> {
    return this.request(
      "GET",
      "ListTrafficPolicyInstancesByPolicy",
      "/2013-04-01/trafficpolicyinstances/trafficpolicy#id&version",
      { query: input, ...options }
    );
  }

  /** Lists all versions of one traffic policy. */
  listTrafficPolicyVersions(
    input: { Id: string; trafficpolicyversion?: string; maxitems?: string },
    options?: RequestOptions
  ): Promise<ListTrafficPolicyVersionsResponse> {
    const { Id, ...query } = input;
    return this.request("GET", "ListTrafficPolicyVersions", "/2013-04-01/trafficpolicies/{Id}/versions", {
      pathParams: { Id },
      query,
      ...options,
    });
  }

  /** Simulates a DNS query and returns the answer Route 53 would give. */
  testDnsAnswer(
    input: {
      hostedzoneid: HostedZoneId;
      recordname: DNSName;
      recordtype: RRType;
      resolverip?: string;
      edns0clientsubnetip?: string;
      edns0clientsubnetmask?: string;
    },
    options?: RequestOptions
  ): Promise<TestDNSAnswerResponse> {
    return this.request(
      "GET",
      "TestDNSAnswer",
      "/2013-04-01/testdnsanswer#hostedzoneid&recordname&recordtype",
      { query: input, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Route53ClientConfig = {}): Route53Client {
  return new Route53Client(config);
}
