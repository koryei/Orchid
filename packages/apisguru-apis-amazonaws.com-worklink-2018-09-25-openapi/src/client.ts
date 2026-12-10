/**
 * Zero-dependency TypeScript SDK for Amazon WorkLink (2018-09-25).
 *
 * Uses only Web Standards: fetch, URL, Headers, URLSearchParams and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: operations are
 * REST-style paths on the service endpoint with JSON request bodies.
 *
 * Every outbound request is hardened: headers are screened for injection,
 * payloads are screened for prototype-pollution keys and unbounded nesting,
 * URLs are locked to the configured origin, and error bodies/messages are
 * redacted before they can reach a log.
 */
import { appendQuery } from "./query";
import {
  UnsafeInputError,
  assertBounded,
  assertSafeHeader,
  redactMessage,
  redactSecrets,
  sanitizePayload,
  type CredentialSource,
} from "./security";
import { fillPath, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link WorklinkClient}. */
export interface WorklinkClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  credentials?: CredentialSource;
}

/** Error thrown for every non-2xx response. */
export class WorklinkApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(redactMessage(message));
    this.name = "WorklinkApiError";
    this.status = status;
    this.body = redactSecrets(body);
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://worklink.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a WorkLink resource. */
export type FleetArn = string;
/** Fully qualified domain name. */
export type DomainName = string;
/** Amazon Resource Name of an ACM certificate. */
export type AcmCertificateArn = string;
/** Human-readable display name. */
export type DisplayName = string;
/** Unique identifier of a WorkLink resource. */
export type Id = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results in one page. */
export type MaxResults = number;
/** PEM-encoded certificate or certificate chain. */
export type Certificate = string;
/** Key of a resource tag. */
export type TagKey = string;
/** Value of a resource tag. */
export type TagValue = string;
/** Map of tag keys to tag values. */
export type TagMap = Record<string, TagValue>;
/** ISO-8601 timestamp. */
export type DateTime = string;
/** Subnet identifier of the customer VPC. */
export type SubnetId = string;
/** Security group identifier of the customer VPC. */
export type SecurityGroupId = string;
/** VPC identifier with connectivity to associated websites. */
export type VpcId = string;

/** Authorization provider type supported by WorkLink. */
export type AuthorizationProviderType = "SAML";

/** Identity provider type supported by WorkLink. */
export type IdentityProviderType = "SAML";

/** Lifecycle status of a fleet. */
export type FleetStatus =
  | "CREATING"
  | "ACTIVE"
  | "DELETING"
  | "DELETED"
  | "FAILED_TO_CREATE"
  | "FAILED_TO_DELETE";

/** Lifecycle status of a domain. */
export type DomainStatus =
  | "PENDING_VALIDATION"
  | "ASSOCIATING"
  | "ACTIVE"
  | "INACTIVE"
  | "DISASSOCIATING"
  | "DISASSOCIATED"
  | "FAILED_TO_ASSOCIATE"
  | "FAILED_TO_DISASSOCIATE";

/** Status of a registered device. */
export type DeviceStatus = "ACTIVE" | "SIGNED_OUT";

/** Summary of one registered device. */
export interface DeviceSummary {
  DeviceId?: Id;
  DeviceStatus?: DeviceStatus;
}

/** Summary of one associated domain. */
export interface DomainSummary {
  DomainName: DomainName;
  DisplayName?: DisplayName;
  CreatedTime: DateTime;
  DomainStatus: DomainStatus;
}

/** Summary of one fleet. */
export interface FleetSummary {
  FleetArn?: FleetArn;
  CreatedTime?: DateTime;
  LastUpdatedTime?: DateTime;
  FleetName?: string;
  DisplayName?: DisplayName;
  CompanyCode?: string;
  FleetStatus?: FleetStatus;
  Tags?: TagMap;
}

/** Summary of one website authorization provider. */
export interface WebsiteAuthorizationProviderSummary {
  AuthorizationProviderId?: Id;
  AuthorizationProviderType: AuthorizationProviderType;
  DomainName?: DomainName;
  CreatedTime?: DateTime;
}

/** Summary of one website certificate authority. */
export interface WebsiteCaSummary {
  WebsiteCaId?: Id;
  CreatedTime?: DateTime;
  DisplayName?: DisplayName;
}

