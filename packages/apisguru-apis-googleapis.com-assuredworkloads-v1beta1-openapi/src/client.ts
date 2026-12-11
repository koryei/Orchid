/**
 * Zero-dependency TypeScript SDK for the Google Assured Workloads API (v1beta1).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are Google-style REST calls: the operation is
 * selected by HTTP method plus path, path parameters are expanded from the
 * `{name}` / `{parent}` / `{target}` templates and every remaining parameter is
 * carried in the query string.
 */
import {
  assertSafeHeader,
  assertSafeHeaders,
  assertSafePathValue,
  isForbiddenKey,
  redactSecrets,
  sanitizeJson,
} from "./security";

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

/** Values substituted into a path template. */
export type PathParams = Record<string, string>;

/** Query parameters accepted by Google APIs in addition to operation params. */
export interface CommonQuery {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Operation parameters plus the shared Google query parameters. */
export type QueryParams = CommonQuery &
  Record<string, string | number | boolean | string[] | undefined>;

/** Configuration for {@link AssuredWorkloadsClient}. */
export interface AssuredWorkloadsClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  /** Base delay of the linear retry backoff, in milliseconds. */
  retryBaseDelayMs?: number;
  /** Upper bound of any single retry delay, in milliseconds. */
  maxRetryDelayMs?: number;
  signal?: AbortSignal;
  accessToken?: string;
  apiKey?: string;
}

/** Error thrown for every non-2xx response. */
export class AssuredWorkloadsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: number | undefined;
  readonly statusText: string | undefined;

  constructor(
    message: string,
    status: number,
    body: unknown,
    code?: number,
    statusText?: string
  ) {
    super(message);
    this.name = "AssuredWorkloadsApiError";
    this.status = status;
    this.body = body;
    this.code = code;
    this.statusText = statusText;
  }
}

/**
 * Error thrown when a response cannot be decoded (malformed JSON), when every
 * attempt timed out, or when the retry budget is exhausted by timeouts.
 */
export class AssuredWorkloadsTransportError extends Error {
  readonly path: string;

  constructor(message: string, path: string) {
    super(message);
    this.name = "AssuredWorkloadsTransportError";
    this.path = path;
  }
}

/** Default origin of the Assured Workloads API. */
export const DEFAULT_BASE_URL = "https://assuredworkloads.googleapis.com";
/** API revision prefix shared by every path. */
export const API_VERSION = "v1beta1";

/** Statuses that a well-behaved client retries with backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 429, 500, 502, 503, 504]);

/** A string field whose value is a Google API resource name. */
export type ResourceName = string;
/** Google encoded datetime, e.g. 2024-01-02T03:04:05Z. */
export type GoogleDateTime = string;
/** Google encoded duration, e.g. 86400s. */
export type GoogleDuration = string;
/** 64-bit integer encoded as a decimal string. */
export type Int64Value = string;

/** Compliance regime of a workload. */
export type ComplianceRegime =
  | "COMPLIANCE_REGIME_UNSPECIFIED"
  | "IL4"
  | "CJIS"
  | "FEDRAMP_HIGH"
  | "FEDRAMP_MODERATE"
  | "US_REGIONAL_ACCESS"
  | "HIPAA"
  | "HITRUST"
  | "EU_REGIONS_AND_SUPPORT"
  | "CA_REGIONS_AND_SUPPORT"
  | "ITAR"
  | "AU_REGIONS_AND_US_SUPPORT"
  | "ASSURED_WORKLOADS_FOR_PARTNERS"
  | "ISR_REGIONS"
  | "ISR_REGIONS_AND_SUPPORT"
  | "CA_PROTECTED_B"
  | "IL5"
  | "IL2"
  | "JP_REGIONS_AND_SUPPORT";

/** Type of a resource managed by a workload. */
export type ResourceType =
  | "RESOURCE_TYPE_UNSPECIFIED"
  | "CONSUMER_PROJECT"
  | "CONSUMER_FOLDER"
  | "ENCRYPTION_KEYS_PROJECT"
  | "KEYRING";

/** State of a violation. */
export type ViolationState = "STATE_UNSPECIFIED" | "RESOLVED" | "UNRESOLVED" | "EXCEPTION";

/** Type of a violation. */
export type ViolationType = "VIOLATION_TYPE_UNSPECIFIED" | "ORG_POLICY" | "RESOURCE";

