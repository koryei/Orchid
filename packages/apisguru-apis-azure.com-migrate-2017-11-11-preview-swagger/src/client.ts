/**
 * Zero-dependency TypeScript SDK for Azure Migrate (`2017-11-11-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath, sanitizeHeaderValue } from "./_fill";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const RESOURCE_GROUP_LOWER = `${SUBSCRIPTION}/resourcegroups/{resourceGroupName}`;
const PROJECTS = `${RESOURCE_GROUP}/providers/Microsoft.Migrate/projects`;
const PROJECTS_LOWER = `${RESOURCE_GROUP_LOWER}/providers/Microsoft.Migrate/projects`;
const PROJECT = `${PROJECTS}/{projectName}`;
const PROJECT_LOWER = `${PROJECTS_LOWER}/{projectName}`;
const PROJECT_ASSESSMENTS = `${PROJECT}/assessments`;
const GROUPS = `${PROJECT}/groups`;
const GROUP = `${GROUPS}/{groupName}`;
const GROUP_ASSESSMENTS = `${GROUP}/assessments`;
const ASSESSMENT = `${GROUP_ASSESSMENTS}/{assessmentName}`;
const MACHINES = `${PROJECT}/machines`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Migrate/operations", operationId: "Operations_List" },
  { method: "GET", path: PROJECT_ASSESSMENTS, operationId: "Assessments_ListByProject" },
  { method: "GET", path: GROUPS, operationId: "Groups_ListByProject" },
  { method: "DELETE", path: GROUP, operationId: "Groups_Delete" },
  { method: "GET", path: GROUP, operationId: "Groups_Get" },
  { method: "PUT", path: GROUP, operationId: "Groups_Create" },
  { method: "GET", path: GROUP_ASSESSMENTS, operationId: "Assessments_ListByGroup" },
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
  { method: "GET", path: MACHINES, operationId: "Machines_ListByProject" },
  { method: "GET", path: `${MACHINES}/{machineName}`, operationId: "Machines_Get" },
  { method: "GET", path: PROJECTS_LOWER, operationId: "Projects_List" },
  { method: "DELETE", path: PROJECT_LOWER, operationId: "Projects_Delete" },
  { method: "GET", path: PROJECT_LOWER, operationId: "Projects_Get" },
  { method: "PATCH", path: PROJECT_LOWER, operationId: "Projects_Update" },
  { method: "PUT", path: PROJECT_LOWER, operationId: "Projects_Create" },
  { method: "POST", path: `${PROJECT_LOWER}/keys`, operationId: "Projects_GetKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Default `api-version` query value (default `2017-11-11-preview`). */
  apiVersion?: string;
  /** Default `Accept-Language` header value. */
  acceptLanguage?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
  /** Overrides `api-version` for this call. */
  apiVersion?: string;
  /** Overrides `Accept-Language` for this call. */
  acceptLanguage?: string;
}

/** Parameters identifying a subscription scoped resource group. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Parameters identifying a migration project. */
export interface ProjectParams extends ResourceGroupParams {
  projectName: string;
}

/** Parameters identifying a group inside a project. */
export interface GroupParams extends ProjectParams {
  groupName: string;
}

/** Parameters identifying an assessment inside a group. */
export interface AssessmentParams extends GroupParams {
  assessmentName: string;
}

/** Parameters identifying an assessed machine inside an assessment. */
export interface AssessedMachineParams extends AssessmentParams {
  assessedMachineName: string;
}

/** Parameters identifying a machine inside a project. */
export interface MachineParams extends ProjectParams {
  machineName: string;
}

/** Displayable properties of an operation. */
export interface OperationDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

/** A REST API operation supported by the provider. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
  origin?: string;
}

/** List of API operations. */
export interface OperationResultList {
  value?: Operation[];
}

/** Properties of a group resource. */
export interface GroupProperties {
  machines: string[];
  assessments?: string[];
  createdTimestamp?: string;
  updatedTimestamp?: string;
}

/** A group created in a migration project. */
export interface Group {
  properties: GroupProperties;
  eTag?: string;
  id?: string;
  name?: string;
  type?: string;
}

