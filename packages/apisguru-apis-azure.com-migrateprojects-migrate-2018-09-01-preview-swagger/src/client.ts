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

const BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}";
const OPS_PATH = "/providers/Microsoft.Migrate/operations";

const ep = (method: string, path: string, operationId: string): EndpointSpec => ({ method, path, operationId });

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", OPS_PATH, "Operations_List"),
  ep("DELETE", BASE, "MigrateProjects_DeleteMigrateProject"),
  ep("GET", BASE, "MigrateProjects_GetMigrateProject"),
  ep("PATCH", BASE, "MigrateProjects_PatchMigrateProject"),
  ep("PUT", BASE, "MigrateProjects_PutMigrateProject"),
  ep("GET", `${BASE}/databaseInstances`, "DatabaseInstances_EnumerateDatabaseInstances"),
  ep("GET", `${BASE}/databaseInstances/{databaseInstanceName}`, "DatabaseInstances_GetDatabaseInstance"),
  ep("GET", `${BASE}/databases`, "Databases_EnumerateDatabases"),
  ep("GET", `${BASE}/databases/{databaseName}`, "Databases_GetDatabase"),
  ep("GET", `${BASE}/machines`, "Machines_EnumerateMachines"),
  ep("GET", `${BASE}/machines/{machineName}`, "Machines_GetMachine"),
  ep("GET", `${BASE}/migrateEvents`, "Events_EnumerateEvents"),
  ep("DELETE", `${BASE}/migrateEvents/{eventName}`, "Events_DeleteEvent"),
  ep("GET", `${BASE}/migrateEvents/{eventName}`, "Events_GetEvent"),
  ep("POST", `${BASE}/refreshSummary`, "MigrateProjects_RefreshMigrateProjectSummary"),
  ep("POST", `${BASE}/registerTool`, "MigrateProjects_RegisterTool"),
  ep("GET", `${BASE}/solutions`, "Solutions_EnumerateSolutions"),
  ep("DELETE", `${BASE}/solutions/{solutionName}`, "Solutions_DeleteSolution"),
  ep("GET", `${BASE}/solutions/{solutionName}`, "Solutions_GetSolution"),
  ep("PATCH", `${BASE}/solutions/{solutionName}`, "Solutions_PatchSolution"),
  ep("PUT", `${BASE}/solutions/{solutionName}`, "Solutions_PutSolution"),
  ep("POST", `${BASE}/solutions/{solutionName}/cleanupData`, "Solutions_CleanupSolutionData"),
  ep("POST", `${BASE}/solutions/{solutionName}/getConfig`, "Solutions_GetConfig"),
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
export type AnyMigrateEventProperties = MachineMigrateEventProperties | DatabaseMigrateEventProperties;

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
const RETRYABLE = [429, 502, 503, 504];

const sanitizeHeaderValue = (value: string): string => {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
};

