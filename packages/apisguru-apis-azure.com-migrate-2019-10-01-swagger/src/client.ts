/**
 * Zero-dependency TypeScript SDK for the Azure Migrate V2 API
 * (`apisguru-apis-azure.com-migrate-2019-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one short row of {@link ROWS}; the typed methods,
 * `SDK_ENDPOINTS` and the request pipeline are all driven by that table, so no
 * endpoint is written out twice.
 */
import { isAborted } from "./abort";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Argument layout of a generated method. */
const OPTIONS_ONLY = 0;
const PARAMS_ONLY = 1;
const PARAMS_AND_BODY = 2;

/** One dispatch row: method, path template, operationId, method name, arity. */
type Row = readonly [method: string, path: string, operationId: string, name: string, kind: number];

const ROOT = "/subscriptions/{subscriptionId}";
const PROVIDER = "/providers/Microsoft.Migrate/assessmentProjects";
const RG = `${ROOT}/resourceGroups/{resourceGroupName}${PROVIDER}`;
const LRG = `${ROOT}/resourcegroups/{resourceGroupName}${PROVIDER}`;
const PJ = `${RG}/{projectName}`;
const LPJ = `${LRG}/{projectName}`;
const GRP = `${PJ}/groups/{groupName}`;
const ASM = `${GRP}/assessments/{assessmentName}`;
const HVC = `${PJ}/hypervcollectors/{hyperVCollectorName}`;
const VMC = `${PJ}/vmwarecollectors/{vmWareCollectorName}`;

