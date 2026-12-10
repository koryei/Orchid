/**
 * Zero-dependency TypeScript SDK for the Azure Migrate V2 API
 * (`apisguru-apis-azure.com-migrate-2019-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Migrate/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Migrate/assessmentProjects",
    operationId: "Projects_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/assessments",
    operationId: "Assessments_ListByProject",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups",
    operationId: "Groups_ListByProject",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}",
    operationId: "Groups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}",
    operationId: "Groups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}",
    operationId: "Groups_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments",
    operationId: "Assessments_ListByGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments/{assessmentName}",
    operationId: "Assessments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments/{assessmentName}",
    operationId: "Assessments_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments/{assessmentName}",
    operationId: "Assessments_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments/{assessmentName}/assessedMachines",
    operationId: "AssessedMachines_ListByAssessment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments/{assessmentName}/assessedMachines/{assessedMachineName}",
    operationId: "AssessedMachines_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments/{assessmentName}/downloadUrl",
    operationId: "Assessments_GetReportDownloadUrl",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/updateMachines",
    operationId: "Groups_UpdateMachines",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/hypervcollectors",
    operationId: "HyperVCollectors_ListByProject",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/hypervcollectors/{hyperVCollectorName}",
    operationId: "HyperVCollectors_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/hypervcollectors/{hyperVCollectorName}",
    operationId: "HyperVCollectors_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/hypervcollectors/{hyperVCollectorName}",
    operationId: "HyperVCollectors_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/machines",
    operationId: "Machines_ListByProject",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/machines/{machineName}",
    operationId: "Machines_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/vmwarecollectors",
    operationId: "VMwareCollectors_ListByProject",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/vmwarecollectors/{vmWareCollectorName}",
    operationId: "VMwareCollectors_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/vmwarecollectors/{vmWareCollectorName}",
    operationId: "VMwareCollectors_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/vmwarecollectors/{vmWareCollectorName}",
    operationId: "VMwareCollectors_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects",
    operationId: "Projects_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}",
    operationId: "Projects_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}",
    operationId: "Projects_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}",
    operationId: "Projects_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}",
    operationId: "Projects_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/assessmentOptions",
    operationId: "Project_AssessmentOptionsList",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/assessmentOptions/{assessmentOptionsName}",
    operationId: "Project_AssessmentOptions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Displayable properties of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A REST API operation supported by the provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** List of API operations. */
export interface OperationResultList {
  readonly value?: readonly Operation[];
}

/** An error response from the Azure Migrate service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Azure Migrate service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Properties of a project. */
export interface ProjectProperties {
  readonly assessmentSolutionId?: string;
  readonly createdTimestamp?: string;
  readonly customerWorkspaceId?: string;
  readonly customerWorkspaceLocation?: string;
  readonly lastAssessmentTimestamp?: string | null;
  readonly numberOfAssessments?: number;
  readonly numberOfGroups?: number;
  readonly numberOfMachines?: number;
  readonly projectStatus?: "Active" | "Inactive";
  readonly provisioningState?: "Accepted" | "Creating" | "Deleting" | "Failed" | "Moving" | "Succeeded";
  readonly serviceEndpoint?: string;
  readonly updatedTimestamp?: string;
}

/** Azure Migrate Project. */
export interface Project {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ProjectProperties;
  readonly tags?: Record<string, unknown>;
  readonly type?: string;
}

/** List of projects. */
export interface ProjectResultList {
  readonly value?: readonly Project[];
}

/** Properties of group resource. */
export interface GroupProperties {
  readonly areAssessmentsRunning?: boolean;
  readonly assessments?: readonly string[];
  readonly createdTimestamp?: string;
  readonly groupStatus?: "Created" | "Updated" | "Running" | "Completed" | "Invalid";
  readonly machineCount?: number;
  readonly updatedTimestamp?: string;
}

/** A group created in a Migration project. */
export interface Group {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: GroupProperties;
  readonly type?: string;
}

/** List of groups. */
export interface GroupResultList {
  readonly value?: readonly Group[];
}

/** Body properties of group update. */
export interface GroupBodyProperties {
  readonly machines?: readonly string[];
  readonly operationType?: "Add" | "Remove";
}

/** Properties of group update. */
export interface UpdateGroupBody {
  readonly eTag?: string;
  readonly properties?: GroupBodyProperties;
}

/** Uptime settings of a virtual machine. */
export interface VmUptime {
  readonly daysPerMonth?: number;
  readonly hoursPerDay?: number;
}