const sanitizePathParam = (value: PathValue): string => {
  const raw = String(value);
  if (/\.\.|[/\\]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (!text) {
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
  private readonly opts: ClientOptions;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.opts = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const url = new URL(base.origin + base.pathname.replace(/\/+$/, "") + (resolved.startsWith("/") ? resolved : `/${resolved}`));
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

  private static scope(params: ProjectParams, extra: Record<string, PathValue> = {}): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      migrateProjectName: params.migrateProjectName,
      ...extra,
    };
  }

  private static page(page: PageOptions): Record<string, QueryValue> {
    return { continuationToken: page.continuationToken, pageSize: page.pageSize };
  }

  /** `GET /providers/Microsoft.Migrate/operations` - list supported REST API operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationResultList> {
    return this.call("GET", OPS_PATH, {}, {}, options);
  }

  /** `DELETE .../migrateProjects/{migrateProjectName}` - delete the migrate project. */
  migrateProjectsDelete(params: ProjectParams, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", BASE, OrchidClient.scope(params), {}, options);
  }

  /** `GET .../migrateProjects/{migrateProjectName}` - get a migrate project. */
  migrateProjectsGet(params: ProjectParams, options: RequestOptions = {}): Promise<MigrateProject> {
    return this.call("GET", BASE, OrchidClient.scope(params), {}, options);
  }

  /** `PATCH .../migrateProjects/{migrateProjectName}` - partially update a migrate project. */
  migrateProjectsPatch(
    params: ProjectParams,
    body: MigrateProject,
    options: RequestOptions = {}
  ): Promise<MigrateProject> {
    return this.call("PATCH", BASE, OrchidClient.scope(params), {}, options, body);
  }

  /** `PUT .../migrateProjects/{migrateProjectName}` - create or update a migrate project. */
  migrateProjectsPut(
    params: ProjectParams,
    body: MigrateProject,
    options: RequestOptions = {}
  ): Promise<MigrateProject> {
    return this.call("PUT", BASE, OrchidClient.scope(params), {}, options, body);
  }

  /** `GET .../migrateProjects/{migrateProjectName}/databaseInstances` - list database instances. */
  databaseInstancesEnumerate(
    params: ProjectParams,
    page: PageOptions = {}
  ): Promise<DatabaseInstanceCollection> {
    return this.call("GET", `${BASE}/databaseInstances`, OrchidClient.scope(params), OrchidClient.page(page), page);
  }

  /** `GET .../databaseInstances/{databaseInstanceName}` - get a database instance. */
  databaseInstancesGet(params: DatabaseInstanceParams, options: RequestOptions = {}): Promise<DatabaseInstance> {
    return this.call(
      "GET",
      `${BASE}/databaseInstances/{databaseInstanceName}`,
      OrchidClient.scope(params, { databaseInstanceName: params.databaseInstanceName }),
      {},
      options
    );
  }

  /** `GET .../migrateProjects/{migrateProjectName}/databases` - list databases. */
  databasesEnumerate(params: ProjectParams, page: PageOptions = {}): Promise<DatabaseCollection> {
    return this.call("GET", `${BASE}/databases`, OrchidClient.scope(params), OrchidClient.page(page), page);
  }

  /** `GET .../databases/{databaseName}` - get a database. */
  databasesGet(params: DatabaseParams, options: RequestOptions = {}): Promise<Database> {
    return this.call(
      "GET",
      `${BASE}/databases/{databaseName}`,
      OrchidClient.scope(params, { databaseName: params.databaseName }),
      {},
      options
    );
  }

  /** `GET .../migrateProjects/{migrateProjectName}/machines` - list machines. */
  machinesEnumerate(params: ProjectParams, page: PageOptions = {}): Promise<MachineCollection> {
    return this.call("GET", `${BASE}/machines`, OrchidClient.scope(params), OrchidClient.page(page), page);
  }

  /** `GET .../machines/{machineName}` - get a machine. */
  machinesGet(params: MachineParams, options: RequestOptions = {}): Promise<Machine> {
    return this.call(
      "GET",
      `${BASE}/machines/{machineName}`,
      OrchidClient.scope(params, { machineName: params.machineName }),
      {},
      options
    );
  }

  /** `GET .../migrateProjects/{migrateProjectName}/migrateEvents` - list migrate events. */
  eventsEnumerate(params: ProjectParams, page: PageOptions = {}): Promise<EventCollection> {
    return this.call("GET", `${BASE}/migrateEvents`, OrchidClient.scope(params), OrchidClient.page(page), page);
  }

  /** `DELETE .../migrateEvents/{eventName}` - delete a migrate event. */
  eventsDelete(params: EventParams, options: RequestOptions = {}): Promise<void> {
    return this.call(
      "DELETE",
      `${BASE}/migrateEvents/{eventName}`,
      OrchidClient.scope(params, { eventName: params.eventName }),
      {},
      options
    );
  }

  /** `GET .../migrateEvents/{eventName}` - get a migrate event. */
  eventsGet(params: EventParams, options: RequestOptions = {}): Promise<MigrateEvent> {
    return this.call(
      "GET",
      `${BASE}/migrateEvents/{eventName}`,
      OrchidClient.scope(params, { eventName: params.eventName }),
      {},
      options
    );
  }

  /** `POST .../migrateProjects/{migrateProjectName}/refreshSummary` - refresh project summary. */
  migrateProjectsRefreshSummary(
    params: ProjectParams,
    body: RefreshSummaryInput,
    options: RequestOptions = {}
  ): Promise<RefreshSummaryResult> {
    return this.call("POST", `${BASE}/refreshSummary`, OrchidClient.scope(params), {}, options, body);
  }

  /** `POST .../migrateProjects/{migrateProjectName}/registerTool` - register a tool. */
  migrateProjectsRegisterTool(
    params: ProjectParams,
    body: RegisterToolInput,
    options: RequestOptions = {}
  ): Promise<RegistrationResult> {
    return this.call("POST", `${BASE}/registerTool`, OrchidClient.scope(params), {}, options, body);
  }

  /** `GET .../migrateProjects/{migrateProjectName}/solutions` - list solutions. */
  solutionsEnumerate(params: ProjectParams, options: RequestOptions = {}): Promise<SolutionsCollection> {
    return this.call("GET", `${BASE}/solutions`, OrchidClient.scope(params), {}, options);
  }

  /** `DELETE .../solutions/{solutionName}` - delete a solution. */
  solutionsDelete(params: SolutionParams, options: RequestOptions = {}): Promise<void> {
    return this.call(
      "DELETE",
      `${BASE}/solutions/{solutionName}`,
      OrchidClient.scope(params, { solutionName: params.solutionName }),
      {},
      options
    );
  }

  /** `GET .../solutions/{solutionName}` - get a solution. */
  solutionsGet(params: SolutionParams, options: RequestOptions = {}): Promise<Solution> {
    return this.call(
      "GET",
      `${BASE}/solutions/{solutionName}`,
      OrchidClient.scope(params, { solutionName: params.solutionName }),
      {},
      options
    );
  }

  /** `PATCH .../solutions/{solutionName}` - partially update a solution. */
  solutionsPatch(params: SolutionParams, body: Solution, options: RequestOptions = {}): Promise<Solution> {
    return this.call(
      "PATCH",
      `${BASE}/solutions/{solutionName}`,
      OrchidClient.scope(params, { solutionName: params.solutionName }),
      {},
      options,
      body
    );
  }

  /** `PUT .../solutions/{solutionName}` - create or update a solution. */
  solutionsPut(params: SolutionParams, body: Solution, options: RequestOptions = {}): Promise<Solution> {
    return this.call(
      "PUT",
      `${BASE}/solutions/{solutionName}`,
      OrchidClient.scope(params, { solutionName: params.solutionName }),
      {},
      options,
      body
    );
  }

  /** `POST .../solutions/{solutionName}/cleanupData` - cleanup solution data. */
  solutionsCleanupData(params: SolutionParams, options: RequestOptions = {}): Promise<void> {
    return this.call(
      "POST",
      `${BASE}/solutions/{solutionName}/cleanupData`,
      OrchidClient.scope(params, { solutionName: params.solutionName }),
      {},
      options
    );
  }

  /** `POST .../solutions/{solutionName}/getConfig` - get the solution config. */
  solutionsGetConfig(params: SolutionParams, options: RequestOptions = {}): Promise<SolutionConfig> {
    return this.call(
      "POST",
      `${BASE}/solutions/{solutionName}/getConfig`,
      OrchidClient.scope(params, { solutionName: params.solutionName }),
      {},
      options
    );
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
      "api-version": options.apiVersion ?? this.opts.apiVersion ?? DEFAULT_API_VERSION,
    });
    const timeoutMs = this.opts.timeoutMs ?? 15_000;
    const maxRetries = this.opts.maxRetries ?? 2;
    const baseDelayMs = this.opts.baseDelayMs ?? 50;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.opts.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const language = options.acceptLanguage ?? this.opts.acceptLanguage;
        if (language) {
          headers.set("Accept-Language", sanitizeHeaderValue(language));
        }
        const accessToken = this.opts.accessToken;
        const token = typeof accessToken === "function" ? await accessToken() : accessToken;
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
        const error = new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
        if (!RETRYABLE.includes(response.status) || attempt >= maxRetries) {
          throw error;
        }
        const retryAfter = Number(response.headers.get("Retry-After"));
        await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError || attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
