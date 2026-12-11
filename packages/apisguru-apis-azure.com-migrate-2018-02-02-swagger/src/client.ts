/**
 * Zero-dependency TypeScript SDK for the Azure Migrate REST API
 * (`apisguru-apis-azure.com-migrate-2018-02-02-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PROVIDER = "/subscriptions/{subscriptionId}/providers/Microsoft.Migrate";
const PROJECTS_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects";
const PROJECT = `${PROJECTS_COLLECTION}/{projectName}`;
const PROJECT_ARM =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}";
const GROUP = `${PROJECT_ARM}/groups/{groupName}`;
const ASSESSMENT = `${GROUP}/assessments/{assessmentName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Migrate/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: `${SUBSCRIPTION_PROVIDER}/locations/{locationName}/assessmentOptions`,
    operationId: "AssessmentOptions_Get",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PROVIDER}/locations/{locationName}/checkNameAvailability`,
    operationId: "Location_CheckNameAvailability",
  },
  { method: "GET", path: `${SUBSCRIPTION_PROVIDER}/projects`, operationId: "Projects_ListBySubscription" },
  { method: "GET", path: `${PROJECT_ARM}/assessments`, operationId: "Assessments_ListByProject" },
  { method: "GET", path: `${PROJECT_ARM}/groups`, operationId: "Groups_ListByProject" },
  { method: "DELETE", path: GROUP, operationId: "Groups_Delete" },
  { method: "GET", path: GROUP, operationId: "Groups_Get" },
  { method: "PUT", path: GROUP, operationId: "Groups_Create" },
  { method: "GET", path: `${GROUP}/assessments`, operationId: "Assessments_ListByGroup" },
  { method: "DELETE", path: ASSESSMENT, operationId: "Assessments_Delete" },
  { method: "GET", path: ASSESSMENT, operationId: "Assessments_Get" },
  { method: "PUT", path: ASSESSMENT, operationId: "Assessments_Create" },
  { method: "GET", path: `${ASSESSMENT}/assessedMachines`, operationId: "AssessedMachines_ListByAssessment" },
  {
    method: "GET",
    path: `${ASSESSMENT}/assessedMachines/{assessedMachineName}`,
    operationId: "AssessedMachines_Get",
  },
  { method: "POST", path: `${ASSESSMENT}/downloadUrl`, operationId: "Assessments_GetReportDownloadUrl" },
  { method: "GET", path: `${PROJECT_ARM}/machines`, operationId: "Machines_ListByProject" },
  { method: "GET", path: `${PROJECT_ARM}/machines/{machineName}`, operationId: "Machines_Get" },
  { method: "GET", path: PROJECTS_COLLECTION, operationId: "Projects_ListByResourceGroup" },
  { method: "DELETE", path: PROJECT, operationId: "Projects_Delete" },
  { method: "GET", path: PROJECT, operationId: "Projects_Get" },
  { method: "PATCH", path: PROJECT, operationId: "Projects_Update" },
  { method: "PUT", path: PROJECT, operationId: "Projects_Create" },
  { method: "POST", path: `${PROJECT}/keys`, operationId: "Projects_GetKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Displayable properties of a REST operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A REST API operation supported by the Microsoft.Migrate provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** List of API operations. */
export interface OperationResultList {
  readonly value?: readonly Operation[];
}

/** VM family name, targeted Azure locations and category of the family. */
export interface VmFamily {
  readonly category?: readonly string[];
  readonly familyName?: string;
  readonly targetLocations?: readonly string[];
}

/** List of assessment options. */
export interface AssessmentOptionsResultList {
  readonly reservedInstanceVmFamilies?: readonly string[];
  readonly vmFamilies?: readonly VmFamily[];
}

/** Parameters for a check name availability request. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** An error body from the Azure Migrate service. */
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

/** Azure Migrate project. */
export interface Project {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ProjectProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of projects. */
export interface ProjectResultList {
  readonly value?: readonly Project[];
}

/** ID and key for a migration project. */
export interface ProjectKey {
  readonly workspaceId?: string;
  readonly workspaceKey?: string;
}

/** Properties of a group resource. */
export interface GroupProperties {
  readonly assessments?: readonly string[];
  readonly createdTimestamp?: string;
  readonly machines?: readonly string[];
  readonly updatedTimestamp?: string;
}

/** A group created in a migration project. */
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

/** Properties of an assessment. */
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

/** An assessment created for a group in a migration project. */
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

/** A disk discovered on a machine. */
export interface Disk {
  readonly gigabytesAllocated?: number;
  readonly gigabytesConsumed?: number;
}

/** A network adapter discovered on a machine. */
export interface NetworkAdapter {
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
}

/** Properties of a machine. */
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
  readonly value?: readonly Machine[];
}