/** Partner regime associated with a workload. */
export type Partner =
  | "PARTNER_UNSPECIFIED"
  | "LOCAL_CONTROLS_BY_S3NS"
  | "SOVEREIGN_CONTROLS_BY_T_SYSTEMS"
  | "SOVEREIGN_CONTROLS_BY_SIA_MINSAIT"
  | "SOVEREIGN_CONTROLS_BY_PSN";

/** Restriction type for the allowed-resources operation. */
export type RestrictionType =
  | "RESTRICTION_TYPE_UNSPECIFIED"
  | "ALLOW_ALL_GCP_RESOURCES"
  | "ALLOW_COMPLIANT_RESOURCES"
  | "APPEND_COMPLIANT_RESOURCES";

/** A generic empty message returned by delete-style operations. */
export interface GoogleProtobufEmpty extends JsonObject {}

/** A logical error model returned inside long-running operations. */
export interface GoogleRpcStatus {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** This resource represents a long-running operation. */
export interface GoogleLongrunningOperation extends JsonObject {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: GoogleRpcStatus;
  response?: JsonObject;
}

/** The response message for Operations.ListOperations. */
export interface GoogleLongrunningListOperationsResponse extends JsonObject {
  operations?: GoogleLongrunningOperation[];
  nextPageToken?: string;
}

/** Custom settings for a resource to be created. */
export interface WorkloadResourceSettings {
  resourceType?: ResourceType;
  displayName?: string;
  resourceId?: string;
}

/** A resource that is a child of a workload. */
export interface WorkloadResourceInfo {
  resourceType?: ResourceType;
  resourceId?: Int64Value;
}

/** Settings specific to the Key Management Service. */
export interface WorkloadKMSSettings {
  nextRotationTime?: GoogleDateTime;
  rotationPeriod?: GoogleDuration;
}

/** Settings specific to resources needed for CJIS. */
export interface WorkloadCJISSettings {
  kmsSettings?: WorkloadKMSSettings;
}

/** Settings specific to resources needed for FedRAMP High. */
export interface WorkloadFedrampHighSettings {
  kmsSettings?: WorkloadKMSSettings;
}

/** Settings specific to resources needed for FedRAMP Moderate. */
export interface WorkloadFedrampModerateSettings {
  kmsSettings?: WorkloadKMSSettings;
}

/** Settings specific to resources needed for IL4. */
export interface WorkloadIL4Settings {
  kmsSettings?: WorkloadKMSSettings;
}

/** Permissions granted to the AW Partner SA account. */
export interface WorkloadPartnerPermissions {
  serviceAccessApprover?: boolean;
  dataLogsViewer?: boolean;
  assuredWorkloadsMonitoring?: boolean;
}

/** SAA enrollment response of a workload. */
export interface WorkloadSaaEnrollmentResponse {
  setupStatus?: "SETUP_STATE_UNSPECIFIED" | "STATUS_PENDING" | "STATUS_COMPLETE";
  setupErrors?: Array<
    | "SETUP_ERROR_UNSPECIFIED"
    | "ERROR_INVALID_BASE_SETUP"
    | "ERROR_MISSING_EXTERNAL_SIGNING_KEY"
    | "ERROR_NOT_ALL_SERVICES_ENROLLED"
    | "ERROR_SETUP_CHECK_FAILED"
  >;
}

/** Count of active violations in the workload. */
export interface WorkloadComplianceStatus {
  activeViolationCount?: number;
  acknowledgedViolationCount?: number;
  activeResourceViolationCount?: number;
  acknowledgedResourceViolationCount?: number;
}

/** External key management provisioning response. */
export interface WorkloadEkmProvisioningResponse {
  ekmProvisioningState?:
    | "EKM_PROVISIONING_STATE_UNSPECIFIED"
    | "EKM_PROVISIONING_STATE_PENDING"
    | "EKM_PROVISIONING_STATE_FAILED"
    | "EKM_PROVISIONING_STATE_COMPLETED";
  ekmProvisioningErrorDomain?:
    | "EKM_PROVISIONING_ERROR_DOMAIN_UNSPECIFIED"
    | "UNSPECIFIED_ERROR"
    | "GOOGLE_SERVER_ERROR"
    | "EXTERNAL_USER_ERROR"
    | "EXTERNAL_PARTNER_ERROR"
    | "TIMEOUT_ERROR";
  ekmProvisioningErrorMapping?:
    | "EKM_PROVISIONING_ERROR_MAPPING_UNSPECIFIED"
    | "INVALID_SERVICE_ACCOUNT"
    | "MISSING_METRICS_SCOPE_ADMIN_PERMISSION"
    | "MISSING_EKM_CONNECTION_ADMIN_PERMISSION";
}

/** A Workload object for managing highly regulated workloads. */
export interface Workload extends JsonObject {
  name?: ResourceName;
  displayName?: string;
  complianceRegime?: ComplianceRegime;
  createTime?: GoogleDateTime;
  billingAccount?: string;
  etag?: string;
  labels?: Record<string, string>;
  provisionedResourcesParent?: string;
  resourceSettings?: WorkloadResourceSettings[];
  resources?: WorkloadResourceInfo[];
  kajEnrollmentState?:
    | "KAJ_ENROLLMENT_STATE_UNSPECIFIED"
    | "KAJ_ENROLLMENT_STATE_PENDING"
    | "KAJ_ENROLLMENT_STATE_COMPLETE";
  saaEnrollmentResponse?: WorkloadSaaEnrollmentResponse;
  complianceStatus?: WorkloadComplianceStatus;
  partner?: Partner;
  partnerPermissions?: WorkloadPartnerPermissions;
  cjisSettings?: WorkloadCJISSettings;
  fedrampHighSettings?: WorkloadFedrampHighSettings;
  fedrampModerateSettings?: WorkloadFedrampModerateSettings;
  il4Settings?: WorkloadIL4Settings;
  kmsSettings?: WorkloadKMSSettings;
  ekmProvisioningResponse?: WorkloadEkmProvisioningResponse;
  resourceMonitoringEnabled?: boolean;
  violationNotificationsEnabled?: boolean;
  enableSovereignControls?: boolean;
  compliantButDisallowedServices?: string[];
}

/** Operation metadata describing a CreateWorkload request. */
export interface CreateWorkloadOperationMetadata {
  createTime?: GoogleDateTime;
  displayName?: string;
  parent?: string;
  complianceRegime?: ComplianceRegime;
  resourceSettings?: WorkloadResourceSettings[];
}

/** Request for acknowledging a violation. */
export interface AcknowledgeViolationRequest extends JsonObject {
  comment?: string;
  nonCompliantOrgPolicy?: string;
  acknowledgeType?:
    | "ACKNOWLEDGE_TYPE_UNSPECIFIED"
    | "SINGLE_VIOLATION"
    | "EXISTING_CHILD_RESOURCE_VIOLATIONS";
}

/** Response for violation acknowledgement. */
export interface AcknowledgeViolationResponse extends JsonObject {}

/** Response for the EnableResourceMonitoring endpoint. */
export interface EnableResourceMonitoringResponse extends JsonObject {}

/** Request for restricting the list of available resources. */
export interface RestrictAllowedResourcesRequest extends JsonObject {
  restrictionType?: RestrictionType;
}

/** Response for restricting the list of allowed resources. */
export interface RestrictAllowedResourcesResponse extends JsonObject {}

/** Exception detail attached to a violation. */
export interface ViolationExceptionContext {
  acknowledgementTime?: GoogleDateTime;
  comment?: string;
  userName?: string;
}

/** Instructions to remediate a violation via the cloud console. */
export interface ViolationRemediationInstructionsConsole {
  steps?: string[];
  additionalLinks?: string[];
  consoleUris?: string[];
}

/** Instructions to remediate a violation via gcloud. */
export interface ViolationRemediationInstructionsGcloud {
  steps?: string[];
  additionalLinks?: string[];
  gcloudCommands?: string[];
}

/** Instructions to remediate a violation. */
export interface ViolationRemediationInstructions {
  gcloudInstructions?: ViolationRemediationInstructionsGcloud;
  consoleInstructions?: ViolationRemediationInstructionsConsole;
}

/** Remediation guidance for a violation. */
export interface ViolationRemediation {
  remediationType?:
    | "REMEDIATION_TYPE_UNSPECIFIED"
    | "REMEDIATION_BOOLEAN_ORG_POLICY_VIOLATION"
    | "REMEDIATION_LIST_ALLOWED_VALUES_ORG_POLICY_VIOLATION"
    | "REMEDIATION_LIST_DENIED_VALUES_ORG_POLICY_VIOLATION"
    | "REMEDIATION_RESTRICT_CMEK_CRYPTO_KEY_PROJECTS_ORG_POLICY_VIOLATION"
    | "REMEDIATION_RESOURCE_VIOLATION";
  compliantValues?: string[];
  instructions?: ViolationRemediationInstructions;
}

/** Workload monitoring violation. */
export interface Violation extends JsonObject {
  name?: ResourceName;
  description?: string;
  category?: string;
  state?: ViolationState;
  beginTime?: GoogleDateTime;
  updateTime?: GoogleDateTime;
  resolveTime?: GoogleDateTime;
  nonCompliantOrgPolicy?: string;
  remediation?: ViolationRemediation;
  acknowledged?: boolean;
  acknowledgementTime?: GoogleDateTime;
  exceptionContexts?: ViolationExceptionContext[];
  auditLogLink?: string;
  exceptionAuditLogLink?: string;
  violationType?: ViolationType;
  orgPolicyConstraint?: string;
  associatedOrgPolicyViolationId?: string;
  resourceName?: string;
  resourceType?: string;
  parentProjectNumber?: string;
}

/** Response of ListViolations. */
export interface ListViolationsResponse extends JsonObject {
  violations?: Violation[];
  nextPageToken?: string;
}

/** Response of ListWorkloads. */
export interface ListWorkloadsResponse extends JsonObject {
  workloads?: Workload[];
  nextPageToken?: string;
}

/** Represents the impact of moving an asset to the target. */
export interface MoveImpact {
  detail?: string;
}

/** Successful move analysis results for a group. */
export interface MoveAnalysisResult {
  blockers?: MoveImpact[];
  warnings?: MoveImpact[];
}

/** A logical group of checks performed for an asset. */
export interface MoveAnalysisGroup {
  displayName?: string;
  analysisResult?: MoveAnalysisResult;
  error?: GoogleRpcStatus;
}

/** Move analysis results for one asset. */
export interface AssetMoveAnalysis {
  asset?: string;
  assetType?: string;
  analysisGroups?: MoveAnalysisGroup[];
}

/** Response containing the analysis results for a hypothetical move. */
export interface AnalyzeWorkloadMoveResponse extends JsonObject {
  assetMoveAnalyses?: AssetMoveAnalysis[];
  nextPageToken?: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.deleteWorkload}. */
export interface DeleteWorkloadParams {
  /** Path parameter `name`. */
  name: string;
  /** Query parameter `etag`. */
  etag?: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.getViolation}. */
export interface GetViolationParams {
  /** Path parameter `name`. */
  name: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.patchWorkload}. */
export interface PatchWorkloadParams {
  /** Path parameter `name`. */
  name: string;
  /** Query parameter `updateMask`. */
  updateMask?: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.listOperations}. */
export interface ListOperationsParams {
  /** Path parameter `name`. */
  name: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.acknowledgeViolation}. */
export interface AcknowledgeViolationParams {
  /** Path parameter `name`. */
  name: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.enableResourceMonitoring}. */
export interface EnableResourceMonitoringParams {
  /** Path parameter `name`. */
  name: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.restrictAllowedResources}. */
export interface RestrictAllowedResourcesParams {
  /** Path parameter `name`. */
  name: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.listViolations}. */
export interface ListViolationsParams {
  /** Path parameter `parent`. */
  parent: string;
  filter?: string;
  "interval.endTime"?: string;
  "interval.startTime"?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.listWorkloads}. */
export interface ListWorkloadsParams {
  /** Path parameter `parent`. */
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.createWorkload}. */
export interface CreateWorkloadParams {
  /** Path parameter `parent`. */
  parent: string;
  /** Query parameter `externalId`. */
  externalId?: string;
}

/** Parameters accepted by {@link AssuredWorkloadsClient.analyzeWorkloadMove}. */
export interface AnalyzeWorkloadMoveParams {
  /** Path parameter `target`. */
  target: string;
  assetTypes?: string[];
  pageSize?: number;
  pageToken?: string;
  project?: string;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "assuredworkloads.organizations.locations.workloads.delete",
  "assuredworkloads.organizations.locations.workloads.violations.get",
  "assuredworkloads.organizations.locations.workloads.patch",
  "assuredworkloads.organizations.locations.operations.list",
  "assuredworkloads.organizations.locations.workloads.violations.acknowledge",
  "assuredworkloads.organizations.locations.workloads.enableResourceMonitoring",
  "assuredworkloads.organizations.locations.workloads.restrictAllowedResources",
  "assuredworkloads.organizations.locations.workloads.violations.list",
  "assuredworkloads.organizations.locations.workloads.list",
  "assuredworkloads.organizations.locations.workloads.create",
  "assuredworkloads.organizations.locations.workloads.analyzeWorkloadMove",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

interface EndpointDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: OperationId;
}

const ENDPOINT_DEFINITIONS: readonly EndpointDefinition[] = [
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "assuredworkloads.organizations.locations.workloads.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "assuredworkloads.organizations.locations.workloads.violations.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "assuredworkloads.organizations.locations.workloads.patch",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}/operations",
    operationId: "assuredworkloads.organizations.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:acknowledge",
    operationId: "assuredworkloads.organizations.locations.workloads.violations.acknowledge",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:enableResourceMonitoring",
    operationId: "assuredworkloads.organizations.locations.workloads.enableResourceMonitoring",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:restrictAllowedResources",
    operationId: "assuredworkloads.organizations.locations.workloads.restrictAllowedResources",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/violations",
    operationId: "assuredworkloads.organizations.locations.workloads.violations.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/workloads",
    operationId: "assuredworkloads.organizations.locations.workloads.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/workloads",
    operationId: "assuredworkloads.organizations.locations.workloads.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{target}:analyzeWorkloadMove",
    operationId: "assuredworkloads.organizations.locations.workloads.analyzeWorkloadMove",
  },
];