/** Result of an operation whose response carries no meaningful body. */
export interface EmptyResult extends JsonObject {
  [key: string]: unknown;
}

/** Response of AssociateDomain. */
export type AssociateDomainResponse = EmptyResult;
/** Response of AssociateWebsiteAuthorizationProvider. */
export interface AssociateWebsiteAuthorizationProviderResponse extends EmptyResult {
  AuthorizationProviderId?: Id;
}
/** Response of AssociateWebsiteCertificateAuthority. */
export interface AssociateWebsiteCertificateAuthorityResponse extends EmptyResult {
  WebsiteCaId?: Id;
}
/** Response of CreateFleet. */
export interface CreateFleetResponse extends EmptyResult {
  FleetArn?: FleetArn;
}
/** Response of DeleteFleet. */
export type DeleteFleetResponse = EmptyResult;
/** Response of DescribeAuditStreamConfiguration. */
export interface DescribeAuditStreamConfigurationResponse extends EmptyResult {
  AuditStreamArn?: string;
}
/** Response of DescribeCompanyNetworkConfiguration. */
export interface DescribeCompanyNetworkConfigurationResponse extends EmptyResult {
  VpcId?: VpcId;
  SubnetIds?: SubnetId[];
  SecurityGroupIds?: SecurityGroupId[];
}
/** Response of DescribeDevice. */
export interface DescribeDeviceResponse extends EmptyResult {
  Status?: DeviceStatus;
  Model?: string;
  Manufacturer?: string;
  OperatingSystem?: string;
  OperatingSystemVersion?: string;
  PatchLevel?: string;
  FirstAccessedTime?: DateTime;
  LastAccessedTime?: DateTime;
  Username?: string;
}
/** Response of DescribeDevicePolicyConfiguration. */
export interface DescribeDevicePolicyConfigurationResponse extends EmptyResult {
  DeviceCaCertificate?: Certificate;
}
/** Response of DescribeDomain. */
export interface DescribeDomainResponse extends EmptyResult {
  DomainName?: DomainName;
  DisplayName?: DisplayName;
  CreatedTime?: DateTime;
  DomainStatus?: DomainStatus;
  AcmCertificateArn?: AcmCertificateArn;
}
/** Response of DescribeFleetMetadata. */
export interface DescribeFleetMetadataResponse extends EmptyResult {
  CreatedTime?: DateTime;
  LastUpdatedTime?: DateTime;
  FleetName?: string;
  DisplayName?: DisplayName;
  OptimizeForEndUserLocation?: boolean;
  CompanyCode?: string;
  FleetStatus?: FleetStatus;
  Tags?: TagMap;
}
/** Response of DescribeIdentityProviderConfiguration. */
export interface DescribeIdentityProviderConfigurationResponse extends EmptyResult {
  IdentityProviderType?: IdentityProviderType;
  ServiceProviderSamlMetadata?: string;
  IdentityProviderSamlMetadata?: string;
}
/** Response of DescribeWebsiteCertificateAuthority. */
export interface DescribeWebsiteCertificateAuthorityResponse extends EmptyResult {
  Certificate?: Certificate;
  CreatedTime?: DateTime;
  DisplayName?: DisplayName;
}
/** Response of DisassociateDomain. */
export type DisassociateDomainResponse = EmptyResult;
/** Response of DisassociateWebsiteAuthorizationProvider. */
export type DisassociateWebsiteAuthorizationProviderResponse = EmptyResult;
/** Response of DisassociateWebsiteCertificateAuthority. */
export type DisassociateWebsiteCertificateAuthorityResponse = EmptyResult;
/** Response of ListDevices. */
export interface ListDevicesResponse extends EmptyResult {
  Devices?: DeviceSummary[];
  NextToken?: NextToken;
}
/** Response of ListDomains. */
export interface ListDomainsResponse extends EmptyResult {
  Domains?: DomainSummary[];
  NextToken?: NextToken;
}
/** Response of ListFleets. */
export interface ListFleetsResponse extends EmptyResult {
  FleetSummaryList?: FleetSummary[];
  NextToken?: NextToken;
}
/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse extends EmptyResult {
  Tags?: TagMap;
}
/** Response of TagResource. */
export type TagResourceResponse = EmptyResult;
/** Response of ListWebsiteAuthorizationProviders. */
export interface ListWebsiteAuthorizationProvidersResponse extends EmptyResult {
  WebsiteAuthorizationProviders?: WebsiteAuthorizationProviderSummary[];
  NextToken?: NextToken;
}
/** Response of ListWebsiteCertificateAuthorities. */
export interface ListWebsiteCertificateAuthoritiesResponse extends EmptyResult {
  WebsiteCertificateAuthorities?: WebsiteCaSummary[];
  NextToken?: NextToken;
}
/** Response of RestoreDomainAccess. */
export type RestoreDomainAccessResponse = EmptyResult;
/** Response of RevokeDomainAccess. */
export type RevokeDomainAccessResponse = EmptyResult;
/** Response of SignOutUser. */
export type SignOutUserResponse = EmptyResult;
/** Response of UntagResource. */
export type UntagResourceResponse = EmptyResult;
/** Response of UpdateAuditStreamConfiguration. */
export type UpdateAuditStreamConfigurationResponse = EmptyResult;
/** Response of UpdateCompanyNetworkConfiguration. */
export type UpdateCompanyNetworkConfigurationResponse = EmptyResult;
/** Response of UpdateDevicePolicyConfiguration. */
export type UpdateDevicePolicyConfigurationResponse = EmptyResult;
/** Response of UpdateDomainMetadata. */
export type UpdateDomainMetadataResponse = EmptyResult;
/** Response of UpdateFleetMetadata. */
export type UpdateFleetMetadataResponse = EmptyResult;
/** Response of UpdateIdentityProviderConfiguration. */
export type UpdateIdentityProviderConfigurationResponse = EmptyResult;