/** Properties of an assessment. */
export interface AssessmentProperties {
  stage: string;
  azureOfferCode: string;
  timeRange: string;
  percentile: string;
  azureLocation: string;
  azureStorageRedundancy: string;
  scalingFactor: number;
  azurePricingTier: string;
  currency: string;
  azureHybridUseBenefit: string;
  discountPercentage: number;
  monthlyBandwidthCost?: number;
  monthlyComputeCost?: number;
  monthlyStorageCost?: number;
  numberOfMachines?: number;
  status?: string;
  createdTimestamp?: string;
  updatedTimestamp?: string;
  pricesTimestamp?: string;
}

/** An assessment created for a group in the migration project. */
export interface Assessment {
  properties: AssessmentProperties;
  eTag?: string;
  id?: string;
  name?: string;
  type?: string;
}

/** Properties of a project. */
export interface ProjectProperties {
  createdTimestamp?: string;
  updatedTimestamp?: string;
  discoveryStatus?: string;
  customerWorkspaceId?: string;
  provisioningState?: string;
  numberOfGroups?: number;
  numberOfAssessments?: number;
  numberOfMachines?: number;
}

/** Azure Migrate project. */
export interface Project {
  properties?: ProjectProperties;
  eTag?: string;
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** A network adapter discovered on a machine. */
export interface NetworkAdapter {
  ipAddresses?: string[];
  macAddress?: string;
}

/** A disk discovered on a machine. */
export interface Disk {
  gigabytesAllocated?: number;
  gigabytesConsumed?: number;
}

/** Properties of a machine. */
export interface MachineProperties {
  bootType?: string;
  createdTimestamp?: string;
  updatedTimestamp?: string;
  discoveredTimestamp?: string;
  datacenterContainer?: string;
  datacenterMachineId?: string;
  datacenterManagementServer?: string;
  datacenterManagementServerId?: string;
  description?: string;
  displayName?: string;
  groups?: string[];
  megabytesOfMemory?: number;
  numberOfCores?: number;
  operatingSystem?: string;
  disks?: Record<string, Disk>;
  networkAdapters?: Record<string, NetworkAdapter>;
}

/** A machine in a migration project. */
export interface Machine {
  eTag?: string;
  id?: string;
  name?: string;
  type?: string;
  properties?: MachineProperties;
}

/** Properties of an assessed machine. */
export interface AssessedMachineProperties {
  bootType?: string;
  displayName?: string;
  operatingSystem?: string;
  megabytesOfMemory?: number;
  numberOfCores?: number;
  recommendedSize?: string;
  suitability?: string;
  suitabilityExplanation?: string;
  percentageCoresUtilization?: number;
  percentageMemoryUtilization?: number;
  createdTimestamp?: string;
  updatedTimestamp?: string;
}

/** A machine evaluated as part of an assessment. */
export interface AssessedMachine {
  eTag?: string;
  id?: string;
  name?: string;
  type?: string;
  properties?: AssessedMachineProperties;
}

/** Download URL for an assessment report. */
export interface DownloadUrl {
  assessmentReportUrl?: string;
  expirationTime?: string;
}

/** ID and key for a migration project. */
export interface ProjectKey {
  workspaceId?: string;
  workspaceKey?: string;
}

/** List envelope used by paged collection responses. */
export interface ResultList<T> {
  value?: T[];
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
const DEFAULT_API_VERSION = "2017-11-11-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for Azure Migrate.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const projects = await client.projectsList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly acceptLanguage: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.acceptLanguage = options.acceptLanguage;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Migrate/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationResultList> {
    return this.send("GET", "/providers/Microsoft.Migrate/operations", {}, undefined, options);
  }

  /** `GET .../projects/{projectName}/assessments` */
  async assessmentsListByProject(
    params: ProjectParams,
    options: RequestOptions = {}
  ): Promise<ResultList<Assessment>> {
    return this.send("GET", PROJECT_ASSESSMENTS, params, undefined, options);
  }

  /** `GET .../projects/{projectName}/groups` */
  async groupsListByProject(params: ProjectParams, options: RequestOptions = {}): Promise<ResultList<Group>> {
    return this.send("GET", GROUPS, params, undefined, options);
  }

  /** `DELETE .../projects/{projectName}/groups/{groupName}` */
  async groupsDelete(params: GroupParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", GROUP, params, undefined, options);
  }

