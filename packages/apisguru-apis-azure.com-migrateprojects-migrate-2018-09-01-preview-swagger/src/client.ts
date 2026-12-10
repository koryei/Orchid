/**
 * Zero-dependency TypeScript SDK for the Azure Migrate Hub REST API
 * (`apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger`).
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}",
    operationId: "MigrateProjects_DeleteMigrateProject",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}",
    operationId: "MigrateProjects_GetMigrateProject",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}",
    operationId: "MigrateProjects_PatchMigrateProject",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}",
    operationId: "MigrateProjects_PutMigrateProject",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databaseInstances",
    operationId: "DatabaseInstances_EnumerateDatabaseInstances",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databaseInstances/{databaseInstanceName}",
    operationId: "DatabaseInstances_GetDatabaseInstance",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databases",
    operationId: "Databases_EnumerateDatabases",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databases/{databaseName}",
    operationId: "Databases_GetDatabase",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/machines",
    operationId: "Machines_EnumerateMachines",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/machines/{machineName}",
    operationId: "Machines_GetMachine",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/migrateEvents",
    operationId: "Events_EnumerateEvents",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/migrateEvents/{eventName}",
    operationId: "Events_DeleteEvent",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/migrateEvents/{eventName}",
    operationId: "Events_GetEvent",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/refreshSummary",
    operationId: "MigrateProjects_RefreshMigrateProjectSummary",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/registerTool",
    operationId: "MigrateProjects_RegisterTool",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions",
    operationId: "Solutions_EnumerateSolutions",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}",
    operationId: "Solutions_DeleteSolution",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}",
    operationId: "Solutions_GetSolution",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}",
    operationId: "Solutions_PatchSolution",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}",
    operationId: "Solutions_PutSolution",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}/cleanupData",
    operationId: "Solutions_CleanupSolutionData",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}/getConfig",
    operationId: "Solutions_GetConfig",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Tool names understood by the migrate project. */
export type ToolName =
  | "ServerDiscovery"
  | "ServerAssessment"
  | "ServerMigration"
  | "Cloudamize"
  | "Turbonomic"
  | "Zerto"
  | "CorentTech"
  | "ServerAssessmentV1"
  | "ServerMigration_Replication"
  | "Carbonite"
  | "DataMigrationAssistant"
  | "DatabaseMigrationService";

/** Goal dimension of a migrate project summary. */
export type Goal = "Servers" | "Databases";

/** State of a summary refresh operation. */
export type RefreshSummaryState = "Started" | "InProgress" | "Completed" | "Failed";

/** Provisioning state of a migrate project. */
export type ProvisioningState = "Accepted" | "Creating" | "Deleting" | "Failed" | "Moving" | "Succeeded";

/** Cleanup state of a solution. */
export type CleanupState = "None" | "Started" | "InProgress" | "Completed" | "Failed";

/** Purpose of a solution. */
export type SolutionPurpose = "Discovery" | "Assessment" | "Migration";

/** Status of a solution. */
export type SolutionStatus = "Inactive" | "Active";

/** A REST API operation supported by the provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: string;
}

/** Displayable properties of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** List of API operations. */
export interface OperationResultList {
  readonly value?: readonly Operation[];
}

/** Summary of a migrate project dimension. */
export interface ProjectSummary {
  readonly extendedSummary?: Record<string, string>;
  readonly instanceType?: string;
  readonly lastSummaryRefreshedTime?: string;
  readonly refreshSummaryState?: RefreshSummaryState;
}

/** Servers project summary. */
export interface ServersProjectSummary extends ProjectSummary {
  readonly assessedCount?: number;
  readonly discoveredCount?: number;
  readonly migratedCount?: number;
  readonly replicatingCount?: number;
  readonly testMigratedCount?: number;
}

/** Databases project summary. */
export interface DatabaseProjectSummary extends ProjectSummary {
  readonly databasesAssessedCount?: number;
  readonly databaseInstancesAssessedCount?: number;
  readonly migrationReadyCount?: number;
}

/** Any project summary instance discriminated by `instanceType`. */
export type AnyProjectSummary = ServersProjectSummary | DatabaseProjectSummary;

/** Properties of a migrate project. */
export interface MigrateProjectProperties {
  readonly lastSummaryRefreshedTime?: string;
  readonly provisioningState?: ProvisioningState;
  readonly refreshSummaryState?: RefreshSummaryState;
  readonly registeredTools?: readonly ToolName[];
  readonly summary?: Record<string, AnyProjectSummary>;
}