/** Request body of AssociateDomain. */
export interface AssociateDomainRequest extends JsonObject {
  FleetArn: FleetArn;
  DomainName: DomainName;
  DisplayName?: DisplayName;
  AcmCertificateArn: AcmCertificateArn;
}
/** Request body of AssociateWebsiteAuthorizationProvider. */
export interface AssociateWebsiteAuthorizationProviderRequest extends JsonObject {
  FleetArn: FleetArn;
  AuthorizationProviderType: AuthorizationProviderType;
  DomainName?: DomainName;
}
/** Request body of AssociateWebsiteCertificateAuthority. */
export interface AssociateWebsiteCertificateAuthorityRequest extends JsonObject {
  FleetArn: FleetArn;
  Certificate: Certificate;
  DisplayName?: DisplayName;
}
/** Request body of CreateFleet. */
export interface CreateFleetRequest extends JsonObject {
  FleetName: string;
  DisplayName?: DisplayName;
  OptimizeForEndUserLocation?: boolean;
  Tags?: TagMap;
}
/** Request body of DeleteFleet. */
export interface DeleteFleetRequest extends JsonObject {
  FleetArn: FleetArn;
}
/** Request body of DescribeAuditStreamConfiguration. */
export interface DescribeAuditStreamConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
}
/** Request body of DescribeCompanyNetworkConfiguration. */
export interface DescribeCompanyNetworkConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
}
/** Request body of DescribeDevice. */
export interface DescribeDeviceRequest extends JsonObject {
  FleetArn: FleetArn;
  DeviceId: Id;
}
/** Request body of DescribeDevicePolicyConfiguration. */
export interface DescribeDevicePolicyConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
}
/** Request body of DescribeDomain. */
export interface DescribeDomainRequest extends JsonObject {
  FleetArn: FleetArn;
  DomainName: DomainName;
}
/** Request body of DescribeFleetMetadata. */
export interface DescribeFleetMetadataRequest extends JsonObject {
  FleetArn: FleetArn;
}
/** Request body of DescribeIdentityProviderConfiguration. */
export interface DescribeIdentityProviderConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
}
/** Request body of DescribeWebsiteCertificateAuthority. */
export interface DescribeWebsiteCertificateAuthorityRequest extends JsonObject {
  FleetArn: FleetArn;
  WebsiteCaId: Id;
}
/** Request body of DisassociateDomain. */
export interface DisassociateDomainRequest extends JsonObject {
  FleetArn: FleetArn;
  DomainName: DomainName;
}
/** Request body of DisassociateWebsiteAuthorizationProvider. */
export interface DisassociateWebsiteAuthorizationProviderRequest extends JsonObject {
  FleetArn: FleetArn;
  AuthorizationProviderId: Id;
}
/** Request body of DisassociateWebsiteCertificateAuthority. */
export interface DisassociateWebsiteCertificateAuthorityRequest extends JsonObject {
  FleetArn: FleetArn;
  WebsiteCaId: Id;
}
/** Request body of ListDevices. */
export interface ListDevicesRequest extends JsonObject {
  FleetArn: FleetArn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}
