/**
 * Zero-dependency TypeScript SDK for the Amazon Route 53 API (2013-04-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport driven by a single compact route table, so each OpenAPI path and
 * operation id is stored exactly once.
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

/** Origin of the public Route 53 API. */
export const DEFAULT_BASE_URL = "https://route53.amazonaws.com";

/** Path prefix shared by every Route 53 operation. */
const P = "/2013-04-01";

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

/** One `[method, path suffix, operationId]` route of the API surface. */
export type Route = readonly [string, string, string];

/**
 * The complete API surface, one tuple per operation.
 *
 * This table is the single source of truth: {@link SDK_ENDPOINTS} and every
 * client method read from it, so no path or operation id is stored twice.
 */
const R = [
  ["POST", "/keysigningkey/{HostedZoneId}/{Name}/activate", "ActivateKeySigningKey"],
  ["POST", "/hostedzone/{Id}/associatevpc", "AssociateVPCWithHostedZone"],
  ["POST", "/cidrcollection/{CidrCollectionId}", "ChangeCidrCollection"],
  ["DELETE", "/cidrcollection/{CidrCollectionId}", "DeleteCidrCollection"],
  ["GET", "/cidrcollection/{CidrCollectionId}", "ListCidrLocations"],
  ["POST", "/hostedzone/{Id}/rrset/", "ChangeResourceRecordSets"],
  ["POST", "/tags/{ResourceType}/{ResourceId}", "ChangeTagsForResource"],
  ["GET", "/tags/{ResourceType}/{ResourceId}", "ListTagsForResource"],
  ["POST", "/cidrcollection", "CreateCidrCollection"],
  ["GET", "/cidrcollection", "ListCidrCollections"],
  ["POST", "/healthcheck", "CreateHealthCheck"],
  ["GET", "/healthcheck", "ListHealthChecks"],
  ["POST", "/hostedzone", "CreateHostedZone"],
  ["GET", "/hostedzone", "ListHostedZones"],
  ["POST", "/keysigningkey", "CreateKeySigningKey"],
  ["POST", "/queryloggingconfig", "CreateQueryLoggingConfig"],
  ["GET", "/queryloggingconfig", "ListQueryLoggingConfigs"],
  ["POST", "/delegationset", "CreateReusableDelegationSet"],
  ["GET", "/delegationset", "ListReusableDelegationSets"],
  ["POST", "/trafficpolicy", "CreateTrafficPolicy"],
  ["POST", "/trafficpolicyinstance", "CreateTrafficPolicyInstance"],
  ["POST", "/trafficpolicy/{Id}", "CreateTrafficPolicyVersion"],
  ["POST", "/hostedzone/{Id}/authorizevpcassociation", "CreateVPCAssociationAuthorization"],
  ["GET", "/hostedzone/{Id}/authorizevpcassociation", "ListVPCAssociationAuthorizations"],
  ["POST", "/keysigningkey/{HostedZoneId}/{Name}/deactivate", "DeactivateKeySigningKey"],
  ["DELETE", "/healthcheck/{HealthCheckId}", "DeleteHealthCheck"],
  ["GET", "/healthcheck/{HealthCheckId}", "GetHealthCheck"],
  ["POST", "/healthcheck/{HealthCheckId}", "UpdateHealthCheck"],
  ["DELETE", "/hostedzone/{Id}", "DeleteHostedZone"],
  ["GET", "/hostedzone/{Id}", "GetHostedZone"],
  ["POST", "/hostedzone/{Id}", "UpdateHostedZoneComment"],
  ["DELETE", "/keysigningkey/{HostedZoneId}/{Name}", "DeleteKeySigningKey"],
  ["DELETE", "/queryloggingconfig/{Id}", "DeleteQueryLoggingConfig"],
  ["GET", "/queryloggingconfig/{Id}", "GetQueryLoggingConfig"],
  ["DELETE", "/delegationset/{Id}", "DeleteReusableDelegationSet"],
  ["GET", "/delegationset/{Id}", "GetReusableDelegationSet"],
  ["DELETE", "/trafficpolicy/{Id}/{Version}", "DeleteTrafficPolicy"],
  ["GET", "/trafficpolicy/{Id}/{Version}", "GetTrafficPolicy"],
  ["POST", "/trafficpolicy/{Id}/{Version}", "UpdateTrafficPolicyComment"],
  ["DELETE", "/trafficpolicyinstance/{Id}", "DeleteTrafficPolicyInstance"],
  ["GET", "/trafficpolicyinstance/{Id}", "GetTrafficPolicyInstance"],
  ["POST", "/trafficpolicyinstance/{Id}", "UpdateTrafficPolicyInstance"],
  ["POST", "/hostedzone/{Id}/deauthorizevpcassociation", "DeleteVPCAssociationAuthorization"],
  ["POST", "/hostedzone/{Id}/disable-dnssec", "DisableHostedZoneDNSSEC"],
  ["POST", "/hostedzone/{Id}/disassociatevpc", "DisassociateVPCFromHostedZone"],
  ["POST", "/hostedzone/{Id}/enable-dnssec", "EnableHostedZoneDNSSEC"],
  ["GET", "/accountlimit/{Type}", "GetAccountLimit"],
  ["GET", "/change/{Id}", "GetChange"],
  ["GET", "/checkeripranges", "GetCheckerIpRanges"],
  ["GET", "/hostedzone/{Id}/dnssec", "GetDNSSEC"],
  ["GET", "/geolocation", "GetGeoLocation"],
  ["GET", "/healthcheckcount", "GetHealthCheckCount"],
  ["GET", "/healthcheck/{HealthCheckId}/lastfailurereason", "GetHealthCheckLastFailureReason"],
  ["GET", "/healthcheck/{HealthCheckId}/status", "GetHealthCheckStatus"],
  ["GET", "/hostedzonecount", "GetHostedZoneCount"],
  ["GET", "/hostedzonelimit/{Id}/{Type}", "GetHostedZoneLimit"],
  ["GET", "/reusabledelegationsetlimit/{Id}/{Type}", "GetReusableDelegationSetLimit"],
  ["GET", "/trafficpolicyinstancecount", "GetTrafficPolicyInstanceCount"],
  ["GET", "/cidrcollection/{CidrCollectionId}/cidrblocks", "ListCidrBlocks"],
  ["GET", "/geolocations", "ListGeoLocations"],
  ["GET", "/hostedzonesbyname", "ListHostedZonesByName"],
  ["GET", "/hostedzonesbyvpc#vpcid&vpcregion", "ListHostedZonesByVPC"],
  ["GET", "/hostedzone/{Id}/rrset", "ListResourceRecordSets"],
  ["POST", "/tags/{ResourceType}", "ListTagsForResources"],
  ["GET", "/trafficpolicies", "ListTrafficPolicies"],
  ["GET", "/trafficpolicyinstances", "ListTrafficPolicyInstances"],
  ["GET", "/trafficpolicyinstances/hostedzone#id", "ListTrafficPolicyInstancesByHostedZone"],
  ["GET", "/trafficpolicyinstances/trafficpolicy#id&version", "ListTrafficPolicyInstancesByPolicy"],
  ["GET", "/trafficpolicies/{Id}/versions", "ListTrafficPolicyVersions"],
  ["GET", "/testdnsanswer#hostedzoneid&recordname&recordtype", "TestDNSAnswer"],
] as const satisfies readonly Route[];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = R.map(([method, path, operationId]) => ({
  method,
  path: P + path,
  operationId,
}));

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
 * wrapper that only selects its route from {@link R}.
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

  /**
   * Runs route `i` of {@link R}: fields named by the path template become path
   * parameters, the remaining fields become the query string on `GET` and the
   * JSON request body otherwise.
   */
  private async call<T>(i: number, input: JsonObject = {}, options?: RequestOptions): Promise<T> {
    const [method, template, operationId] = R[i]!;
    const { path, fragmentKeys } = splitTemplate(template);
    const names = path.match(/\{([^}]+)\}/g)?.map((name) => name.slice(1, -1)) ?? [];
    const pathParams: Record<string, string> = {};
    const query: QueryParams = {};
    const body: JsonObject = {};
    for (const [key, value] of Object.entries(input)) {
      if (names.includes(key)) {
        if (value !== undefined) {
          pathParams[key] = String(value);
        }
      } else if (method === "GET") {
        query[key] = value as QueryParams[string];
      } else {
        body[key] = value;
      }
    }
    for (const key of fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(P + path, pathParams), query);
    const payload = Object.keys(body).length === 0 ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers;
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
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
        if ([429, 500, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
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
    return this.call(0, input, options);
  }

  /** Associates an Amazon VPC with a private hosted zone. */
  associateVpcWithHostedZone(
    input: { Id: HostedZoneId; VPC: VPC; Comment?: string },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(1, input, options);
  }

  /** Creates, changes or deletes CIDR blocks inside a collection. */
  changeCidrCollection(
    input: { CidrCollectionId: CidrCollectionId; Changes: CidrCollectionChange[]; CollectionVersion?: number },
    options?: RequestOptions
  ): Promise<ChangeCidrCollectionResponse> {
    return this.call(2, input, options);
  }

  /** Deletes an empty CIDR collection. */
  deleteCidrCollection(
    input: { CidrCollectionId: CidrCollectionId },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(3, input, options);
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
    return this.call(4, input, options);
  }

  /** Creates, changes or deletes resource record sets in one change batch. */
  changeResourceRecordSets(
    input: { Id: HostedZoneId; ChangeBatch: ChangeBatch },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(5, input, options);
  }

  /** Adds, edits or deletes tags for a health check or hosted zone. */
  changeTagsForResource(
    input: { ResourceType: TagResourceType; ResourceId: string; AddTags?: Tag[]; RemoveTagKeys?: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(6, input, options);
  }

  /** Lists tags for one health check or hosted zone. */
  listTagsForResource(
    input: { ResourceType: TagResourceType; ResourceId: string },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.call(7, input, options);
  }

  /** Creates a CIDR collection in the current account. */
  createCidrCollection(
    input: { Name: string; CallerReference: string },
    options?: RequestOptions
  ): Promise<CreateCidrCollectionResponse> {
    return this.call(8, input, options);
  }

  /** Lists the CIDR collections of the current account. */
  listCidrCollections(
    input: { nexttoken?: PaginationToken; maxresults?: string; MaxResults?: string; NextToken?: PaginationToken } = {},
    options?: RequestOptions
  ): Promise<ListCidrCollectionsResponse> {
    return this.call(9, input, options);
  }

  /** Creates a health check. */
  createHealthCheck(
    input: { CallerReference: string; HealthCheckConfig: HealthCheckConfig },
    options?: RequestOptions
  ): Promise<CreateHealthCheckResponse> {
    return this.call(10, input, options);
  }

  /** Lists the health checks of the current account. */
  listHealthChecks(
    input: { marker?: string; maxitems?: string; MaxItems?: string; Marker?: string } = {},
    options?: RequestOptions
  ): Promise<ListHealthChecksResponse> {
    return this.call(11, input, options);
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
    return this.call(12, input, options);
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
    return this.call(13, input, options);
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
    return this.call(14, input, options);
  }

  /** Creates a DNS query logging configuration. */
  createQueryLoggingConfig(
    input: { HostedZoneId: HostedZoneId; CloudWatchLogsLogGroupArn: string },
    options?: RequestOptions
  ): Promise<CreateQueryLoggingConfigResponse> {
    return this.call(15, input, options);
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
    return this.call(16, input, options);
  }

  /** Creates a reusable delegation set. */
  createReusableDelegationSet(
    input: { CallerReference: string; HostedZoneId?: HostedZoneId },
    options?: RequestOptions
  ): Promise<CreateReusableDelegationSetResponse> {
    return this.call(17, input, options);
  }

  /** Lists the reusable delegation sets of the current account. */
  listReusableDelegationSets(
    input: { marker?: string; maxitems?: string } = {},
    options?: RequestOptions
  ): Promise<ListReusableDelegationSetsResponse> {
    return this.call(18, input, options);
  }

  /** Creates a traffic policy. */
  createTrafficPolicy(
    input: { Name: string; Document: string; Comment?: string },
    options?: RequestOptions
  ): Promise<CreateTrafficPolicyResponse> {
    return this.call(19, input, options);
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
    return this.call(20, input, options);
  }

  /** Creates a new version of an existing traffic policy. */
  createTrafficPolicyVersion(
    input: { Id: string; Document: string; Comment?: string },
    options?: RequestOptions
  ): Promise<CreateTrafficPolicyResponse> {
    return this.call(21, input, options);
  }

  /** Authorizes another account's VPC to be associated with a hosted zone. */
  createVpcAssociationAuthorization(
    input: { Id: HostedZoneId; VPC: VPC },
    options?: RequestOptions
  ): Promise<CreateVPCAssociationAuthorizationResponse> {
    return this.call(22, input, options);
  }

  /** Lists the VPCs authorized to associate with a hosted zone. */
  listVpcAssociationAuthorizations(
    input: { Id: HostedZoneId; nexttoken?: PaginationToken; maxresults?: string },
    options?: RequestOptions
  ): Promise<ListVPCAssociationAuthorizationsResponse> {
    return this.call(23, input, options);
  }

  /** Deactivates a key-signing key so DNSSEC stops using it for signing. */
  deactivateKeySigningKey(
    input: { HostedZoneId: HostedZoneId; Name: KeySigningKeyName },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(24, input, options);
  }

  /** Deletes a health check. */
  deleteHealthCheck(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(25, input, options);
  }

  /** Gets information about a health check. */
  getHealthCheck(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<GetHealthCheckResponse> {
    return this.call(26, input, options);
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
    return this.call(27, input, options);
  }

  /** Deletes a hosted zone. */
  deleteHostedZone(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(28, input, options);
  }

  /** Gets information about a hosted zone, including its name servers. */
  getHostedZone(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<GetHostedZoneResponse> {
    return this.call(29, input, options);
  }

  /** Updates the comment for a hosted zone. */
  updateHostedZoneComment(
    input: { Id: HostedZoneId; Comment?: string },
    options?: RequestOptions
  ): Promise<GetHostedZoneResponse> {
    return this.call(30, input, options);
  }

  /** Deletes a key-signing key. */
  deleteKeySigningKey(
    input: { HostedZoneId: HostedZoneId; Name: KeySigningKeyName },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(31, input, options);
  }

  /** Deletes a query logging configuration. */
  deleteQueryLoggingConfig(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(32, input, options);
  }

  /** Gets a query logging configuration. */
  getQueryLoggingConfig(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<GetQueryLoggingConfigResponse> {
    return this.call(33, input, options);
  }

  /** Deletes a reusable delegation set. */
  deleteReusableDelegationSet(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(34, input, options);
  }

  /** Gets a reusable delegation set and its name servers. */
  getReusableDelegationSet(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<GetReusableDelegationSetResponse> {
    return this.call(35, input, options);
  }

  /** Deletes a traffic policy version. */
  deleteTrafficPolicy(
    input: { Id: string; Version: number },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(36, input, options);
  }

  /** Gets one traffic policy version. */
  getTrafficPolicy(
    input: { Id: string; Version: number },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyResponse> {
    return this.call(37, input, options);
  }

  /** Updates the comment of a traffic policy version. */
  updateTrafficPolicyComment(
    input: { Id: string; Version: number; Comment: string },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyResponse> {
    return this.call(38, input, options);
  }

  /** Deletes a traffic policy instance and its record sets. */
  deleteTrafficPolicyInstance(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(39, input, options);
  }

  /** Gets a traffic policy instance. */
  getTrafficPolicyInstance(
    input: { Id: string },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyInstanceResponse> {
    return this.call(40, input, options);
  }

  /** Updates a traffic policy instance. */
  updateTrafficPolicyInstance(
    input: { Id: string; TTL: number; TrafficPolicyId: string; TrafficPolicyVersion: number },
    options?: RequestOptions
  ): Promise<GetTrafficPolicyInstanceResponse> {
    return this.call(41, input, options);
  }

  /** Removes authorization for a VPC association. */
  deleteVpcAssociationAuthorization(
    input: { Id: HostedZoneId; VPC: VPC },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(42, input, options);
  }

  /** Disables DNSSEC signing in a hosted zone. */
  disableHostedZoneDnssec(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(43, input, options);
  }

  /** Disassociates a VPC from a private hosted zone. */
  disassociateVpcFromHostedZone(
    input: { Id: HostedZoneId; VPC: VPC; Comment?: string },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(44, input, options);
  }

  /** Enables DNSSEC signing in a hosted zone. */
  enableHostedZoneDnssec(
    input: { Id: HostedZoneId },
    options?: RequestOptions
  ): Promise<ChangeResponse> {
    return this.call(45, input, options);
  }

  /** Gets one limit of the current account. */
  getAccountLimit(input: { Type: string }, options?: RequestOptions): Promise<GetAccountLimitResponse> {
    return this.call(46, input, options);
  }

  /** Gets the status of a change batch. */
  getChange(input: { Id: ChangeId }, options?: RequestOptions): Promise<GetChangeResponse> {
    return this.call(47, input, options);
  }

  /** Gets the IP ranges of the Route 53 health checkers. */
  getCheckerIpRanges(options?: RequestOptions): Promise<GetCheckerIpRangesResponse> {
    return this.call(48, {}, options);
  }

  /** Gets DNSSEC information for a hosted zone. */
  getDnssec(input: { Id: HostedZoneId }, options?: RequestOptions): Promise<GetDNSSECResponse> {
    return this.call(49, input, options);
  }

  /** Gets information about a supported geolocation. */
  getGeoLocation(
    input: { continentcode?: string; countrycode?: string; subdivisioncode?: string } = {},
    options?: RequestOptions
  ): Promise<GetGeoLocationResponse> {
    return this.call(50, input, options);
  }

  /** Counts the health checks of the current account. */
  getHealthCheckCount(options?: RequestOptions): Promise<GetHealthCheckCountResponse> {
    return this.call(51, {}, options);
  }

  /** Gets the most recent failure reason of a health check. */
  getHealthCheckLastFailureReason(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<GetHealthCheckLastFailureReasonResponse> {
    return this.call(52, input, options);
  }

  /** Gets the current status of a health check. */
  getHealthCheckStatus(
    input: { HealthCheckId: HealthCheckId },
    options?: RequestOptions
  ): Promise<GetHealthCheckStatusResponse> {
    return this.call(53, input, options);
  }

  /** Counts the hosted zones of the current account. */
  getHostedZoneCount(options?: RequestOptions): Promise<GetHostedZoneCountResponse> {
    return this.call(54, {}, options);
  }

  /** Gets one limit of a hosted zone. */
  getHostedZoneLimit(
    input: { Id: HostedZoneId; Type: string },
    options?: RequestOptions
  ): Promise<GetHostedZoneLimitResponse> {
    return this.call(55, input, options);
  }

  /** Gets one limit of a reusable delegation set. */
  getReusableDelegationSetLimit(
    input: { Id: string; Type: string },
    options?: RequestOptions
  ): Promise<GetReusableDelegationSetLimitResponse> {
    return this.call(56, input, options);
  }

  /** Counts the traffic policy instances of the current account. */
  getTrafficPolicyInstanceCount(options?: RequestOptions): Promise<GetTrafficPolicyInstanceCountResponse> {
    return this.call(57, {}, options);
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
    return this.call(58, input, options);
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
    return this.call(59, input, options);
  }

  /** Lists hosted zones in lexicographic order by domain name. */
  listHostedZonesByName(
    input: { dnsname?: DNSName; hostedzoneid?: HostedZoneId; maxitems?: string } = {},
    options?: RequestOptions
  ): Promise<ListHostedZonesByNameResponse> {
    return this.call(60, input, options);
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
    return this.call(61, input, options);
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
    return this.call(62, input, options);
  }

  /** Lists tags for up to ten health checks or hosted zones. */
  listTagsForResources(
    input: { ResourceType: TagResourceType; ResourceIds: string[] },
    options?: RequestOptions
  ): Promise<ListTagsForResourcesResponse> {
    return this.call(63, input, options);
  }

  /** Lists the traffic policies of the current account. */
  listTrafficPolicies(
    input: { trafficpolicyid?: string; maxitems?: string } = {},
    options?: RequestOptions
  ): Promise<ListTrafficPoliciesResponse> {
    return this.call(64, input, options);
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
    return this.call(65, input, options);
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
    return this.call(66, input, options);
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
    return this.call(67, input, options);
  }

  /** Lists all versions of one traffic policy. */
  listTrafficPolicyVersions(
    input: { Id: string; trafficpolicyversion?: string; maxitems?: string },
    options?: RequestOptions
  ): Promise<ListTrafficPolicyVersionsResponse> {
    return this.call(68, input, options);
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
    return this.call(69, input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Route53ClientConfig = {}): Route53Client {
  return new Route53Client(config);
}