/** Every (method, path) pair exposed by this SDK, with 100% OpenAPI parity. */
export const SDK_ENDPOINTS: EndpointSpec[] = ENDPOINT_DEFINITIONS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

/** Placeholder names appearing in the documented path templates. */
const PATH_PLACEHOLDER = /\{([^}]+)\}/g;

/**
 * Expands a documented path template with concrete values.
 *
 * Values are percent-encoded so a hostile `name` cannot inject path segments,
 * query separators or a `:verb` suffix, and traversal-shaped values are
 * refused before encoding.
 */
export function expandPath(template: string, params: PathParams): string {
  const expanded = template.replace(PATH_PLACEHOLDER, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    assertSafePathValue(key, value);
    return encodeURIComponent(value);
  });
  if (expanded.includes("{")) {
    throw new Error(`Unresolved path parameter in ${template}`);
  }
  return expanded;
}

/**
 * Serializes query parameters the way Google APIs expect: arrays are repeated
 * (`k=a&k=b`), booleans and numbers become their string form, and `undefined`
 * or empty values are dropped. Prototype-polluting keys are dropped.
 */
export function buildQuery(params: QueryParams | undefined): string {
  if (params === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (isForbiddenKey(key)) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  return qs.length === 0 ? "" : `?${qs}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Whether a response carries no payload (204/205 or an empty body). */
export function isEmptyBody(status: number, text: string): boolean {
  return status === 204 || status === 205 || text.trim().length === 0;
}

/** Parses a JSON body leniently, returning the raw text when it is not JSON. */
export function parseLenient(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return sanitizeJson(JSON.parse(text) as unknown);
  } catch {
    return text;
  }
}

/** Extracts the numeric `error.code` of a Google error payload. */
export function errorCode(body: unknown): number | undefined {
  if (body !== null && typeof body === "object" && "error" in body) {
    const err = (body as { error?: unknown }).error;
    if (err !== null && typeof err === "object" && "code" in err) {
      const code = (err as { code?: unknown }).code;
      if (typeof code === "number") {
        return code;
      }
    }
  }
  return undefined;
}

/** Reads a `google.rpc.RetryInfo` delay (in seconds) out of an error payload. */
function retryInfoSeconds(body: unknown): number | null {
  if (body === null || typeof body !== "object" || !("error" in body)) {
    return null;
  }
  const err = (body as { error?: unknown }).error;
  if (err === null || typeof err !== "object" || !("details" in err)) {
    return null;
  }
  const details = (err as { details?: unknown }).details;
  if (!Array.isArray(details)) {
    return null;
  }
  for (const detail of details) {
    if (detail === null || typeof detail !== "object") {
      continue;
    }
    const delay = (detail as { retryDelay?: unknown }).retryDelay;
    if (typeof delay === "string") {
      const seconds = Number(delay.replace(/s$/, ""));
      if (Number.isFinite(seconds) && seconds >= 0) {
        return seconds;
      }
    }
  }
  return null;
}

/**
 * Seconds the server asked us to wait, from the `Retry-After` header (either
 * delta-seconds or an HTTP date) or a `RetryInfo` detail in the error body.
 */
export function retryAfterSeconds(headers: Headers, body?: unknown): number | null {
  const raw = headers.get("Retry-After");
  if (raw !== null && raw.trim().length > 0) {
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return seconds;
    }
    const date = Date.parse(raw);
    if (!Number.isNaN(date)) {
      return Math.max(0, Math.ceil((date - Date.now()) / 1000));
    }
  }
  return retryInfoSeconds(body);
}

/**
 * Delay before retry number `attempt` (0-based): the server hint when present,
 * capped at `maxDelayMs`, otherwise linear backoff over `baseDelayMs`.
 */
export function backoffDelay(
  attempt: number,
  baseDelayMs: number,
  retryAfter: number | null,
  maxDelayMs = 2000
): number {
  if (retryAfter !== null && Number.isFinite(retryAfter) && retryAfter >= 0) {
    return Math.min(retryAfter * 1000, maxDelayMs);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Client for the Google Assured Workloads API (v1beta1).
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AssuredWorkloadsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;

  constructor(config: AssuredWorkloadsClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? 50;
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? 2000;
    this.signal = config.signal;
    this.accessToken = config.accessToken;
    this.apiKey = config.apiKey;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, `${path}${buildQuery(query)}`);
  }

  /** Secrets that must never appear in an error message or a log line. */
  private secrets(): Array<string | undefined> {
    return [this.accessToken, this.apiKey];
  }

  /** Strips every configured credential from `message`. */
  private redact(message: string): string {
    return redactSecrets(message, this.secrets());
  }

  private async invoke<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    query: QueryParams | undefined,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const path = expandPath(template, pathParams);
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", this.apiKey);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          if (isEmptyBody(response.status, text)) {
            return {} as T;
          }
          try {
            return sanitizeJson(JSON.parse(text) as unknown) as T;
          } catch {
            throw new AssuredWorkloadsTransportError(
              this.redact(`Malformed JSON in HTTP ${response.status} for ${method} ${path}`),
              path
            );
          }
        }
        const parsed = parseLenient(text);
        const retryable =
          external?.aborted !== true && attempt < this.maxRetries && RETRYABLE_STATUS.has(response.status);
        if (retryable) {
          const hint = retryAfterSeconds(response.headers, parsed);
          await sleep(backoffDelay(attempt, this.retryBaseDelayMs, hint, this.maxRetryDelayMs));
          continue;
        }
        throw new AssuredWorkloadsApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed,
          errorCode(parsed),
          response.statusText
        );
      } catch (error) {
        if (error instanceof AssuredWorkloadsApiError) {
          throw error;
        }
        if (error instanceof AssuredWorkloadsTransportError) {
          throw error;
        }
        if (external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffDelay(attempt, this.retryBaseDelayMs, null, this.maxRetryDelayMs));
          continue;
        }
        if (timedOut) {
          throw new AssuredWorkloadsTransportError(
            this.redact(`Request timed out after ${this.timeoutMs}ms for ${method} ${path}`),
            path
          );
        }
        if (error instanceof Error) {
          const message = this.redact(error.message);
          if (message !== error.message) {
            throw new Error(message);
          }
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new AssuredWorkloadsTransportError(
      this.redact(`Request failed after ${this.maxRetries + 1} attempts for ${method} ${path}`),
      path
    );
  }

  /** Deletes the workload. */
  deleteWorkload(
    params: DeleteWorkloadParams,
    options?: RequestOptions
  ): Promise<GoogleProtobufEmpty> {
    const { name, etag } = params;
    return this.invoke<GoogleProtobufEmpty>(
      "DELETE",
      "/v1beta1/{name}",
      { name },
      { etag },
      undefined,
      options
    );
  }

  /** Retrieves an Assured Workload violation based on ID. */
  getViolation(params: GetViolationParams, options?: RequestOptions): Promise<Violation> {
    return this.invoke<Violation>(
      "GET",
      "/v1beta1/{name}",
      { name: params.name },
      undefined,
      undefined,
      options
    );
  }

  /** Updates an existing workload. */
  patchWorkload(
    params: PatchWorkloadParams,
    body: Workload,
    options?: RequestOptions
  ): Promise<Workload> {
    const { name, updateMask } = params;
    return this.invoke<Workload>(
      "PATCH",
      "/v1beta1/{name}",
      { name },
      { updateMask },
      body,
      options
    );
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(
    params: ListOperationsParams,
    options?: RequestOptions
  ): Promise<GoogleLongrunningListOperationsResponse> {
    const { name, filter, pageSize, pageToken } = params;
    return this.invoke<GoogleLongrunningListOperationsResponse>(
      "GET",
      "/v1beta1/{name}/operations",
      { name },
      { filter, pageSize, pageToken },
      undefined,
      options
    );
  }

  /** Acknowledges an existing violation. */
  acknowledgeViolation(
    params: AcknowledgeViolationParams,
    body: AcknowledgeViolationRequest,
    options?: RequestOptions
  ): Promise<AcknowledgeViolationResponse> {
    return this.invoke<AcknowledgeViolationResponse>(
      "POST",
      "/v1beta1/{name}:acknowledge",
      { name: params.name },
      undefined,
      body,
      options
    );
  }

  /** Enables resource violation monitoring for a workload. */
  enableResourceMonitoring(
    params: EnableResourceMonitoringParams,
    options?: RequestOptions
  ): Promise<EnableResourceMonitoringResponse> {
    return this.invoke<EnableResourceMonitoringResponse>(
      "POST",
      "/v1beta1/{name}:enableResourceMonitoring",
      { name: params.name },
      undefined,
      undefined,
      options
    );
  }

  /** Restricts the list of resources allowed in the workload environment. */
  restrictAllowedResources(
    params: RestrictAllowedResourcesParams,
    body: RestrictAllowedResourcesRequest,
    options?: RequestOptions
  ): Promise<RestrictAllowedResourcesResponse> {
    return this.invoke<RestrictAllowedResourcesResponse>(
      "POST",
      "/v1beta1/{name}:restrictAllowedResources",
      { name: params.name },
      undefined,
      body,
      options
    );
  }

  /** Lists the violations in the Assured Workloads environment. */
  listViolations(
    params: ListViolationsParams,
    options?: RequestOptions
  ): Promise<ListViolationsResponse> {
    const { parent, filter, pageSize, pageToken } = params;
    return this.invoke<ListViolationsResponse>(
      "GET",
      "/v1beta1/{parent}/violations",
      { parent },
      {
        filter,
        "interval.endTime": params["interval.endTime"],
        "interval.startTime": params["interval.startTime"],
        pageSize,
        pageToken,
      },
      undefined,
      options
    );
  }

  /** Lists Assured Workloads under a CRM node. */
  listWorkloads(
    params: ListWorkloadsParams,
    options?: RequestOptions
  ): Promise<ListWorkloadsResponse> {
    const { parent, filter, pageSize, pageToken } = params;
    return this.invoke<ListWorkloadsResponse>(
      "GET",
      "/v1beta1/{parent}/workloads",
      { parent },
      { filter, pageSize, pageToken },
      undefined,
      options
    );
  }

  /** Creates an Assured Workload. */
  createWorkload(
    params: CreateWorkloadParams,
    body: Workload,
    options?: RequestOptions
  ): Promise<GoogleLongrunningOperation> {
    const { parent, externalId } = params;
    return this.invoke<GoogleLongrunningOperation>(
      "POST",
      "/v1beta1/{parent}/workloads",
      { parent },
      { externalId },
      body,
      options
    );
  }

  /** Analyzes a hypothetical move of a source resource to a target workload. */
  analyzeWorkloadMove(
    params: AnalyzeWorkloadMoveParams,
    options?: RequestOptions
  ): Promise<AnalyzeWorkloadMoveResponse> {
    const { target, assetTypes, pageSize, pageToken, project } = params;
    return this.invoke<AnalyzeWorkloadMoveResponse>(
      "GET",
      "/v1beta1/{target}:analyzeWorkloadMove",
      { target },
      { assetTypes, pageSize, pageToken, project },
      undefined,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AssuredWorkloadsClientConfig = {}): AssuredWorkloadsClient {
  return new AssuredWorkloadsClient(config);
}