/** A disk assessed for an assessment. */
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

/** A network adapter assessed for an assessment. */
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

/** Properties of an assessed machine. */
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
  readonly value?: readonly AssessedMachine[];
}

/** Download URL for an assessment report. */
export interface DownloadUrl {
  readonly assessmentReportUrl?: string;
  readonly expirationTime?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Subscription id used when a call does not provide one. */
  subscriptionId?: string;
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

/** Parameters addressing a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId?: string;
}

/** Parameters addressing a subscription location. */
export interface LocationParams extends SubscriptionParams {
  readonly locationName: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters addressing a project. */
export interface ProjectParams extends ResourceGroupParams {
  readonly projectName: string;
}

/** Parameters addressing a group. */
export interface GroupParams extends ProjectParams {
  readonly groupName: string;
}

/** Parameters addressing an assessment. */
export interface AssessmentParams extends GroupParams {
  readonly assessmentName: string;
}

/** Parameters addressing an assessed machine. */
export interface AssessedMachineParams extends AssessmentParams {
  readonly assessedMachineName: string;
}

/** Parameters addressing a machine. */
export interface MachineParams extends ProjectParams {
  readonly machineName: string;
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
const DEFAULT_API_VERSION = "2018-02-02";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function tryParse(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Migrate REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const projects = await client.listProjectsBySubscription({});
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
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const fallback = key === "subscriptionId" ? this.subscriptionId : undefined;
      const value = pathParams[key] ?? fallback;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Migrate/operations` — operations supported by the provider. */
  async listOperations(options: RequestOptions = {}): Promise<OperationResultList> {
    return await this.send<OperationResultList>(
      "GET",
      "/providers/Microsoft.Migrate/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../locations/{locationName}/assessmentOptions` — available assessment options. */
  async getAssessmentOptions(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<AssessmentOptionsResultList> {
    return await this.send<AssessmentOptionsResultList>(
      "GET",
      `${SUBSCRIPTION_PROVIDER}/locations/{locationName}/assessmentOptions`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — is the project name free. */
  async checkNameAvailability(
    params: LocationParams,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return await this.send<CheckNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTION_PROVIDER}/locations/{locationName}/checkNameAvailability`,
      { ...params },
      body,
      options
    );
  }

  /** `GET .../projects` — all projects in the subscription. */
  async listProjectsBySubscription(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ProjectResultList> {
    return await this.send<ProjectResultList>(
      "GET",
      `${SUBSCRIPTION_PROVIDER}/projects`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../projects/{projectName}/assessments` — assessments of a project. */
  async listAssessmentsByProject(
    params: ProjectParams,
    options: RequestOptions = {}
  ): Promise<AssessmentResultList> {
    return await this.send<AssessmentResultList>(
      "GET",
      `${PROJECT_ARM}/assessments`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../projects/{projectName}/groups` — groups of a project. */
  async listGroupsByProject(params: ProjectParams, options: RequestOptions = {}): Promise<GroupResultList> {
    return await this.send<GroupResultList>("GET", `${PROJECT_ARM}/groups`, { ...params }, undefined, options);
  }

  /** `DELETE .../groups/{groupName}` — remove a group from a project. */
  async deleteGroup(params: GroupParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", GROUP, { ...params }, undefined, options);
  }

  /** `GET .../groups/{groupName}` — one group. */
  async getGroup(params: GroupParams, options: RequestOptions = {}): Promise<Group> {
    return await this.send<Group>("GET", GROUP, { ...params }, undefined, options);
  }

  /** `PUT .../groups/{groupName}` — create or update a group. */
  async createGroup(params: GroupParams, body: Group, options: RequestOptions = {}): Promise<Group> {
    return await this.send<Group>("PUT", GROUP, { ...params }, body, options);
  }

  /** `GET .../groups/{groupName}/assessments` — assessments of a group. */
  async listAssessmentsByGroup(
    params: GroupParams,
    options: RequestOptions = {}
  ): Promise<AssessmentResultList> {
    return await this.send<AssessmentResultList>(
      "GET",
      `${GROUP}/assessments`,
      { ...params },
      undefined,
      options
    );
  }

  /** `DELETE .../assessments/{assessmentName}` — remove an assessment. */
  async deleteAssessment(params: AssessmentParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", ASSESSMENT, { ...params }, undefined, options);
  }

  /** `GET .../assessments/{assessmentName}` — one assessment. */
  async getAssessment(params: AssessmentParams, options: RequestOptions = {}): Promise<Assessment> {
    return await this.send<Assessment>("GET", ASSESSMENT, { ...params }, undefined, options);
  }

  /** `PUT .../assessments/{assessmentName}` — create or update an assessment. */
  async createAssessment(
    params: AssessmentParams,
    body: Assessment,
    options: RequestOptions = {}
  ): Promise<Assessment> {
    return await this.send<Assessment>("PUT", ASSESSMENT, { ...params }, body, options);
  }

  /** `GET .../assessments/{assessmentName}/assessedMachines` — machines of an assessment. */
  async listAssessedMachines(
    params: AssessmentParams,
    options: RequestOptions = {}
  ): Promise<AssessedMachineResultList> {
    return await this.send<AssessedMachineResultList>(
      "GET",
      `${ASSESSMENT}/assessedMachines`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../assessedMachines/{assessedMachineName}` — one assessed machine. */
  async getAssessedMachine(
    params: AssessedMachineParams,
    options: RequestOptions = {}
  ): Promise<AssessedMachine> {
    return await this.send<AssessedMachine>(
      "GET",
      `${ASSESSMENT}/assessedMachines/{assessedMachineName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../assessments/{assessmentName}/downloadUrl` — report download URL. */
  async getReportDownloadUrl(params: AssessmentParams, options: RequestOptions = {}): Promise<DownloadUrl> {
    return await this.send<DownloadUrl>("POST", `${ASSESSMENT}/downloadUrl`, { ...params }, undefined, options);
  }

  /** `GET .../projects/{projectName}/machines` — machines of a project. */
  async listMachinesByProject(params: ProjectParams, options: RequestOptions = {}): Promise<MachineResultList> {
    return await this.send<MachineResultList>(
      "GET",
      `${PROJECT_ARM}/machines`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../projects/{projectName}/machines/{machineName}` — one machine. */
  async getMachine(params: MachineParams, options: RequestOptions = {}): Promise<Machine> {
    return await this.send<Machine>(
      "GET",
      `${PROJECT_ARM}/machines/{machineName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../resourcegroups/{resourceGroupName}/.../projects` — projects of a resource group. */
  async listProjectsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProjectResultList> {
    return await this.send<ProjectResultList>("GET", PROJECTS_COLLECTION, { ...params }, undefined, options);
  }

  /** `DELETE .../projects/{projectName}` — delete a project. */
  async deleteProject(params: ProjectParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", PROJECT, { ...params }, undefined, options);
  }

  /** `GET .../projects/{projectName}` — one project. */
  async getProject(params: ProjectParams, options: RequestOptions = {}): Promise<Project> {
    return await this.send<Project>("GET", PROJECT, { ...params }, undefined, options);
  }

  /** `PATCH .../projects/{projectName}` — partial update of a project. */
  async updateProject(params: ProjectParams, body: Project, options: RequestOptions = {}): Promise<Project> {
    return await this.send<Project>("PATCH", PROJECT, { ...params }, body, options);
  }

  /** `PUT .../projects/{projectName}` — create or update a project. */
  async createProject(params: ProjectParams, body: Project, options: RequestOptions = {}): Promise<Project> {
    return await this.send<Project>("PUT", PROJECT, { ...params }, body, options);
  }

  /** `POST .../projects/{projectName}/keys` — shared workspace id and key. */
  async getProjectKeys(params: ProjectParams, options: RequestOptions = {}): Promise<ProjectKey> {
    return await this.send<ProjectKey>("POST", `${PROJECT}/keys`, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.resolveToken();

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (FORBIDDEN_KEYS.has(key)) {
            throw new Error(`Forbidden header name: ${key}`);
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (options.acceptLanguage) {
          headers.set("Accept-Language", sanitizeHeaderValue(options.acceptLanguage));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          const parsed = tryParse(text);
          if (parsed === text) {
            throw new ApiError("Malformed JSON response", response.status, undefined);
          }
          return dropUnsafeKeys(parsed) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, token),
          response.status,
          dropUnsafeKeys(tryParse(text))
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          if (error instanceof ApiError) {
            throw new ApiError(redactSecrets(error.message, token), error.status, error.body);
          }
          const message = error instanceof Error ? error.message : "Request failed";
          throw new Error(redactSecrets(message, token));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