/** Migrate project REST resource. */
export interface MigrateProject {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: MigrateProjectProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Solution summary discriminator. */
export interface SolutionSummary {
  readonly instanceType?: string;
}

/** Servers solution summary. */
export interface ServersSolutionSummary extends SolutionSummary {
  readonly assessedCount?: number;
  readonly discoveredCount?: number;
  readonly migratedCount?: number;
  readonly replicatingCount?: number;
  readonly testMigratedCount?: number;
}

/** Databases solution summary. */
export interface DatabasesSolutionSummary extends SolutionSummary {
  readonly databaseInstancesAssessedCount?: number;
  readonly databasesAssessedCount?: number;
  readonly migrationReadyCount?: number;
}

/** Any solution summary instance discriminated by `instanceType`. */
export type AnySolutionSummary = ServersSolutionSummary | DatabasesSolutionSummary;

/** Details reported by a solution. */
export interface SolutionDetails {
  readonly assessmentCount?: number;
  readonly extendedDetails?: Record<string, string>;
  readonly groupCount?: number;
}

/** Properties of a solution. */
export interface SolutionProperties {
  readonly cleanupState?: CleanupState;
  readonly details?: SolutionDetails;
  readonly goal?: Goal;
  readonly purpose?: SolutionPurpose;
  readonly status?: SolutionStatus;
  readonly summary?: AnySolutionSummary;
  readonly tool?: ToolName;
}

/** Solution REST resource. */
export interface Solution {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: SolutionProperties;
  readonly type?: string;
}

/** Collection of solutions. */
export interface SolutionsCollection {
  readonly nextLink?: string;
  readonly value?: readonly Solution[];
}

/** Config of a solution. */
export interface SolutionConfig {
  readonly publisherSasUri?: string;
}

/** Assessment details published by a source. */
export interface AssessmentDetails {
  readonly assessmentId?: string;
  readonly biosId?: string;
  readonly enqueueTime?: string;
  readonly extendedInfo?: Record<string, string>;
  readonly fabricType?: string;
  readonly fqdn?: string;
  readonly ipAddresses?: readonly string[];
  readonly lastUpdatedTime?: string;
  readonly macAddresses?: readonly string[];
  readonly machineId?: string;
  readonly machineManagerId?: string;
  readonly machineName?: string;
  readonly solutionName?: string;
  readonly targetStorageType?: Record<string, string>;
  readonly targetVMLocation?: string;
  readonly targetVMSize?: string;
}

/** Discovery details published by a source. */
export interface DiscoveryDetails {
  readonly biosId?: string;
  readonly enqueueTime?: string;
  readonly extendedInfo?: Record<string, string>;
  readonly fabricType?: string;
  readonly fqdn?: string;
  readonly ipAddresses?: readonly string[];
  readonly lastUpdatedTime?: string;
  readonly macAddresses?: readonly string[];
  readonly machineId?: string;
  readonly machineManagerId?: string;
  readonly machineName?: string;
  readonly osName?: string;
  readonly osType?: string;
  readonly osVersion?: string;
  readonly solutionName?: string;
}

/** Migration details published by a source. */
export interface MigrationDetails {
  readonly biosId?: string;
  readonly enqueueTime?: string;
  readonly extendedInfo?: Record<string, string>;
  readonly fabricType?: string;
  readonly fqdn?: string;
  readonly ipAddresses?: readonly string[];
  readonly lastUpdatedTime?: string;
  readonly macAddresses?: readonly string[];
  readonly machineId?: string;
  readonly machineManagerId?: string;
  readonly machineName?: string;
  readonly migrationPhase?: string;
  readonly migrationTested?: boolean;
  readonly replicationProgressPercentage?: number;
  readonly solutionName?: string;
  readonly targetVMArmId?: string;
}

/** Properties of a machine resource. */
export interface MachineProperties {
  readonly assessmentData?: readonly AssessmentDetails[];
  readonly discoveryData?: readonly DiscoveryDetails[];
  readonly lastUpdatedTime?: string;
  readonly migrationData?: readonly MigrationDetails[];
}

/** Machine REST resource. */
export interface Machine {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: MachineProperties;
  readonly type?: string;
}

/** Collection of machines. */
export interface MachineCollection {
  readonly nextLink?: string;
  readonly value?: readonly Machine[];
}

/** Assessment details of a database. */
export interface DatabaseAssessmentDetails {
  readonly assessmentId?: string;
  readonly assessmentTargetType?: string;
  readonly breakingChangesCount?: number;
  readonly compatibilityLevel?: string;
  readonly databaseName?: string;
  readonly databaseSizeInMB?: string;
  readonly enqueueTime?: string;
  readonly extendedInfo?: Record<string, string>;
  readonly instanceId?: string;
  readonly isReadyForMigration?: boolean;
  readonly lastAssessedTime?: string;
  readonly lastUpdatedTime?: string;
  readonly migrationBlockersCount?: number;
  readonly solutionName?: string;
}

/** Properties of a database resource. */
export interface DatabaseProperties {
  readonly assessmentData?: readonly DatabaseAssessmentDetails[];
  readonly lastUpdatedTime?: string;
}

/** Database REST resource. */
export interface Database {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: DatabaseProperties;
  readonly type?: string;
}

/** Collection of databases. */
export interface DatabaseCollection {
  readonly nextLink?: string;
  readonly value?: readonly Database[];
}

/** Discovery details of a database instance. */
export interface DatabaseInstanceDiscoveryDetails {
  readonly enqueueTime?: string;
  readonly extendedInfo?: Record<string, string>;
  readonly hostName?: string;
  readonly instanceId?: string;
  readonly instanceName?: string;
  readonly instanceType?: string;
  readonly instanceVersion?: string;
  readonly ipAddress?: string;
  readonly lastUpdatedTime?: string;
  readonly portNumber?: number;
  readonly solutionName?: string;
}

/** Summary of a database instance per solution. */
export interface DatabaseInstanceSummary {
  readonly databasesAssessedCount?: number;
  readonly migrationReadyCount?: number;
}

/** Properties of a database instance resource. */
export interface DatabaseInstanceProperties {
  readonly discoveryData?: readonly DatabaseInstanceDiscoveryDetails[];
  readonly lastUpdatedTime?: string;
  readonly summary?: Record<string, DatabaseInstanceSummary>;
}

/** Database instance REST resource. */
export interface DatabaseInstance {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: DatabaseInstanceProperties;
  readonly type?: string;
}

/** Collection of database instances. */
export interface DatabaseInstanceCollection {
  readonly nextLink?: string;
  readonly value?: readonly DatabaseInstance[];
}

/** Properties of a migrate event resource. */
export interface MigrateEventProperties {
  readonly clientRequestId?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly instanceType?: string;
  readonly possibleCauses?: string;
  readonly recommendation?: string;
  readonly solution?: string;
}

/** Machine migrate event properties (`instanceType: "Servers"`). */
export interface MachineMigrateEventProperties extends MigrateEventProperties {
  readonly machine?: string;
}

/** Database migrate event properties (`instanceType: "Databases"`). */
export interface DatabaseMigrateEventProperties extends MigrateEventProperties {
  readonly database?: string;
  readonly databaseInstanceId?: string;
}

/** Any migrate event properties instance discriminated by `instanceType`. */
export type AnyMigrateEventProperties =
  | MachineMigrateEventProperties
  | DatabaseMigrateEventProperties;

/** Migrate event REST resource. */
export interface MigrateEvent {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AnyMigrateEventProperties;
  readonly type?: string;
}

/** Collection of events. */
export interface EventCollection {
  readonly nextLink?: string;
  readonly value?: readonly MigrateEvent[];
}

/** Input for refreshing a migrate project summary. */
export interface RefreshSummaryInput {
  readonly goal?: Goal;
}

/** Result of a summary refresh. */
export interface RefreshSummaryResult {
  readonly isRefreshed?: boolean;
}

/** Input for registering a tool. */
export interface RegisterToolInput {
  readonly tool?: ToolName;
}

/** Result of a tool registration. */
export interface RegistrationResult {
  readonly isRegistered?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Default `Accept-Language` header value. */
  acceptLanguage?: string;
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

/** Paging options shared by the enumerate operations. */
export interface PageOptions extends RequestOptions {
  readonly continuationToken?: string;
  readonly pageSize?: number;
}

/** Migrate project scoped parameters. */
export interface ProjectParams {
  subscriptionId: string;
  resourceGroupName: string;
  migrateProjectName: string;
}

/** Migrate project + database instance scoped parameters. */
export interface DatabaseInstanceParams extends ProjectParams {
  databaseInstanceName: string;
}

/** Migrate project + database scoped parameters. */
export interface DatabaseParams extends ProjectParams {
  databaseName: string;
}

/** Migrate project + machine scoped parameters. */
export interface MachineParams extends ProjectParams {
  machineName: string;
}

/** Migrate project + event scoped parameters. */
export interface EventParams extends ProjectParams {
  eventName: string;
}

/** Migrate project + solution scoped parameters. */
export interface SolutionParams extends ProjectParams {
  solutionName: string;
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
const DEFAULT_API_VERSION = "2018-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS_PATH = "/providers/Microsoft.Migrate/operations";
const PROJECT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function projectPath(params: ProjectParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    migrateProjectName: params.migrateProjectName,
  };
}

function pageQuery(page: PageOptions): Record<string, QueryValue> {
  return {
    continuationToken: page.continuationToken,
    pageSize: page.pageSize,
  };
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
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Migrate Hub REST API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const project = await client.migrateProjectsGet({
 *   subscriptionId, resourceGroupName, migrateProjectName,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly acceptLanguage: string | undefined;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.acceptLanguage = options.acceptLanguage;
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
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Migrate/operations` - list supported REST API operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationResultList> {
    return this.call<OperationResultList>("GET", OPERATIONS_PATH, {}, {}, options);
  }

  /** `DELETE .../migrateProjects/{migrateProjectName}` - delete the migrate project. */
  async migrateProjectsDelete(params: ProjectParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", PROJECT_BASE, projectPath(params), {}, options);
  }

  /** `GET .../migrateProjects/{migrateProjectName}` - get a migrate project. */
  async migrateProjectsGet(params: ProjectParams, options: RequestOptions = {}): Promise<MigrateProject> {
    return this.call<MigrateProject>("GET", PROJECT_BASE, projectPath(params), {}, options);
  }

  /** `PATCH .../migrateProjects/{migrateProjectName}` - partially update a migrate project. */
  async migrateProjectsPatch(
    params: ProjectParams,
    body: MigrateProject,
    options: RequestOptions = {}
  ): Promise<MigrateProject> {
    return this.call<MigrateProject>("PATCH", PROJECT_BASE, projectPath(params), {}, options, body);
  }

  /** `PUT .../migrateProjects/{migrateProjectName}` - create or update a migrate project. */
  async migrateProjectsPut(
    params: ProjectParams,
    body: MigrateProject,
    options: RequestOptions = {}
  ): Promise<MigrateProject> {
    return this.call<MigrateProject>("PUT", PROJECT_BASE, projectPath(params), {}, options, body);
  }

  /** `GET .../migrateProjects/{migrateProjectName}/databaseInstances` - list database instances. */
  async databaseInstancesEnumerate(
    params: ProjectParams,
    page: PageOptions = {}
  ): Promise<DatabaseInstanceCollection> {
    return this.call<DatabaseInstanceCollection>(
      "GET",
      `${PROJECT_BASE}/databaseInstances`,
      projectPath(params),
      pageQuery(page),
      page
    );
  }

  /** `GET .../databaseInstances/{databaseInstanceName}` - get a database instance. */
  async databaseInstancesGet(
    params: DatabaseInstanceParams,
    options: RequestOptions = {}
  ): Promise<DatabaseInstance> {
    return this.call<DatabaseInstance>(
      "GET",
      `${PROJECT_BASE}/databaseInstances/{databaseInstanceName}`,
      { ...projectPath(params), databaseInstanceName: params.databaseInstanceName },
      {},
      options
    );
  }

  /** `GET .../migrateProjects/{migrateProjectName}/databases` - list databases. */
  async databasesEnumerate(params: ProjectParams, page: PageOptions = {}): Promise<DatabaseCollection> {
    return this.call<DatabaseCollection>(
      "GET",
      `${PROJECT_BASE}/databases`,
      projectPath(params),
      pageQuery(page),
      page
    );
  }

  /** `GET .../databases/{databaseName}` - get a database. */
  async databasesGet(params: DatabaseParams, options: RequestOptions = {}): Promise<Database> {
    return this.call<Database>(
      "GET",
      `${PROJECT_BASE}/databases/{databaseName}`,
      { ...projectPath(params), databaseName: params.databaseName },
      {},
      options
    );
  }

  /** `GET .../migrateProjects/{migrateProjectName}/machines` - list machines. */
  async machinesEnumerate(params: ProjectParams, page: PageOptions = {}): Promise<MachineCollection> {
    return this.call<MachineCollection>(
      "GET",
      `${PROJECT_BASE}/machines`,
      projectPath(params),
      pageQuery(page),
      page
    );
  }

  /** `GET .../machines/{machineName}` - get a machine. */
  async machinesGet(params: MachineParams, options: RequestOptions = {}): Promise<Machine> {
    return this.call<Machine>(
      "GET",
      `${PROJECT_BASE}/machines/{machineName}`,
      { ...projectPath(params), machineName: params.machineName },
      {},
      options
    );
  }

  /** `GET .../migrateProjects/{migrateProjectName}/migrateEvents` - list migrate events. */
  async eventsEnumerate(params: ProjectParams, page: PageOptions = {}): Promise<EventCollection> {
    return this.call<EventCollection>(
      "GET",
      `${PROJECT_BASE}/migrateEvents`,
      projectPath(params),
      pageQuery(page),
      page
    );
  }

  /** `DELETE .../migrateEvents/{eventName}` - delete a migrate event. */
  async eventsDelete(params: EventParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      "DELETE",
      `${PROJECT_BASE}/migrateEvents/{eventName}`,
      { ...projectPath(params), eventName: params.eventName },
      {},
      options
    );
  }

  /** `GET .../migrateEvents/{eventName}` - get a migrate event. */
  async eventsGet(params: EventParams, options: RequestOptions = {}): Promise<MigrateEvent> {
    return this.call<MigrateEvent>(
      "GET",
      `${PROJECT_BASE}/migrateEvents/{eventName}`,
      { ...projectPath(params), eventName: params.eventName },
      {},
      options
    );
  }

  /** `POST .../migrateProjects/{migrateProjectName}/refreshSummary` - refresh project summary. */
  async migrateProjectsRefreshSummary(
    params: ProjectParams,
    body: RefreshSummaryInput,
    options: RequestOptions = {}
  ): Promise<RefreshSummaryResult> {
    return this.call<RefreshSummaryResult>(
      "POST",
      `${PROJECT_BASE}/refreshSummary`,
      projectPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../migrateProjects/{migrateProjectName}/registerTool` - register a tool. */
  async migrateProjectsRegisterTool(
    params: ProjectParams,
    body: RegisterToolInput,
    options: RequestOptions = {}
  ): Promise<RegistrationResult> {
    return this.call<RegistrationResult>(
      "POST",
      `${PROJECT_BASE}/registerTool`,
      projectPath(params),
      {},
      options,
      body
    );
  }

  /** `GET .../migrateProjects/{migrateProjectName}/solutions` - list solutions. */
  async solutionsEnumerate(params: ProjectParams, options: RequestOptions = {}): Promise<SolutionsCollection> {
    return this.call<SolutionsCollection>("GET", `${PROJECT_BASE}/solutions`, projectPath(params), {}, options);
  }

  /** `DELETE .../solutions/{solutionName}` - delete a solution. */
  async solutionsDelete(params: SolutionParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      "DELETE",
      `${PROJECT_BASE}/solutions/{solutionName}`,
      { ...projectPath(params), solutionName: params.solutionName },
      {},
      options
    );
  }

  /** `GET .../solutions/{solutionName}` - get a solution. */
  async solutionsGet(params: SolutionParams, options: RequestOptions = {}): Promise<Solution> {
    return this.call<Solution>(
      "GET",
      `${PROJECT_BASE}/solutions/{solutionName}`,
      { ...projectPath(params), solutionName: params.solutionName },
      {},
      options
    );
  }

  /** `PATCH .../solutions/{solutionName}` - partially update a solution. */
  async solutionsPatch(
    params: SolutionParams,
    body: Solution,
    options: RequestOptions = {}
  ): Promise<Solution> {
    return this.call<Solution>(
      "PATCH",
      `${PROJECT_BASE}/solutions/{solutionName}`,
      { ...projectPath(params), solutionName: params.solutionName },
      {},
      options,
      body
    );
  }

  /** `PUT .../solutions/{solutionName}` - create or update a solution. */
  async solutionsPut(params: SolutionParams, body: Solution, options: RequestOptions = {}): Promise<Solution> {
    return this.call<Solution>(
      "PUT",
      `${PROJECT_BASE}/solutions/{solutionName}`,
      { ...projectPath(params), solutionName: params.solutionName },
      {},
      options,
      body
    );
  }

  /** `POST .../solutions/{solutionName}/cleanupData` - cleanup solution data. */
  async solutionsCleanupData(params: SolutionParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      "POST",
      `${PROJECT_BASE}/solutions/{solutionName}/cleanupData`,
      { ...projectPath(params), solutionName: params.solutionName },
      {},
      options
    );
  }

  /** `POST .../solutions/{solutionName}/getConfig` - get the solution config. */
  async solutionsGetConfig(params: SolutionParams, options: RequestOptions = {}): Promise<SolutionConfig> {
    return this.call<SolutionConfig>(
      "POST",
      `${PROJECT_BASE}/solutions/{solutionName}/getConfig`,
      { ...projectPath(params), solutionName: params.solutionName },
      {},
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const language = options.acceptLanguage ?? this.acceptLanguage;
        if (language) {
          headers.set("Accept-Language", sanitizeHeaderValue(language));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