/** 100% of the operations defined in the OpenAPI document, one row each. */
const ROWS: readonly Row[] = [
  ["GET", "/providers/Microsoft.Migrate/operations", "Operations_List", "listOperations", OPTIONS_ONLY],
  ["GET", `${ROOT}${PROVIDER}`, "Projects_ListBySubscription", "listProjectsBySubscription", OPTIONS_ONLY],
  ["GET", `${PJ}/assessments`, "Assessments_ListByProject", "listAssessmentsByProject", PARAMS_ONLY],
  ["GET", `${PJ}/groups`, "Groups_ListByProject", "listGroups", PARAMS_ONLY],
  ["DELETE", GRP, "Groups_Delete", "deleteGroup", PARAMS_ONLY],
  ["GET", GRP, "Groups_Get", "getGroup", PARAMS_ONLY],
  ["PUT", GRP, "Groups_Create", "createGroup", PARAMS_AND_BODY],
  ["GET", `${GRP}/assessments`, "Assessments_ListByGroup", "listAssessmentsByGroup", PARAMS_ONLY],
  ["DELETE", ASM, "Assessments_Delete", "deleteAssessment", PARAMS_ONLY],
  ["GET", ASM, "Assessments_Get", "getAssessment", PARAMS_ONLY],
  ["PUT", ASM, "Assessments_Create", "createAssessment", PARAMS_AND_BODY],
  ["GET", `${ASM}/assessedMachines`, "AssessedMachines_ListByAssessment", "listAssessedMachines", PARAMS_ONLY],
  ["GET", `${ASM}/assessedMachines/{assessedMachineName}`, "AssessedMachines_Get", "getAssessedMachine", PARAMS_ONLY],
  ["POST", `${ASM}/downloadUrl`, "Assessments_GetReportDownloadUrl", "getAssessmentReportDownloadUrl", PARAMS_ONLY],
  ["POST", `${GRP}/updateMachines`, "Groups_UpdateMachines", "updateGroupMachines", PARAMS_AND_BODY],
  ["GET", `${PJ}/hypervcollectors`, "HyperVCollectors_ListByProject", "listHyperVCollectors", PARAMS_ONLY],
  ["DELETE", HVC, "HyperVCollectors_Delete", "deleteHyperVCollector", PARAMS_ONLY],
  ["GET", HVC, "HyperVCollectors_Get", "getHyperVCollector", PARAMS_ONLY],
  ["PUT", HVC, "HyperVCollectors_Create", "createHyperVCollector", PARAMS_AND_BODY],
  ["GET", `${PJ}/machines`, "Machines_ListByProject", "listMachines", PARAMS_ONLY],
  ["GET", `${PJ}/machines/{machineName}`, "Machines_Get", "getMachine", PARAMS_ONLY],
  ["GET", `${PJ}/vmwarecollectors`, "VMwareCollectors_ListByProject", "listVMwareCollectors", PARAMS_ONLY],
  ["DELETE", VMC, "VMwareCollectors_Delete", "deleteVMwareCollector", PARAMS_ONLY],
  ["GET", VMC, "VMwareCollectors_Get", "getVMwareCollector", PARAMS_ONLY],
  ["PUT", VMC, "VMwareCollectors_Create", "createVMwareCollector", PARAMS_AND_BODY],
  ["GET", LRG, "Projects_List", "listProjects", PARAMS_ONLY],
  ["DELETE", LPJ, "Projects_Delete", "deleteProject", PARAMS_ONLY],
  ["GET", LPJ, "Projects_Get", "getProject", PARAMS_ONLY],
  ["PATCH", LPJ, "Projects_Update", "updateProject", PARAMS_AND_BODY],
  ["PUT", LPJ, "Projects_Create", "createProject", PARAMS_AND_BODY],
  ["GET", `${LPJ}/assessmentOptions`, "Project_AssessmentOptionsList", "listAssessmentOptions", PARAMS_ONLY],
  ["GET", `${LPJ}/assessmentOptions/{assessmentOptionsName}`, "Project_AssessmentOptions", "getAssessmentOptions", PARAMS_ONLY],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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
    if (!isUnsafeKey(key)) {
      target[key] = stripUnsafeKeys(source[key]);
    }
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
  for (const candidate of [raw, decoded]) {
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
 * Every operation is reachable both as a named method (`client.getProject`,
 * `client.listMachines`, ...) and generically through `client.call(operationId)`.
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

  /** Invoke any operation of the document by its `operationId`. */
  call(
    operationId: string,
    params: Record<string, PathValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const row = ROWS.find((entry) => entry[2] === operationId);
    if (!row) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.request(row[0], row[1], params, body, options);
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
      if (isAborted(options)) {
        throw lastError ?? new Error(`Request aborted: ${method} ${pathTemplate}`);
      }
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
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries && !isAborted(options)) {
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

const CLIENT_PROTO = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const [, , operationId, name, kind] of ROWS) {
  CLIENT_PROTO[name] = function generated(this: OrchidClient, a?: unknown, b?: unknown, c?: unknown): Promise<unknown> {
    const options = (kind === PARAMS_AND_BODY ? c : kind === PARAMS_ONLY ? b : a) as RequestOptions | undefined;
    return this.call(
      operationId,
      (kind === OPTIONS_ONLY ? {} : a) as Record<string, PathValue>,
      kind === PARAMS_AND_BODY ? b : undefined,
      options ?? {}
    );
  };
}

/** Typed surface of the generated methods (one per OpenAPI operation). */
export interface OrchidClient {
  /** `GET /providers/Microsoft.Migrate/operations` — list supported operations. */
  listOperations(options?: RequestOptions): Promise<OperationResultList>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Migrate/assessmentProjects` — all projects in the subscription. */
  listProjectsBySubscription(options?: RequestOptions): Promise<ProjectResultList>;
  /** `GET .../assessmentProjects/{projectName}/assessments` — assessments created in the project. */
  listAssessmentsByProject(params: ProjectParams, options?: RequestOptions): Promise<AssessmentResultList>;
  /** `GET .../assessmentProjects/{projectName}/groups` — groups created in the project. */
  listGroups(params: ProjectParams, options?: RequestOptions): Promise<GroupResultList>;
  /** `DELETE .../groups/{groupName}` — delete a group from the project. */
  deleteGroup(params: GroupParams, options?: RequestOptions): Promise<void>;
  /** `GET .../groups/{groupName}` — get one group. */
  getGroup(params: GroupParams, options?: RequestOptions): Promise<Group>;
  /** `PUT .../groups/{groupName}` — create or replace a group. */
  createGroup(params: GroupParams, body: Group, options?: RequestOptions): Promise<Group>;
  /** `GET .../groups/{groupName}/assessments` — assessments created for the group. */
  listAssessmentsByGroup(params: GroupParams, options?: RequestOptions): Promise<AssessmentResultList>;
  /** `DELETE .../assessments/{assessmentName}` — delete an assessment. */
  deleteAssessment(params: AssessmentParams, options?: RequestOptions): Promise<void>;
  /** `GET .../assessments/{assessmentName}` — get one assessment. */
  getAssessment(params: AssessmentParams, options?: RequestOptions): Promise<Assessment>;
  /** `PUT .../assessments/{assessmentName}` — create or update an assessment. */
  createAssessment(params: AssessmentParams, body: Assessment, options?: RequestOptions): Promise<Assessment>;
  /** `GET .../assessments/{assessmentName}/assessedMachines` — machines evaluated in the assessment. */
  listAssessedMachines(params: AssessmentParams, options?: RequestOptions): Promise<AssessedMachineResultList>;
  /** `GET .../assessments/{assessmentName}/assessedMachines/{assessedMachineName}` — one assessed machine. */
  getAssessedMachine(
    params: AssessmentParams & { readonly assessedMachineName: string },
    options?: RequestOptions
  ): Promise<AssessedMachine>;
  /** `POST .../assessments/{assessmentName}/downloadUrl` — report download URL. */
  getAssessmentReportDownloadUrl(params: AssessmentParams, options?: RequestOptions): Promise<DownloadUrl>;
  /** `POST .../groups/{groupName}/updateMachines` — add or remove machines in a group. */
  updateGroupMachines(params: GroupParams, body: UpdateGroupBody, options?: RequestOptions): Promise<Group>;
  /** `GET .../hypervcollectors` — Hyper-V collectors of the project. */
  listHyperVCollectors(params: ProjectParams, options?: RequestOptions): Promise<HyperVCollectorList>;
  /** `DELETE .../hypervcollectors/{hyperVCollectorName}` — delete a Hyper-V collector. */
  deleteHyperVCollector(params: HyperVCollectorParams, options?: RequestOptions): Promise<void>;
  /** `GET .../hypervcollectors/{hyperVCollectorName}` — one Hyper-V collector. */
  getHyperVCollector(params: HyperVCollectorParams, options?: RequestOptions): Promise<HyperVCollector>;
  /** `PUT .../hypervcollectors/{hyperVCollectorName}` — create or update a Hyper-V collector. */
  createHyperVCollector(
    params: HyperVCollectorParams,
    body: HyperVCollector,
    options?: RequestOptions
  ): Promise<HyperVCollector>;
  /** `GET .../machines` — machines available in the project. */
  listMachines(params: ProjectParams, options?: RequestOptions): Promise<MachineResultList>;
  /** `GET .../machines/{machineName}` — one machine. */
  getMachine(params: ProjectParams & { readonly machineName: string }, options?: RequestOptions): Promise<Machine>;
  /** `GET .../vmwarecollectors` — VMware collectors of the project. */
  listVMwareCollectors(params: ProjectParams, options?: RequestOptions): Promise<VMwareCollectorList>;
  /** `DELETE .../vmwarecollectors/{vmWareCollectorName}` — delete a VMware collector. */
  deleteVMwareCollector(params: VMwareCollectorParams, options?: RequestOptions): Promise<void>;
  /** `GET .../vmwarecollectors/{vmWareCollectorName}` — one VMware collector. */
  getVMwareCollector(params: VMwareCollectorParams, options?: RequestOptions): Promise<VMwareCollector>;
  /** `PUT .../vmwarecollectors/{vmWareCollectorName}` — create or update a VMware collector. */
  createVMwareCollector(
    params: VMwareCollectorParams,
    body: VMwareCollector,
    options?: RequestOptions
  ): Promise<VMwareCollector>;
  /** `GET .../resourcegroups/{resourceGroupName}/.../assessmentProjects` — projects in a resource group. */
  listProjects(params: { readonly resourceGroupName: string }, options?: RequestOptions): Promise<ProjectResultList>;
  /** `DELETE .../assessmentProjects/{projectName}` — delete a project. */
  deleteProject(params: ProjectParams, options?: RequestOptions): Promise<void>;
  /** `GET .../assessmentProjects/{projectName}` — one project. */
  getProject(params: ProjectParams, options?: RequestOptions): Promise<Project>;
  /** `PATCH .../assessmentProjects/{projectName}` — partial project update. */
  updateProject(params: ProjectParams, body: Project, options?: RequestOptions): Promise<Project>;
  /** `PUT .../assessmentProjects/{projectName}` — create or update a project. */
  createProject(params: ProjectParams, body: Project, options?: RequestOptions): Promise<Project>;
  /** `GET .../assessmentProjects/{projectName}/assessmentOptions` — available assessment options. */
  listAssessmentOptions(params: ProjectParams, options?: RequestOptions): Promise<AssessmentOptionsResultList>;
  /** `GET .../assessmentOptions/{assessmentOptionsName}` — one assessment options resource. */
  getAssessmentOptions(
    params: ProjectParams & { readonly assessmentOptionsName: string },
    options?: RequestOptions
  ): Promise<AssessmentOptions>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