  /** `GET .../projects/{projectName}/groups/{groupName}` */
  async groupsGet(params: GroupParams, options: RequestOptions = {}): Promise<Group> {
    return this.send("GET", GROUP, params, undefined, options);
  }

  /** `PUT .../projects/{projectName}/groups/{groupName}` */
  async groupsCreate(params: GroupParams, body: Group, options: RequestOptions = {}): Promise<Group> {
    return this.send("PUT", GROUP, params, body, options);
  }

  /** `GET .../groups/{groupName}/assessments` */
  async assessmentsListByGroup(
    params: GroupParams,
    options: RequestOptions = {}
  ): Promise<ResultList<Assessment>> {
    return this.send("GET", GROUP_ASSESSMENTS, params, undefined, options);
  }

  /** `DELETE .../assessments/{assessmentName}` */
  async assessmentsDelete(params: AssessmentParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", ASSESSMENT, params, undefined, options);
  }

  /** `GET .../assessments/{assessmentName}` */
  async assessmentsGet(params: AssessmentParams, options: RequestOptions = {}): Promise<Assessment> {
    return this.send("GET", ASSESSMENT, params, undefined, options);
  }

  /** `PUT .../assessments/{assessmentName}` */
  async assessmentsCreate(
    params: AssessmentParams,
    body: Assessment,
    options: RequestOptions = {}
  ): Promise<Assessment> {
    return this.send("PUT", ASSESSMENT, params, body, options);
  }

  /** `GET .../assessments/{assessmentName}/assessedMachines` */
  async assessedMachinesListByAssessment(
    params: AssessmentParams,
    options: RequestOptions = {}
  ): Promise<ResultList<AssessedMachine>> {
    return this.send("GET", `${ASSESSMENT}/assessedMachines`, params, undefined, options);
  }

  /** `GET .../assessedMachines/{assessedMachineName}` */
  async assessedMachinesGet(
    params: AssessedMachineParams,
    options: RequestOptions = {}
  ): Promise<AssessedMachine> {
    return this.send(
      "GET",
      `${ASSESSMENT}/assessedMachines/{assessedMachineName}`,
      params,
      undefined,
      options
    );
  }

  /** `POST .../assessments/{assessmentName}/downloadUrl` */
  async assessmentsGetReportDownloadUrl(
    params: AssessmentParams,
    options: RequestOptions = {}
  ): Promise<DownloadUrl> {
    return this.send("POST", `${ASSESSMENT}/downloadUrl`, params, undefined, options);
  }

  /** `GET .../projects/{projectName}/machines` */
  async machinesListByProject(params: ProjectParams, options: RequestOptions = {}): Promise<ResultList<Machine>> {
    return this.send("GET", MACHINES, params, undefined, options);
  }

  /** `GET .../projects/{projectName}/machines/{machineName}` */
  async machinesGet(params: MachineParams, options: RequestOptions = {}): Promise<Machine> {
    return this.send("GET", `${MACHINES}/{machineName}`, params, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects` */
  async projectsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ResultList<Project>> {
    return this.send("GET", PROJECTS_LOWER, params, undefined, options);
  }

  /** `DELETE .../projects/{projectName}` */
  async projectsDelete(params: ProjectParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", PROJECT_LOWER, params, undefined, options);
  }

  /** `GET .../projects/{projectName}` */
  async projectsGet(params: ProjectParams, options: RequestOptions = {}): Promise<Project> {
    return this.send("GET", PROJECT_LOWER, params, undefined, options);
  }

  /** `PATCH .../projects/{projectName}` */
  async projectsUpdate(params: ProjectParams, body: Project, options: RequestOptions = {}): Promise<Project> {
    return this.send("PATCH", PROJECT_LOWER, params, body, options);
  }

  /** `PUT .../projects/{projectName}` */
  async projectsCreate(params: ProjectParams, body: Project, options: RequestOptions = {}): Promise<Project> {
    return this.send("PUT", PROJECT_LOWER, params, body, options);
  }

  /** `POST .../projects/{projectName}/keys` */
  async projectsGetKeys(params: ProjectParams, options: RequestOptions = {}): Promise<ProjectKey> {
    return this.send("POST", `${PROJECT_LOWER}/keys`, params, undefined, options);
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const language = options.acceptLanguage ?? this.acceptLanguage;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (language) {
          headers.set("Accept-Language", sanitizeHeaderValue(language));
        }
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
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