/** Properties of an assessment. */
export interface AssessmentProperties {
  readonly azureDiskType?: string;
  readonly azureHybridUseBenefit?: string;
  readonly azureLocation?: string;
  readonly azureOfferCode?: string;
  readonly azurePricingTier?: string;
  readonly azureStorageRedundancy?: string;
  readonly azureVmFamilies?: readonly string[];
  readonly confidenceRatingInPercentage?: number | null;
  readonly createdTimestamp?: string;
  readonly currency?: string;
  readonly discountPercentage?: number;
  readonly eaSubscriptionId?: string;
  readonly monthlyBandwidthCost?: number;
  readonly monthlyComputeCost?: number;
  readonly monthlyPremiumStorageCost?: number;
  readonly monthlyStandardSSDStorageCost?: number;
  readonly monthlyStorageCost?: number;
  readonly numberOfMachines?: number;
  readonly percentile?: string;
  readonly perfDataEndTime?: string;
  readonly perfDataStartTime?: string;
  readonly pricesTimestamp?: string;
  readonly reservedInstance?: string;
  readonly scalingFactor?: number;
  readonly sizingCriterion?: string;
  readonly stage?: string;
  readonly status?: string;
  readonly timeRange?: string;
  readonly updatedTimestamp?: string;
  readonly vmUptime?: VmUptime;
}

/** An assessment created for a group in the Migration project. */
export interface Assessment {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessmentProperties;
  readonly type?: string;
}

/** List of assessments. */
export interface AssessmentResultList {
  readonly value?: readonly Assessment[];
}

/** A disk assessed for an assessment. */
export interface AssessedDisk {
  readonly displayName?: string;
  readonly gigabytesForRecommendedDiskSize?: number;
  readonly gigabytesProvisioned?: number;
  readonly megabytesPerSecondOfRead?: number;
  readonly megabytesPerSecondOfWrite?: number;
  readonly monthlyStorageCost?: number;
  readonly name?: string;
  readonly numberOfReadOperationsPerSecond?: number;
  readonly numberOfWriteOperationsPerSecond?: number;
  readonly recommendedDiskSize?: string;
  readonly recommendedDiskType?: string;
  readonly suitability?: string;
  readonly suitabilityDetail?: string;
  readonly suitabilityExplanation?: string;
}

/** A network adapter assessed for an assessment. */
export interface AssessedNetworkAdapter {
  readonly displayName?: string;
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
  readonly megabytesPerSecondReceived?: number;
  readonly megabytesPerSecondTransmitted?: number;
  readonly monthlyBandwidthCosts?: number;
  readonly netGigabytesTransmittedPerMonth?: number;
  readonly suitability?: string;
  readonly suitabilityDetail?: string;
  readonly suitabilityExplanation?: string;
}

/** Properties of an assessed machine. */
export interface AssessedMachineProperties {
  readonly bootType?: string;
  readonly confidenceRatingInPercentage?: number | null;
  readonly createdTimestamp?: string;
  readonly datacenterMachineArmId?: string;
  readonly datacenterManagementServerArmId?: string;
  readonly datacenterManagementServerName?: string;
  readonly description?: string;
  readonly disks?: Record<string, AssessedDisk>;
  readonly displayName?: string;
  readonly megabytesOfMemory?: number;
  readonly megabytesOfMemoryForRecommendedSize?: number;
  readonly monthlyBandwidthCost?: number;
  readonly monthlyComputeCostForRecommendedSize?: number;
  readonly monthlyPremiumStorageCost?: number;
  readonly monthlyStandardSSDStorageCost?: number;
  readonly monthlyStorageCost?: number;
  readonly networkAdapters?: Record<string, AssessedNetworkAdapter>;
  readonly numberOfCores?: number;
  readonly numberOfCoresForRecommendedSize?: number;
  readonly operatingSystemName?: string;
  readonly operatingSystemType?: string;
  readonly operatingSystemVersion?: string;
  readonly percentageCoresUtilization?: number;
  readonly percentageMemoryUtilization?: number;
  readonly recommendedSize?: string;
  readonly suitability?: string;
  readonly suitabilityDetail?: string;
  readonly suitabilityExplanation?: string;
  readonly updatedTimestamp?: string;
}

/** A machine evaluated as part of an assessment. */
export interface AssessedMachine {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessedMachineProperties;
  readonly type?: string;
}