/** Request body of ListDomains. */
export interface ListDomainsRequest extends JsonObject {
  FleetArn: FleetArn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}
/** Request body of ListFleets. */
export interface ListFleetsRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}
/** Request body of ListWebsiteAuthorizationProviders. */
export interface ListWebsiteAuthorizationProvidersRequest extends JsonObject {
  FleetArn: FleetArn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}
/** Request body of ListWebsiteCertificateAuthorities. */
export interface ListWebsiteCertificateAuthoritiesRequest extends JsonObject {
  FleetArn: FleetArn;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}
/** Request body of RestoreDomainAccess. */
export interface RestoreDomainAccessRequest extends JsonObject {
  FleetArn: FleetArn;
  DomainName: DomainName;
}
/** Request body of RevokeDomainAccess. */
export interface RevokeDomainAccessRequest extends JsonObject {
  FleetArn: FleetArn;
  DomainName: DomainName;
}
/** Request body of SignOutUser. */
export interface SignOutUserRequest extends JsonObject {
  FleetArn: FleetArn;
  Username: string;
}
/** Request body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  Tags: TagMap;
}
/** Request body of UpdateAuditStreamConfiguration. */
export interface UpdateAuditStreamConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
  AuditStreamArn?: string;
}
/** Request body of UpdateCompanyNetworkConfiguration. */
export interface UpdateCompanyNetworkConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
  VpcId: VpcId;
  SubnetIds: SubnetId[];
  SecurityGroupIds: SecurityGroupId[];
}
/** Request body of UpdateDevicePolicyConfiguration. */
export interface UpdateDevicePolicyConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
  DeviceCaCertificate?: Certificate;
}
/** Request body of UpdateDomainMetadata. */
export interface UpdateDomainMetadataRequest extends JsonObject {
  FleetArn: FleetArn;
  DomainName: DomainName;
  DisplayName?: DisplayName;
}
/** Request body of UpdateFleetMetadata. */
export interface UpdateFleetMetadataRequest extends JsonObject {
  FleetArn: FleetArn;
  DisplayName?: DisplayName;
  OptimizeForEndUserLocation?: boolean;
}
/** Request body of UpdateIdentityProviderConfiguration. */
export interface UpdateIdentityProviderConfigurationRequest extends JsonObject {
  FleetArn: FleetArn;
  IdentityProviderType: IdentityProviderType;
  IdentityProviderSamlMetadata?: string;
}

/** One endpoint of the OpenAPI document with its executable operation. */
interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly deprecated: boolean;
}

