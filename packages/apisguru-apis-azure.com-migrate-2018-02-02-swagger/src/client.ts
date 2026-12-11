/**
 * Zero-dependency TypeScript SDK for the Azure Migrate REST API.
 * Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import {
  FORBIDDEN_KEYS,
  assertSafePayload,
  dropUnsafeKeys,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeQueryValue,
} from "./security";

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type QueryValue = string | number | boolean | null | undefined;
export type PathValue = string | number | boolean;

export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

export interface OperationResultList {
  readonly value?: readonly Operation[];
}

export interface VmFamily {
  readonly category?: readonly string[];
  readonly familyName?: string;
  readonly targetLocations?: readonly string[];
}

export interface AssessmentOptionsResultList {
  readonly reservedInstanceVmFamilies?: readonly string[];
  readonly vmFamilies?: readonly VmFamily[];
}

export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

export interface CloudError {
  readonly error?: CloudErrorBody;
}

export interface ProjectProperties {
  readonly createdTimestamp?: string;
  readonly customerWorkspaceId?: string;
  readonly customerWorkspaceLocation?: string;
  readonly discoveryStatus?: string;
  readonly lastAssessmentTimestamp?: string | null;
  readonly lastDiscoverySessionId?: string;
  readonly lastDiscoveryTimestamp?: string | null;
  readonly numberOfAssessments?: number;
  readonly numberOfGroups?: number;
  readonly numberOfMachines?: number;
  readonly provisioningState?: string;
  readonly updatedTimestamp?: string;
}

export interface Project {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ProjectProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

export interface ProjectResultList {
  readonly value?: readonly Project[];
}

export interface ProjectKey {
  readonly workspaceId?: string;
  readonly workspaceKey?: string;
}

export interface GroupProperties {
  readonly assessments?: readonly string[];
  readonly createdTimestamp?: string;
  readonly machines?: readonly string[];
  readonly updatedTimestamp?: string;
}

export interface Group {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: GroupProperties;
  readonly type?: string;
}

export interface GroupResultList {
  readonly value?: readonly Group[];
}

export interface AssessmentProperties {
  readonly azureHybridUseBenefit?: string;
  readonly azureLocation?: string;
  readonly azureOfferCode?: string;
  readonly azurePricingTier?: string;
  readonly azureStorageRedundancy?: string;
  readonly confidenceRatingInPercentage?: number | null;
  readonly createdTimestamp?: string;
  readonly currency?: string;
  readonly discountPercentage?: number;
  readonly monthlyBandwidthCost?: number;
  readonly monthlyComputeCost?: number;
  readonly monthlyStorageCost?: number;
  readonly numberOfMachines?: number;
  readonly percentile?: string;
  readonly pricesTimestamp?: string;
  readonly scalingFactor?: number;
  readonly sizingCriterion?: string;
  readonly stage?: string;
  readonly status?: string;
  readonly timeRange?: string;
  readonly updatedTimestamp?: string;
}

export interface Assessment {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessmentProperties;
  readonly type?: string;
}

export interface AssessmentResultList {
  readonly value?: readonly Assessment[];
}

export interface Disk {
  readonly gigabytesAllocated?: number;
  readonly gigabytesConsumed?: number;
}

export interface NetworkAdapter {
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
}

export interface MachineProperties {
  readonly bootType?: string;
  readonly createdTimestamp?: string;
  readonly datacenterContainer?: string;
  readonly datacenterMachineId?: string;
  readonly datacenterManagementServer?: string;
  readonly datacenterManagementServerId?: string;
  readonly description?: string;
  readonly discoveredTimestamp?: string;
  readonly disks?: Record<string, Disk>;
  readonly displayName?: string;
  readonly groups?: readonly string[];
  readonly megabytesOfMemory?: number;
  readonly networkAdapters?: Record<string, NetworkAdapter>;
  readonly numberOfCores?: number;
  readonly operatingSystem?: string;
  readonly updatedTimestamp?: string;
}

export interface Machine {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: MachineProperties;
  readonly type?: string;
}

export interface MachineResultList {
  readonly value?: readonly Machine[];
}

export interface AssessedDisk {
  readonly gigabytesConsumed?: number;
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
  readonly suitabilityExplanation?: string;
}

export interface AssessedNetworkAdapter {
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
  readonly megabytesPerSecondReceived?: number;
  readonly megabytesPerSecondTransmitted?: number;
  readonly monthlyBandwidthCosts?: number;
  readonly netGigabytesTransmittedPerMonth?: number;
  readonly suitability?: string;
  readonly suitabilityExplanation?: string;
}

export interface AssessedMachineProperties {
  readonly bootType?: string;
  readonly createdTimestamp?: string;
  readonly datacenterContainer?: string;
  readonly datacenterMachineId?: string;
  readonly datacenterManagementServer?: string;
  readonly datacenterManagementServerId?: string;
  readonly description?: string;
  readonly discoveredTimestamp?: string;
  readonly disks?: Record<string, AssessedDisk>;
  readonly displayName?: string;
  readonly groups?: readonly string[];
  readonly megabytesOfMemory?: number;
  readonly megabytesOfMemoryForRecommendedSize?: number;
  readonly monthlyBandwidthCost?: number;
  readonly monthlyComputeCostForRecommendedSize?: number;
  readonly monthlyStorageCost?: number;
  readonly networkAdapters?: Record<string, AssessedNetworkAdapter>;
  readonly numberOfCores?: number;
  readonly numberOfCoresForRecommendedSize?: number;
  readonly operatingSystem?: string;
  readonly percentageCoresUtilization?: number;
  readonly percentageMemoryUtilization?: number;
  readonly recommendedSize?: string;
  readonly suitability?: string;
  readonly suitabilityExplanation?: string;
  readonly updatedTimestamp?: string;
}

export interface AssessedMachine {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessedMachineProperties;
  readonly type?: string;
}

export interface AssessedMachineResultList {
  readonly value?: readonly AssessedMachine[];
}

export interface DownloadUrl {
  readonly assessmentReportUrl?: string;
  readonly expirationTime?: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly acceptLanguage?: string;
}

export interface SubscriptionParams {
  readonly subscriptionId?: string;
}

export interface LocationParams extends SubscriptionParams {
  readonly locationName: string;
}

export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

export interface ProjectParams extends ResourceGroupParams {
  readonly projectName: string;
}

export interface GroupParams extends ProjectParams {
  readonly groupName: string;
}

export interface AssessmentParams extends GroupParams {
  readonly assessmentName: string;
}

export interface AssessedMachineParams extends AssessmentParams {
  readonly assessedMachineName: string;
}

export interface MachineParams extends ProjectParams {
  readonly machineName: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-02-02";
const RETRYABLE = new Set([429, 502, 503, 504]);
const SUBSCRIPTION_PROVIDER = "/subscriptions/{subscriptionId}/providers/Microsoft.Migrate";
const PROJECTS_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects";
const PROJECT_ARM =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}";
const OPERATIONS = "/providers/Microsoft.Migrate/operations";
const PROJECT = `${PROJECTS_COLLECTION}/{projectName}`;
const GROUP = `${PROJECT_ARM}/groups/{groupName}`;
const ASSESSMENT = `${GROUP}/assessments/{assessmentName}`;
const LOCATION = `${SUBSCRIPTION_PROVIDER}/locations/{locationName}`;

type Row = readonly [method: string, path: string, operationId: string];

const ROWS: readonly Row[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", `${LOCATION}/assessmentOptions`, "AssessmentOptions_Get"],
  ["POST", `${LOCATION}/checkNameAvailability`, "Location_CheckNameAvailability"],
  ["GET", `${SUBSCRIPTION_PROVIDER}/projects`, "Projects_ListBySubscription"],
  ["GET", `${PROJECT_ARM}/assessments`, "Assessments_ListByProject"],
  ["GET", `${PROJECT_ARM}/groups`, "Groups_ListByProject"],
  ["DELETE", GROUP, "Groups_Delete"],
  ["GET", GROUP, "Groups_Get"],
  ["PUT", GROUP, "Groups_Create"],
  ["GET", `${GROUP}/assessments`, "Assessments_ListByGroup"],
  ["DELETE", ASSESSMENT, "Assessments_Delete"],
  ["GET", ASSESSMENT, "Assessments_Get"],
  ["PUT", ASSESSMENT, "Assessments_Create"],
  ["GET", `${ASSESSMENT}/assessedMachines`, "AssessedMachines_ListByAssessment"],
  ["GET", `${ASSESSMENT}/assessedMachines/{assessedMachineName}`, "AssessedMachines_Get"],
  ["POST", `${ASSESSMENT}/downloadUrl`, "Assessments_GetReportDownloadUrl"],
  ["GET", `${PROJECT_ARM}/machines`, "Machines_ListByProject"],
  ["GET", `${PROJECT_ARM}/machines/{machineName}`, "Machines_Get"],
  ["GET", PROJECTS_COLLECTION, "Projects_ListByResourceGroup"],
  ["DELETE", PROJECT, "Projects_Delete"],
  ["GET", PROJECT, "Projects_Get"],
  ["PATCH", PROJECT, "Projects_Update"],
  ["PUT", PROJECT, "Projects_Create"],
  ["POST", `${PROJECT}/keys`, "Projects_GetKeys"],
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

type Params = Record<string, PathValue | undefined>;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function parse(text: string): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly opts: ClientOptions;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.opts = options;
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  buildUrl(template: string, params: object = {}, query: Record<string, QueryValue> = {}): URL {
    const values = params as Params;
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const path = template.replace(/\{([^}]+)\}/g, (_m, key: string) => {
      const value = values[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (value == null || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value != null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  listOperations(o: RequestOptions = {}): Promise<OperationResultList> {
    return this.send("GET", OPERATIONS, {}, o);
  }

  getAssessmentOptions(p: LocationParams, o: RequestOptions = {}): Promise<AssessmentOptionsResultList> {
    return this.send("GET", `${LOCATION}/assessmentOptions`, p, o);
  }

  checkNameAvailability(
    p: LocationParams,
    body: CheckNameAvailabilityParameters,
    o: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send("POST", `${LOCATION}/checkNameAvailability`, p, o, body);
  }

  listProjectsBySubscription(p: SubscriptionParams = {}, o: RequestOptions = {}): Promise<ProjectResultList> {
    return this.send("GET", `${SUBSCRIPTION_PROVIDER}/projects`, p, o);
  }

  listAssessmentsByProject(p: ProjectParams, o: RequestOptions = {}): Promise<AssessmentResultList> {
    return this.send("GET", `${PROJECT_ARM}/assessments`, p, o);
  }

  listGroupsByProject(p: ProjectParams, o: RequestOptions = {}): Promise<GroupResultList> {
    return this.send("GET", `${PROJECT_ARM}/groups`, p, o);
  }

  deleteGroup(p: GroupParams, o: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", GROUP, p, o);
  }

  getGroup(p: GroupParams, o: RequestOptions = {}): Promise<Group> {
    return this.send("GET", GROUP, p, o);
  }

  createGroup(p: GroupParams, body: Group, o: RequestOptions = {}): Promise<Group> {
    return this.send("PUT", GROUP, p, o, body);
  }

  listAssessmentsByGroup(p: GroupParams, o: RequestOptions = {}): Promise<AssessmentResultList> {
    return this.send("GET", `${GROUP}/assessments`, p, o);
  }

  deleteAssessment(p: AssessmentParams, o: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", ASSESSMENT, p, o);
  }

  getAssessment(p: AssessmentParams, o: RequestOptions = {}): Promise<Assessment> {
    return this.send("GET", ASSESSMENT, p, o);
  }

  createAssessment(p: AssessmentParams, body: Assessment, o: RequestOptions = {}): Promise<Assessment> {
    return this.send("PUT", ASSESSMENT, p, o, body);
  }

  listAssessedMachines(p: AssessmentParams, o: RequestOptions = {}): Promise<AssessedMachineResultList> {
    return this.send("GET", `${ASSESSMENT}/assessedMachines`, p, o);
  }

  getAssessedMachine(p: AssessedMachineParams, o: RequestOptions = {}): Promise<AssessedMachine> {
    return this.send("GET", `${ASSESSMENT}/assessedMachines/{assessedMachineName}`, p, o);
  }

  getReportDownloadUrl(p: AssessmentParams, o: RequestOptions = {}): Promise<DownloadUrl> {
    return this.send("POST", `${ASSESSMENT}/downloadUrl`, p, o);
  }

  listMachinesByProject(p: ProjectParams, o: RequestOptions = {}): Promise<MachineResultList> {
    return this.send("GET", `${PROJECT_ARM}/machines`, p, o);
  }

  getMachine(p: MachineParams, o: RequestOptions = {}): Promise<Machine> {
    return this.send("GET", `${PROJECT_ARM}/machines/{machineName}`, p, o);
  }

  listProjectsByResourceGroup(p: ResourceGroupParams, o: RequestOptions = {}): Promise<ProjectResultList> {
    return this.send("GET", PROJECTS_COLLECTION, p, o);
  }

  deleteProject(p: ProjectParams, o: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", PROJECT, p, o);
  }

  getProject(p: ProjectParams, o: RequestOptions = {}): Promise<Project> {
    return this.send("GET", PROJECT, p, o);
  }

  updateProject(p: ProjectParams, body: Project, o: RequestOptions = {}): Promise<Project> {
    return this.send("PATCH", PROJECT, p, o, body);
  }

  createProject(p: ProjectParams, body: Project, o: RequestOptions = {}): Promise<Project> {
    return this.send("PUT", PROJECT, p, o, body);
  }

  getProjectKeys(p: ProjectParams, o: RequestOptions = {}): Promise<ProjectKey> {
    return this.send("POST", `${PROJECT}/keys`, p, o);
  }

  private async send<T>(method: string, template: string, params: object, o: RequestOptions, body?: unknown): Promise<T> {
    const { maxRetries = 2, baseDelayMs = 50, timeoutMs = 15000, headers: extra } = this.opts;
    const url = this.buildUrl(template, params, {
      "api-version": o.apiVersion ?? this.opts.apiVersion ?? API_VERSION,
    });
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const issued = this.opts.accessToken;
    const token = typeof issued === "function" ? await issued() : issued;
    const signal = o.signal;

    for (let n = 0; ; n++) {
      const controller = new AbortController();
      const abort = (): void => controller.abort();
      const timer = setTimeout(abort, timeoutMs);
      signal?.addEventListener("abort", abort, { once: true });
      try {
        const headers: Record<string, string> = { Accept: "application/json" };
        for (const [key, value] of Object.entries(extra ?? {})) {
          if (FORBIDDEN_KEYS.has(key)) {
            throw new Error(`Forbidden header name: ${key}`);
          }
          headers[key] = sanitizeHeaderValue(value);
        }
        if (o.acceptLanguage) {
          headers["Accept-Language"] = sanitizeHeaderValue(o.acceptLanguage);
        }
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
        }
        if (token) {
          headers.Authorization = sanitizeHeaderValue(`Bearer ${token}`);
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          const parsed = parse(text);
          if (parsed === text) {
            throw new ApiError("Malformed JSON response", response.status);
          }
          return dropUnsafeKeys(parsed) as T;
        }
        if (RETRYABLE.has(response.status) && n < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (n + 1));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${template}`, token),
          response.status,
          dropUnsafeKeys(parse(text))
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (n >= maxRetries) {
          throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed", token));
        }
        await sleep(baseDelayMs * (n + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
      }
    }
  }
}

export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