/** List of assessed machines. */
export interface AssessedMachineResultList {
  readonly nextLink?: string;
  readonly value?: readonly AssessedMachine[];
}

/** Download URL for assessment report. */
export interface DownloadUrl {
  readonly assessmentReportUrl?: string;
  readonly expirationTime?: string;
}

/** Agent properties of a collector. */
export interface CollectorAgentProperties {
  readonly id?: string;
  readonly lastHeartbeatUtc?: string | null;
  readonly spnDetails?: CollectorBodyAgentSpnProperties;
  readonly version?: string;
}

/** Service principal details used by a collector agent. */
export interface CollectorBodyAgentSpnProperties {
  readonly applicationId?: string;
  readonly audience?: string;
  readonly authority?: string;
  readonly objectId?: string;
  readonly tenantId?: string;
}

/** Properties shared by Hyper-V and VMware collectors. */
export interface CollectorProperties {
  readonly agentProperties?: CollectorAgentProperties;
  readonly createdTimestamp?: string;
  readonly discoverySiteId?: string;
  readonly updatedTimestamp?: string;
}

/** A Hyper-V collector. */
export interface HyperVCollector {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CollectorProperties;
  readonly type?: string;
}

/** List of Hyper-V collectors. */
export interface HyperVCollectorList {
  readonly value?: readonly HyperVCollector[];
}

/** A VMware collector. */
export interface VMwareCollector {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CollectorProperties;
  readonly type?: string;
}

/** List of VMware collectors. */
export interface VMwareCollectorList {
  readonly value?: readonly VMwareCollector[];
}

/** A disk discovered on a machine. */
export interface Disk {
  readonly displayName?: string;
  readonly gigabytesAllocated?: number;
}

/** A network adapter discovered on a machine. */
export interface NetworkAdapter {
  readonly displayName?: string;
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
}

/** Properties of a machine. */
export interface MachineProperties {
  readonly bootType?: string;
  readonly createdTimestamp?: string;
  readonly datacenterManagementServerArmId?: string;
  readonly datacenterManagementServerName?: string;
  readonly description?: string;
  readonly discoveryMachineArmId?: string;
  readonly disks?: Record<string, Disk>;
  readonly displayName?: string;
  readonly groups?: readonly string[];
  readonly megabytesOfMemory?: number;
  readonly networkAdapters?: Record<string, NetworkAdapter>;
  readonly numberOfCores?: number;
  readonly operatingSystemName?: string;
  readonly operatingSystemType?: string;
  readonly operatingSystemVersion?: string;
  readonly updatedTimestamp?: string;
}

/** A machine in a migration project. */
export interface Machine {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: MachineProperties;
  readonly type?: string;
}

/** List of machines. */
export interface MachineResultList {
  readonly nextLink?: string;
  readonly value?: readonly Machine[];
}

/** VM family name, targeted Azure locations and category of the family. */
export interface VmFamily {
  readonly category?: readonly string[];
  readonly familyName?: string;
  readonly targetLocations?: readonly string[];
}

/** Assessment options properties. */
export interface AssessmentOptionsProperties {
  readonly reservedInstanceSupportedCurrencies?: readonly string[];
  readonly reservedInstanceSupportedLocations?: readonly string[];
  readonly reservedInstanceSupportedOffers?: readonly string[];
  readonly reservedInstanceVmFamilies?: readonly string[];
  readonly vmFamilies?: readonly VmFamily[];
}

/** Assessment options. */
export interface AssessmentOptions {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessmentOptionsProperties;
}