const OPERATIONS: readonly OperationDefinition[] = [
  { method: "POST", path: "/associateDomain", operationId: "AssociateDomain", deprecated: true },
  {
    method: "POST",
    path: "/associateWebsiteAuthorizationProvider",
    operationId: "AssociateWebsiteAuthorizationProvider",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/associateWebsiteCertificateAuthority",
    operationId: "AssociateWebsiteCertificateAuthority",
    deprecated: true,
  },
  { method: "POST", path: "/createFleet", operationId: "CreateFleet", deprecated: true },
  { method: "POST", path: "/deleteFleet", operationId: "DeleteFleet", deprecated: true },
  {
    method: "POST",
    path: "/describeAuditStreamConfiguration",
    operationId: "DescribeAuditStreamConfiguration",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/describeCompanyNetworkConfiguration",
    operationId: "DescribeCompanyNetworkConfiguration",
    deprecated: true,
  },
  { method: "POST", path: "/describeDevice", operationId: "DescribeDevice", deprecated: true },
  {
    method: "POST",
    path: "/describeDevicePolicyConfiguration",
    operationId: "DescribeDevicePolicyConfiguration",
    deprecated: true,
  },
  { method: "POST", path: "/describeDomain", operationId: "DescribeDomain", deprecated: true },
  {
    method: "POST",
    path: "/describeFleetMetadata",
    operationId: "DescribeFleetMetadata",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/describeIdentityProviderConfiguration",
    operationId: "DescribeIdentityProviderConfiguration",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/describeWebsiteCertificateAuthority",
    operationId: "DescribeWebsiteCertificateAuthority",
    deprecated: true,
  },
  { method: "POST", path: "/disassociateDomain", operationId: "DisassociateDomain", deprecated: true },
  {
    method: "POST",
    path: "/disassociateWebsiteAuthorizationProvider",
    operationId: "DisassociateWebsiteAuthorizationProvider",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/disassociateWebsiteCertificateAuthority",
    operationId: "DisassociateWebsiteCertificateAuthority",
    deprecated: true,
  },
  { method: "POST", path: "/listDevices", operationId: "ListDevices", deprecated: true },
  { method: "POST", path: "/listDomains", operationId: "ListDomains", deprecated: true },
  { method: "POST", path: "/listFleets", operationId: "ListFleets", deprecated: true },
  {
    method: "GET",
    path: "/tags/{ResourceArn}",
    operationId: "ListTagsForResource",
    deprecated: true,
  },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource", deprecated: true },
  {
    method: "POST",
    path: "/listWebsiteAuthorizationProviders",
    operationId: "ListWebsiteAuthorizationProviders",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/listWebsiteCertificateAuthorities",
    operationId: "ListWebsiteCertificateAuthorities",
    deprecated: true,
  },
  { method: "POST", path: "/restoreDomainAccess", operationId: "RestoreDomainAccess", deprecated: true },
  { method: "POST", path: "/revokeDomainAccess", operationId: "RevokeDomainAccess", deprecated: true },
  { method: "POST", path: "/signOutUser", operationId: "SignOutUser", deprecated: true },
  {
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    operationId: "UntagResource",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/updateAuditStreamConfiguration",
    operationId: "UpdateAuditStreamConfiguration",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/updateCompanyNetworkConfiguration",
    operationId: "UpdateCompanyNetworkConfiguration",
    deprecated: true,
  },
  {
    method: "POST",
    path: "/updateDevicePolicyConfiguration",
    operationId: "UpdateDevicePolicyConfiguration",
    deprecated: true,
  },
  { method: "POST", path: "/updateDomainMetadata", operationId: "UpdateDomainMetadata", deprecated: true },
  { method: "POST", path: "/UpdateFleetMetadata", operationId: "UpdateFleetMetadata", deprecated: true },
  {
    method: "POST",
    path: "/updateIdentityProviderConfiguration",
    operationId: "UpdateIdentityProviderConfiguration",
    deprecated: true,
  },
];

/** Every operation identifier of the OpenAPI document, in specification order. */
export const OPERATION_IDS: string[] = OPERATIONS.map((op) => op.operationId);

/** Identifier of one operation. */
export type OperationId = string;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Operations that the upstream specification marks as deprecated. */
export const DEPRECATED_OPERATION_IDS: string[] = OPERATIONS.filter((op) => op.deprecated).map(
  (op) => op.operationId
);

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return redactMessage(text);
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record["code"] ?? record["__type"] ?? record["Code"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      const code = at < 0 ? raw : raw.slice(at + 1);
      return redactMessage(code);
    }
  }
  return undefined;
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

/** Per-call knobs shared by every generated endpoint method. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | readonly string[] | undefined>;
}

/** Pagination parameters echoed into the query string of list operations. */
function pageQuery(body: { NextToken?: NextToken; MaxResults?: MaxResults }): Record<
  string,
  string | number | undefined
> {
  return { NextToken: body.NextToken, MaxResults: body.MaxResults };
}