/** List of assessment options. */
export interface AssessmentOptionsResultList {
  readonly value?: readonly AssessmentOptions[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly acceptLanguage?: string;
}

/** Parameters identifying one assessment project. */
export interface ProjectParams {
  readonly resourceGroupName: string;
  readonly projectName: string;
}

/** Parameters identifying one group inside a project. */
export interface GroupParams extends ProjectParams {
  readonly groupName: string;
}

/** Parameters identifying one assessment inside a group. */
export interface AssessmentParams extends GroupParams {
  readonly assessmentName: string;
}

/** Parameters identifying one Hyper-V collector inside a project. */
export interface HyperVCollectorParams extends ProjectParams {
  readonly hyperVCollectorName: string;
}

/** Parameters identifying one VMware collector inside a project. */
export interface VMwareCollectorParams extends ProjectParams {
  readonly vmWareCollectorName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-10-01";
const PROJECTS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects";
const PROJECT_PATH = `${PROJECTS_PATH}/{projectName}`;
const GROUP_PATH = `${PROJECT_PATH}/groups/{groupName}`;
const ASSESSMENT_PATH = `${GROUP_PATH}/assessments/{assessmentName}`;
const LOWER_PROJECTS_PATH = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects";
const LOWER_PROJECT_PATH = `${LOWER_PROJECTS_PATH}/{projectName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Upper bound for any single path parameter before encoding. */
const MAX_PATH_PARAM_LENGTH = 4_096;

/**
 * Bearer tokens, JWTs, opaque credentials and `key=value` secrets that must
 * never leak through error messages, tool results or logs.
 */
const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[^\s"',;]+/gi,
  /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  /\b(?:access|refresh|id|bearer|auth)?_?token["']?\s*[=:]\s*["']?[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b(?:client_secret|api[_-]?key|apikey|password|secret)["']?\s*[=:]\s*["']?[A-Za-z0-9._~+/=-]{8,}/gi,
];

/** Replace every credential-looking fragment of `text` with `[REDACTED]`. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

/** True when `key` is a prototype-pollution sink. */
export function isUnsafeKey(key: string): boolean {
  const normalized = key.trim().toLowerCase();
  return normalized === "__proto__" || normalized === "constructor" || normalized === "prototype";
}

/**
 * Deep copy `value` dropping `__proto__`, `constructor` and `prototype` keys so
 * a hostile payload can never mutate `Object.prototype`.
 */
export function stripUnsafeKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => stripUnsafeKeys(entry));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (isUnsafeKey(key)) {
      continue;
    }
    target[key] = stripUnsafeKeys(source[key]);
  }
  return target;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds maximum length");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Unsafe control character in path parameter");
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const candidates = [raw, decoded];
  for (const candidate of candidates) {
    const normalized = candidate.replace(/%2e/gi, ".").replace(/%2f/gi, "/").replace(/%5c/gi, "\\");
    if (
      normalized.includes("..") ||
      normalized.includes("/") ||
      normalized.includes("\\") ||
      normalized.startsWith(".") ||
      normalized.includes("://") ||
      normalized.includes("@")
    ) {
      throw new Error("Unsafe path parameter");
    }
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, redactSecrets(text));
    }
    return redactSecrets(text);
  }
}

/** One in-flight token refresh, shared by every concurrent request. */
interface TokenFlight {
  readonly promise: Promise<string | undefined>;
}

/**
 * Typed client for the Azure Migrate V2 API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const projects = await client.listProjects({ resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenFlight: TokenFlight | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (!pathTemplate.startsWith("/") || pathTemplate.includes("://") || /^\/\//.test(pathTemplate)) {
      throw new Error("Path template must be a same-origin absolute path");
    }
    if (/\.\.(\/|$)/.test(pathTemplate)) {
      throw new Error("Path template must not contain traversal segments");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Migrate/operations` — list supported operations. */
  listOperations(options: RequestOptions = {}): Promise<OperationResultList> {
    return this.request<OperationResultList>("GET", "/providers/Microsoft.Migrate/operations", {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Migrate/assessmentProjects` — all projects in the subscription. */
  listProjectsBySubscription(options: RequestOptions = {}): Promise<ProjectResultList> {
    return this.request<ProjectResultList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Migrate/assessmentProjects",
      {},
      undefined,
      options
    );
  }

  /** `GET .../assessmentProjects/{projectName}/assessments` — assessments created in the project. */
  listAssessmentsByProject(params: ProjectParams, options: RequestOptions = {}): Promise<AssessmentResultList> {
    return this.request<AssessmentResultList>("GET", `${PROJECT_PATH}/assessments`, { ...params }, undefined, options);
  }

  /** `GET .../assessmentProjects/{projectName}/groups` — groups created in the project. */
  listGroups(params: ProjectParams, options: RequestOptions = {}): Promise<GroupResultList> {
    return this.request<GroupResultList>("GET", `${PROJECT_PATH}/groups`, { ...params }, undefined, options);
  }

  /** `DELETE .../groups/{groupName}` — delete a group from the project. */
  async deleteGroup(params: GroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", GROUP_PATH, { ...params }, undefined, options);
  }

  /** `GET .../groups/{groupName}` — get one group. */
  getGroup(params: GroupParams, options: RequestOptions = {}): Promise<Group> {
    return this.request<Group>("GET", GROUP_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../groups/{groupName}` — create or replace a group. */
  createGroup(params: GroupParams, body: Group, options: RequestOptions = {}): Promise<Group> {
    return this.request<Group>("PUT", GROUP_PATH, { ...params }, body, options);
  }

  /** `GET .../groups/{groupName}/assessments` — assessments created for the group. */
  listAssessmentsByGroup(params: GroupParams, options: RequestOptions = {}): Promise<AssessmentResultList> {
    return this.request<AssessmentResultList>(
      "GET",
      `${GROUP_PATH}/assessments`,
      { ...params },
      undefined,
      options
    );
  }

  /** `DELETE .../assessments/{assessmentName}` — delete an assessment. */
  async deleteAssessment(params: AssessmentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ASSESSMENT_PATH, { ...params }, undefined, options);
  }

  /** `GET .../assessments/{assessmentName}` — get one assessment. */
  getAssessment(params: AssessmentParams, options: RequestOptions = {}): Promise<Assessment> {
    return this.request<Assessment>("GET", ASSESSMENT_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../assessments/{assessmentName}` — create or update an assessment. */
  createAssessment(params: AssessmentParams, body: Assessment, options: RequestOptions = {}): Promise<Assessment> {
    return this.request<Assessment>("PUT", ASSESSMENT_PATH, { ...params }, body, options);
  }

  /** `GET .../assessments/{assessmentName}/assessedMachines` — machines evaluated in the assessment. */
  listAssessedMachines(params: AssessmentParams, options: RequestOptions = {}): Promise<AssessedMachineResultList> {
    return this.request<AssessedMachineResultList>(
      "GET",
      `${ASSESSMENT_PATH}/assessedMachines`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../assessments/{assessmentName}/assessedMachines/{assessedMachineName}` — one assessed machine. */
  getAssessedMachine(
    params: AssessmentParams & { readonly assessedMachineName: string },
    options: RequestOptions = {}
  ): Promise<AssessedMachine> {
    return this.request<AssessedMachine>(
      "GET",
      `${ASSESSMENT_PATH}/assessedMachines/{assessedMachineName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../assessments/{assessmentName}/downloadUrl` — report download URL. */
  getAssessmentReportDownloadUrl(params: AssessmentParams, options: RequestOptions = {}): Promise<DownloadUrl> {
    return this.request<DownloadUrl>("POST", `${ASSESSMENT_PATH}/downloadUrl`, { ...params }, undefined, options);
  }

  /** `POST .../groups/{groupName}/updateMachines` — add or remove machines in a group. */
  updateGroupMachines(params: GroupParams, body: UpdateGroupBody, options: RequestOptions = {}): Promise<Group> {
    return this.request<Group>("POST", `${GROUP_PATH}/updateMachines`, { ...params }, body, options);
  }

  /** `GET .../hypervcollectors` — Hyper-V collectors of the project. */
  listHyperVCollectors(params: ProjectParams, options: RequestOptions = {}): Promise<HyperVCollectorList> {
    return this.request<HyperVCollectorList>(
      "GET",
      `${PROJECT_PATH}/hypervcollectors`,
      { ...params },
      undefined,
      options
    );
  }

  /** `DELETE .../hypervcollectors/{hyperVCollectorName}` — delete a Hyper-V collector. */
  async deleteHyperVCollector(params: HyperVCollectorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${PROJECT_PATH}/hypervcollectors/{hyperVCollectorName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../hypervcollectors/{hyperVCollectorName}` — one Hyper-V collector. */
  getHyperVCollector(params: HyperVCollectorParams, options: RequestOptions = {}): Promise<HyperVCollector> {
    return this.request<HyperVCollector>(
      "GET",
      `${PROJECT_PATH}/hypervcollectors/{hyperVCollectorName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../hypervcollectors/{hyperVCollectorName}` — create or update a Hyper-V collector. */
  createHyperVCollector(
    params: HyperVCollectorParams,
    body: HyperVCollector,
    options: RequestOptions = {}
  ): Promise<HyperVCollector> {
    return this.request<HyperVCollector>(
      "PUT",
      `${PROJECT_PATH}/hypervcollectors/{hyperVCollectorName}`,
      { ...params },
      body,
      options
    );
  }

  /** `GET .../machines` — machines available in the project. */
  listMachines(params: ProjectParams, options: RequestOptions = {}): Promise<MachineResultList> {
    return this.request<MachineResultList>("GET", `${PROJECT_PATH}/machines`, { ...params }, undefined, options);
  }

  /** `GET .../machines/{machineName}` — one machine. */
  getMachine(
    params: ProjectParams & { readonly machineName: string },
    options: RequestOptions = {}
  ): Promise<Machine> {
    return this.request<Machine>("GET", `${PROJECT_PATH}/machines/{machineName}`, { ...params }, undefined, options);
  }

  /** `GET .../vmwarecollectors` — VMware collectors of the project. */
  listVMwareCollectors(params: ProjectParams, options: RequestOptions = {}): Promise<VMwareCollectorList> {
    return this.request<VMwareCollectorList>(
      "GET",
      `${PROJECT_PATH}/vmwarecollectors`,
      { ...params },
      undefined,
      options
    );
  }

  /** `DELETE .../vmwarecollectors/{vmWareCollectorName}` — delete a VMware collector. */
  async deleteVMwareCollector(params: VMwareCollectorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${PROJECT_PATH}/vmwarecollectors/{vmWareCollectorName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../vmwarecollectors/{vmWareCollectorName}` — one VMware collector. */
  getVMwareCollector(params: VMwareCollectorParams, options: RequestOptions = {}): Promise<VMwareCollector> {
    return this.request<VMwareCollector>(
      "GET",
      `${PROJECT_PATH}/vmwarecollectors/{vmWareCollectorName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../vmwarecollectors/{vmWareCollectorName}` — create or update a VMware collector. */
  createVMwareCollector(
    params: VMwareCollectorParams,
    body: VMwareCollector,
    options: RequestOptions = {}
  ): Promise<VMwareCollector> {
    return this.request<VMwareCollector>(
      "PUT",
      `${PROJECT_PATH}/vmwarecollectors/{vmWareCollectorName}`,
      { ...params },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/.../assessmentProjects` — projects in a resource group. */
  listProjects(params: { readonly resourceGroupName: string }, options: RequestOptions = {}): Promise<ProjectResultList> {
    return this.request<ProjectResultList>("GET", LOWER_PROJECTS_PATH, { ...params }, undefined, options);
  }

  /** `DELETE .../assessmentProjects/{projectName}` — delete a project. */
  async deleteProject(params: ProjectParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", LOWER_PROJECT_PATH, { ...params }, undefined, options);
  }

  /** `GET .../assessmentProjects/{projectName}` — one project. */
  getProject(params: ProjectParams, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("GET", LOWER_PROJECT_PATH, { ...params }, undefined, options);
  }

  /** `PATCH .../assessmentProjects/{projectName}` — partial project update. */
  updateProject(params: ProjectParams, body: Project, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("PATCH", LOWER_PROJECT_PATH, { ...params }, body, options);
  }

  /** `PUT .../assessmentProjects/{projectName}` — create or update a project. */
  createProject(params: ProjectParams, body: Project, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("PUT", LOWER_PROJECT_PATH, { ...params }, body, options);
  }

  /** `GET .../assessmentProjects/{projectName}/assessmentOptions` — available assessment options. */
  listAssessmentOptions(params: ProjectParams, options: RequestOptions = {}): Promise<AssessmentOptionsResultList> {
    return this.request<AssessmentOptionsResultList>(
      "GET",
      `${LOWER_PROJECT_PATH}/assessmentOptions`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../assessmentOptions/{assessmentOptionsName}` — one assessment options resource. */
  getAssessmentOptions(
    params: ProjectParams & { readonly assessmentOptionsName: string },
    options: RequestOptions = {}
  ): Promise<AssessmentOptions> {
    return this.request<AssessmentOptions>(
      "GET",
      `${LOWER_PROJECT_PATH}/assessmentOptions/{assessmentOptionsName}`,
      { ...params },
      undefined,
      options
    );
  }

  /**
   * Resolve the bearer token. Concurrent callers share a single in-flight
   * refresh so a token endpoint is never hit twice in parallel and a rotated
   * token can never be overwritten by a stale response.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.tokenFlight === null) {
      const provider = this.accessToken;
      const flight: TokenFlight = {
        promise: Promise.resolve()
          .then(() => provider())
          .then((token) => {
            this.tokenFlight = null;
            return token;
          })
          .catch((error: unknown) => {
            this.tokenFlight = null;
            throw error;
          }),
      };
      this.tokenFlight = flight;
    }
    return this.tokenFlight.promise;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(stripUnsafeKeys(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (options.acceptLanguage) {
          headers.set("Accept-Language", sanitizeHeaderValue(options.acceptLanguage));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