/**
 * Client for Amazon WorkLink.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class WorklinkClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: CredentialSource | undefined;

  constructor(config: WorklinkClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://worklink.${region}.amazonaws.com`).replace(/\/+$/, "");
    const defaults: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    for (const [name, value] of Object.entries(defaults)) {
      assertSafeHeader(name, value);
    }
    this.defaultHeaders = defaults;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.credentials = config.credentials;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation with `{placeholders}` substituted and query applied. */
  operationPath(
    operationId: string,
    pathParams: Record<string, string> = {},
    query: Record<string, string | number | boolean | readonly string[] | undefined> = {}
  ): string {
    const op = OPERATIONS.find((candidate) => candidate.operationId === operationId);
    if (op === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return appendQuery(fillPath(op.path, pathParams), query);
  }

  private async requestHeaders(options?: CallOptions): Promise<Headers> {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
      headers.set(name, value);
    }
    for (const [name, value] of Object.entries(options?.headers ?? {})) {
      assertSafeHeader(name, value);
      headers.set(name, value);
    }
    if (this.credentials !== undefined) {
      const token = await this.credentials.get();
      assertSafeHeader("Authorization", token);
      headers.set("Authorization", token);
    }
    return headers;
  }

  private async invoke<T>(
    operationId: string,
    body: JsonObject | undefined,
    options?: CallOptions
  ): Promise<T> {
    if (body !== undefined) {
      assertBounded(body);
    }
    const path = this.operationPath(operationId, options?.pathParams, options?.query);
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const external = options?.signal ?? this.signal;
    const method = OPERATIONS.find((op) => op.operationId === operationId)?.method ?? "POST";

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = await this.requestHeaders(options);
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
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new WorklinkApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (
          error instanceof WorklinkApiError ||
          error instanceof UnsafeInputError ||
          external?.aborted === true
        ) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const reason = error instanceof Error ? redactMessage(error.message) : "unknown error";
        throw new Error(`Request failed for ${operationId}: ${reason}`);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new WorklinkApiError(`Request failed for ${operationId}`, 0, null);
  }

  /** Specifies a domain to be associated to Amazon WorkLink. */
  associateDomain(
    body: AssociateDomainRequest,
    options?: RequestOptions
  ): Promise<AssociateDomainResponse> {
    return this.invoke<AssociateDomainResponse>("AssociateDomain", body, options);
  }

  /** Associates a website authorization provider with a specified fleet. */
  associateWebsiteAuthorizationProvider(
    body: AssociateWebsiteAuthorizationProviderRequest,
    options?: RequestOptions
  ): Promise<AssociateWebsiteAuthorizationProviderResponse> {
    return this.invoke<AssociateWebsiteAuthorizationProviderResponse>(
      "AssociateWebsiteAuthorizationProvider",
      body,
      options
    );
  }

  /** Imports the root certificate of a certificate authority used by associated websites. */
  associateWebsiteCertificateAuthority(
    body: AssociateWebsiteCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<AssociateWebsiteCertificateAuthorityResponse> {
    return this.invoke<AssociateWebsiteCertificateAuthorityResponse>(
      "AssociateWebsiteCertificateAuthority",
      body,
      options
    );
  }

  /** Creates a fleet of resources that delivers associated websites to users. */
  createFleet(body: CreateFleetRequest, options?: RequestOptions): Promise<CreateFleetResponse> {
    return this.invoke<CreateFleetResponse>("CreateFleet", body, options);
  }

  /** Deletes a fleet, preventing users from accessing previously associated websites. */
  deleteFleet(body: DeleteFleetRequest, options?: RequestOptions): Promise<DeleteFleetResponse> {
    return this.invoke<DeleteFleetResponse>("DeleteFleet", body, options);
  }

  /** Describes the configuration for delivering audit streams to the customer account. */
  describeAuditStreamConfiguration(
    body: DescribeAuditStreamConfigurationRequest,
    options?: RequestOptions
  ): Promise<DescribeAuditStreamConfigurationResponse> {
    return this.invoke<DescribeAuditStreamConfigurationResponse>(
      "DescribeAuditStreamConfiguration",
      body,
      options
    );
  }

  /** Describes the networking configuration used to access internal websites. */
  describeCompanyNetworkConfiguration(
    body: DescribeCompanyNetworkConfigurationRequest,
    options?: RequestOptions
  ): Promise<DescribeCompanyNetworkConfigurationResponse> {
    return this.invoke<DescribeCompanyNetworkConfigurationResponse>(
      "DescribeCompanyNetworkConfiguration",
      body,
      options
    );
  }

  /** Provides information about a user's device. */
  describeDevice(
    body: DescribeDeviceRequest,
    options?: RequestOptions
  ): Promise<DescribeDeviceResponse> {
    return this.invoke<DescribeDeviceResponse>("DescribeDevice", body, options);
  }

  /** Describes the device policy configuration for the specified fleet. */
  describeDevicePolicyConfiguration(
    body: DescribeDevicePolicyConfigurationRequest,
    options?: RequestOptions
  ): Promise<DescribeDevicePolicyConfigurationResponse> {
    return this.invoke<DescribeDevicePolicyConfigurationResponse>(
      "DescribeDevicePolicyConfiguration",
      body,
      options
    );
  }

  /** Provides information about the domain. */
  describeDomain(
    body: DescribeDomainRequest,
    options?: RequestOptions
  ): Promise<DescribeDomainResponse> {
    return this.invoke<DescribeDomainResponse>("DescribeDomain", body, options);
  }

  /** Provides basic information for the specified fleet. */
  describeFleetMetadata(
    body: DescribeFleetMetadataRequest,
    options?: RequestOptions
  ): Promise<DescribeFleetMetadataResponse> {
    return this.invoke<DescribeFleetMetadataResponse>("DescribeFleetMetadata", body, options);
  }

  /** Describes the identity provider configuration of the specified fleet. */
  describeIdentityProviderConfiguration(
    body: DescribeIdentityProviderConfigurationRequest,
    options?: RequestOptions
  ): Promise<DescribeIdentityProviderConfigurationResponse> {
    return this.invoke<DescribeIdentityProviderConfigurationResponse>(
      "DescribeIdentityProviderConfiguration",
      body,
      options
    );
  }

  /** Provides information about the certificate authority. */
  describeWebsiteCertificateAuthority(
    body: DescribeWebsiteCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<DescribeWebsiteCertificateAuthorityResponse> {
    return this.invoke<DescribeWebsiteCertificateAuthorityResponse>(
      "DescribeWebsiteCertificateAuthority",
      body,
      options
    );
  }

  /** Disassociates a domain from Amazon WorkLink. */
  disassociateDomain(
    body: DisassociateDomainRequest,
    options?: RequestOptions
  ): Promise<DisassociateDomainResponse> {
    return this.invoke<DisassociateDomainResponse>("DisassociateDomain", body, options);
  }

  /** Disassociates a website authorization provider from a specified fleet. */
  disassociateWebsiteAuthorizationProvider(
    body: DisassociateWebsiteAuthorizationProviderRequest,
    options?: RequestOptions
  ): Promise<DisassociateWebsiteAuthorizationProviderResponse> {
    return this.invoke<DisassociateWebsiteAuthorizationProviderResponse>(
      "DisassociateWebsiteAuthorizationProvider",
      body,
      options
    );
  }

  /** Removes a certificate authority. */
  disassociateWebsiteCertificateAuthority(
    body: DisassociateWebsiteCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<DisassociateWebsiteCertificateAuthorityResponse> {
    return this.invoke<DisassociateWebsiteCertificateAuthorityResponse>(
      "DisassociateWebsiteCertificateAuthority",
      body,
      options
    );
  }

  /** Retrieves a list of devices registered with the specified fleet. */
  listDevices(body: ListDevicesRequest, options?: RequestOptions): Promise<ListDevicesResponse> {
    return this.invoke<ListDevicesResponse>("ListDevices", body, {
      ...options,
      query: pageQuery(body),
    });
  }

  /** Retrieves a list of domains associated to a specified fleet. */
  listDomains(body: ListDomainsRequest, options?: RequestOptions): Promise<ListDomainsResponse> {
    return this.invoke<ListDomainsResponse>("ListDomains", body, {
      ...options,
      query: pageQuery(body),
    });
  }

  /** Retrieves a list of fleets for the current account and Region. */
  listFleets(
    body: ListFleetsRequest = {},
    options?: RequestOptions
  ): Promise<ListFleetsResponse> {
    return this.invoke<ListFleetsResponse>("ListFleets", body, {
      ...options,
      query: pageQuery(body),
    });
  }

  /** Retrieves a list of tags for the specified resource. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke<ListTagsForResourceResponse>("ListTagsForResource", undefined, {
      ...options,
      pathParams: { ResourceArn: resourceArn },
    });
  }

  /** Adds or overwrites one or more tags for the specified resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.invoke<TagResourceResponse>("TagResource", body, {
      ...options,
      pathParams: { ResourceArn: resourceArn },
    });
  }

  /** Retrieves a list of website authorization providers for a specified fleet. */
  listWebsiteAuthorizationProviders(
    body: ListWebsiteAuthorizationProvidersRequest,
    options?: RequestOptions
  ): Promise<ListWebsiteAuthorizationProvidersResponse> {
    return this.invoke<ListWebsiteAuthorizationProvidersResponse>(
      "ListWebsiteAuthorizationProviders",
      body,
      { ...options, query: pageQuery(body) }
    );
  }

  /** Retrieves a list of certificate authorities added for the current account and Region. */
  listWebsiteCertificateAuthorities(
    body: ListWebsiteCertificateAuthoritiesRequest,
    options?: RequestOptions
  ): Promise<ListWebsiteCertificateAuthoritiesResponse> {
    return this.invoke<ListWebsiteCertificateAuthoritiesResponse>(
      "ListWebsiteCertificateAuthorities",
      body,
      { ...options, query: pageQuery(body) }
    );
  }

  /** Moves a domain to ACTIVE status if it was in the INACTIVE status. */
  restoreDomainAccess(
    body: RestoreDomainAccessRequest,
    options?: RequestOptions
  ): Promise<RestoreDomainAccessResponse> {
    return this.invoke<RestoreDomainAccessResponse>("RestoreDomainAccess", body, options);
  }

  /** Moves a domain to INACTIVE status if it was in the ACTIVE status. */
  revokeDomainAccess(
    body: RevokeDomainAccessRequest,
    options?: RequestOptions
  ): Promise<RevokeDomainAccessResponse> {
    return this.invoke<RevokeDomainAccessResponse>("RevokeDomainAccess", body, options);
  }

  /** Signs the user out from all of their devices. */
  signOutUser(body: SignOutUserRequest, options?: RequestOptions): Promise<SignOutUserResponse> {
    return this.invoke<SignOutUserResponse>("SignOutUser", body, options);
  }

  /** Removes one or more tags from the specified resource. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.invoke<UntagResourceResponse>("UntagResource", undefined, {
      ...options,
      pathParams: { ResourceArn: resourceArn },
      query: { tagKeys },
    });
  }

  /** Updates the audit stream configuration for the fleet. */
  updateAuditStreamConfiguration(
    body: UpdateAuditStreamConfigurationRequest,
    options?: RequestOptions
  ): Promise<UpdateAuditStreamConfigurationResponse> {
    return this.invoke<UpdateAuditStreamConfigurationResponse>(
      "UpdateAuditStreamConfiguration",
      body,
      options
    );
  }

  /** Updates the company network configuration for the fleet. */
  updateCompanyNetworkConfiguration(
    body: UpdateCompanyNetworkConfigurationRequest,
    options?: RequestOptions
  ): Promise<UpdateCompanyNetworkConfigurationResponse> {
    return this.invoke<UpdateCompanyNetworkConfigurationResponse>(
      "UpdateCompanyNetworkConfiguration",
      body,
      options
    );
  }

  /** Updates the device policy configuration for the fleet. */
  updateDevicePolicyConfiguration(
    body: UpdateDevicePolicyConfigurationRequest,
    options?: RequestOptions
  ): Promise<UpdateDevicePolicyConfigurationResponse> {
    return this.invoke<UpdateDevicePolicyConfigurationResponse>(
      "UpdateDevicePolicyConfiguration",
      body,
      options
    );
  }

  /** Updates domain metadata, such as DisplayName. */
  updateDomainMetadata(
    body: UpdateDomainMetadataRequest,
    options?: RequestOptions
  ): Promise<UpdateDomainMetadataResponse> {
    return this.invoke<UpdateDomainMetadataResponse>("UpdateDomainMetadata", body, options);
  }

  /** Updates fleet metadata, such as DisplayName. */
  updateFleetMetadata(
    body: UpdateFleetMetadataRequest,
    options?: RequestOptions
  ): Promise<UpdateFleetMetadataResponse> {
    return this.invoke<UpdateFleetMetadataResponse>("UpdateFleetMetadata", body, options);
  }

  /** Updates the identity provider configuration for the fleet. */
  updateIdentityProviderConfiguration(
    body: UpdateIdentityProviderConfigurationRequest,
    options?: RequestOptions
  ): Promise<UpdateIdentityProviderConfigurationResponse> {
    return this.invoke<UpdateIdentityProviderConfigurationResponse>(
      "UpdateIdentityProviderConfiguration",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: WorklinkClientConfig = {}): WorklinkClient {
  return new WorklinkClient(config);
}
