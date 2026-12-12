/**
 * Zero-dependency TypeScript SDK for the Azure Hybrid Data Manager API
 * (`apisguru-apis-azure.com-hybriddatamanager-hybriddata-2016-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertSameOrigin,
  hasControlCharacters,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathParam,
  type PathValue,
  type QueryValue,
} from "./security";

export type { PathValue, QueryValue } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const DM_ROOT = `${RG}/providers/Microsoft.HybridData/dataManagers`;
const DM = `${DM_ROOT}/{dataManagerName}`;
const DS = `${DM}/dataServices/{dataServiceName}`;
const JD = `${DS}/jobDefinitions/{jobDefinitionName}`;
const JOB = `${JD}/jobs/{jobId}`;
const STORE = `${DM}/dataStores/{dataStoreName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.HybridData/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: `${SUB}/providers/Microsoft.HybridData/dataManagers`,
    operationId: "DataManagers_List",
  },
  { method: "GET", path: DM_ROOT, operationId: "DataManagers_ListByResourceGroup" },
  { method: "DELETE", path: DM, operationId: "DataManagers_Delete" },
  { method: "GET", path: DM, operationId: "DataManagers_Get" },
  { method: "PATCH", path: DM, operationId: "DataManagers_Update" },
  { method: "PUT", path: DM, operationId: "DataManagers_Create" },
  { method: "GET", path: `${DM}/dataServices`, operationId: "DataServices_ListByDataManager" },
  { method: "GET", path: DS, operationId: "DataServices_Get" },
  { method: "GET", path: `${DS}/jobDefinitions`, operationId: "JobDefinitions_ListByDataService" },
  { method: "DELETE", path: JD, operationId: "JobDefinitions_Delete" },
  { method: "GET", path: JD, operationId: "JobDefinitions_Get" },
  { method: "PUT", path: JD, operationId: "JobDefinitions_CreateOrUpdate" },
  { method: "GET", path: `${JD}/jobs`, operationId: "Jobs_ListByJobDefinition" },
  { method: "GET", path: JOB, operationId: "Jobs_Get" },
  { method: "POST", path: `${JOB}/cancel`, operationId: "Jobs_Cancel" },
  { method: "POST", path: `${JOB}/resume`, operationId: "Jobs_Resume" },
  { method: "POST", path: `${JD}/run`, operationId: "JobDefinitions_Run" },
  { method: "GET", path: `${DS}/jobs`, operationId: "Jobs_ListByDataService" },
  { method: "GET", path: `${DM}/dataStoreTypes`, operationId: "DataStoreTypes_ListByDataManager" },
  { method: "GET", path: `${DM}/dataStoreTypes/{dataStoreTypeName}`, operationId: "DataStoreTypes_Get" },
  { method: "GET", path: `${DM}/dataStores`, operationId: "DataStores_ListByDataManager" },
  { method: "DELETE", path: STORE, operationId: "DataStores_Delete" },
  { method: "GET", path: STORE, operationId: "DataStores_Get" },
  { method: "PUT", path: STORE, operationId: "DataStores_CreateOrUpdate" },
  { method: "GET", path: `${DM}/jobDefinitions`, operationId: "JobDefinitions_ListByDataManager" },
  { method: "GET", path: `${DM}/jobs`, operationId: "Jobs_ListByDataManager" },
  { method: "GET", path: `${DM}/publicKeys`, operationId: "PublicKeys_ListByDataManager" },
  { method: "GET", path: `${DM}/publicKeys/{publicKeyName}`, operationId: "PublicKeys_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Lifecycle state shared by data services, stores and definitions. */
export type State = "Disabled" | "Enabled" | "Supported";

/** Status of a data manager job. */
export type JobStatus =
  | "None"
  | "InProgress"
  | "Succeeded"
  | "WaitingForAction"
  | "Failed"
  | "Cancelled"
  | "Cancelling";

/** Base class for every object under the DataManager service. */
export interface DmsBaseObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The sku type. */
export interface Sku {
  readonly name?: string;
  readonly tier?: string;
}

/** Model of an Azure Resource. */
export interface Resource extends DmsBaseObject {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The DataManager resource. */
export interface DataManager extends Resource {
  readonly etag?: string;
}

/** DataManager resources collection. */
export interface DataManagerList {
  readonly nextLink?: string;
  readonly value?: readonly DataManager[];
}

/** Body accepted by `PATCH .../dataManagers/{dataManagerName}`. */
export interface DataManagerUpdateParameter {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Properties of a data service. */
export interface DataServiceProperties {
  readonly state: State;
  readonly supportedDataSinkTypes?: readonly string[];
  readonly supportedDataSourceTypes?: readonly string[];
}

/** Data service. */
export interface DataService extends DmsBaseObject {
  readonly properties?: DataServiceProperties;
}

/** Data service collection. */
export interface DataServiceList {
  readonly nextLink?: string;
  readonly value?: readonly DataService[];
}

/** Schedule for a job run. */
export interface Schedule {
  readonly name?: string;
  readonly policyList?: readonly string[];
}

/** Job definition properties. */
export interface JobDefinitionProperties {
  readonly customerSecrets?: readonly CustomerSecret[];
  readonly dataServiceInput?: Record<string, unknown>;
  readonly dataSinkId?: string;
  readonly dataSourceId?: string;
  readonly lastModifiedTime?: string;
  readonly runLocation?: string;
  readonly schedules?: readonly Schedule[];
  readonly state?: State;
  readonly userConfirmation?: "NotRequired" | "Required";
}

/** Job definition. */
export interface JobDefinition extends DmsBaseObject {
  readonly properties?: JobDefinitionProperties;
}

/** Job definition collection. */
export interface JobDefinitionList {
  readonly nextLink?: string;
  readonly value?: readonly JobDefinition[];
}

/** Error details for a failed stage. */
export interface ErrorDetails {
  readonly errorCode?: number;
  readonly errorMessage?: string;
  readonly exceptionMessage?: string;
  readonly recommendedAction?: string;
}

/** Top level error for a job. */
export interface ErrorInfo {
  readonly code: string;
  readonly message?: string;
}

/** Job stages. */
export interface JobStages {
  readonly errorDetails?: readonly ErrorDetails[];
  readonly jobStageDetails?: Record<string, unknown>;
  readonly stageName?: string;
  readonly stageStatus: JobStatus;
}

/** Job details. */
export interface JobDetails {
  readonly errorDetails?: readonly ErrorDetails[];
  readonly itemDetailsLink?: string;
  readonly jobDefinition?: JobDefinition;
  readonly jobStages?: readonly JobStages[];
}

/** Job properties. */
export interface JobProperties {
  readonly bytesProcessed?: number;
  readonly dataSinkName?: string;
  readonly dataSourceName?: string;
  readonly details?: JobDetails;
  readonly isCancellable?: "NotCancellable" | "Cancellable";
  readonly itemsProcessed?: number;
  readonly totalBytesToProcess?: number;
  readonly totalItemsToProcess?: number;
}

/** Data service job. */
export interface Job extends DmsBaseObject {
  readonly endTime?: string;
  readonly error?: ErrorInfo;
  readonly properties?: JobProperties;
  readonly startTime: string;
  readonly status: JobStatus;
}

/** Job collection. */
export interface JobList {
  readonly nextLink?: string;
  readonly value?: readonly Job[];
}

/** Customer secret pair. */
export interface CustomerSecret {
  readonly algorithm: "None" | "RSA1_5" | "RSA_OAEP" | "PlainText";
  readonly keyIdentifier: string;
  readonly keyValue: string;
}

/** Data store properties. */
export interface DataStoreProperties {
  readonly customerSecrets?: readonly CustomerSecret[];
  readonly dataStoreTypeId: string;
  readonly extendedProperties?: Record<string, unknown>;
  readonly repositoryId?: string;
  readonly state: State;
}

/** Data store. */
export interface DataStore extends DmsBaseObject {
  readonly properties?: DataStoreProperties;
}

/** Data store collection. */
export interface DataStoreList {
  readonly nextLink?: string;
  readonly value?: readonly DataStore[];
}

/** Data store type properties. */
export interface DataStoreTypeProperties {
  readonly repositoryType?: string;
  readonly state: State;
  readonly supportedDataServicesAsSink?: readonly string[];
  readonly supportedDataServicesAsSource?: readonly string[];
}

/** Data store type. */
export interface DataStoreType extends DmsBaseObject {
  readonly properties?: DataStoreTypeProperties;
}

/** Data store type collection. */
export interface DataStoreTypeList {
  readonly nextLink?: string;
  readonly value?: readonly DataStoreType[];
}

/** Encryption key. */
export interface Key {
  readonly encryptionChunkSizeInBytes: number;
  readonly keyExponent: string;
  readonly keyModulus: string;
}

/** Public key properties. */
export interface PublicKeyProperties {
  readonly dataServiceLevel1Key: Key;
  readonly dataServiceLevel2Key: Key;
}

/** Public key. */
export interface PublicKey extends DmsBaseObject {
  readonly properties?: PublicKeyProperties;
}

/** Public key collection. */
export interface PublicKeyList {
  readonly nextLink?: string;
  readonly value?: readonly PublicKey[];
}

/** Display information for an available provider operation. */
export interface AvailableProviderOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Class representing a provider operation. */
export interface AvailableProviderOperation {
  readonly display?: AvailableProviderOperationDisplay;
  readonly name: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Set of operations used for discovery. */
export interface AvailableProviderOperations {
  readonly nextLink?: string;
  readonly value?: readonly AvailableProviderOperation[];
}

/** Run parameters for a job. */
export interface RunParameters {
  readonly customerSecrets?: readonly CustomerSecret[];
  readonly dataServiceInput?: Record<string, unknown>;
  readonly userConfirmation?: "NotRequired" | "Required";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Subscription used when a path parameter is not supplied. */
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
  readonly headers?: Record<string, string>;
}

/** Parameters addressing one data manager resource. */
export interface ManagerParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly dataManagerName: string;
}

/** Parameters addressing one data service. */
export interface ServiceParams extends ManagerParams {
  readonly dataServiceName: string;
}

/** Parameters addressing one job definition. */
export interface JobDefinitionParams extends ServiceParams {
  readonly jobDefinitionName: string;
}

/** Parameters addressing one job. */
export interface JobParams extends JobDefinitionParams {
  readonly jobId: string;
}

/** Parameters addressing one data store. */
export interface StoreParams extends ManagerParams {
  readonly dataStoreName: string;
}

/** Parameters addressing one data store type. */
export interface StoreTypeParams extends ManagerParams {
  readonly dataStoreTypeName: string;
}

/** Parameters addressing one public key. */
export interface PublicKeyParams extends ManagerParams {
  readonly publicKeyName: string;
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
const DEFAULT_API_VERSION = "2016-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_QUERY_LENGTH = 8192;
const SENSITIVE_HEADERS: ReadonlySet<string> = new Set(["authorization", "cookie", "proxy-authorization", "x-api-key"]);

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

/** Merge query values, refusing oversized or control-character payloads. */
function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (text.length > MAX_QUERY_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    if (hasControlCharacters(text)) {
      throw new Error(`Query parameter contains control characters: ${key}`);
    }
    url.searchParams.set(key, text);
  }
}

/**
 * Typed client for the Azure Hybrid Data Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId, resourceGroupName });
 * const managers = await client.listDataManagers();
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
  private tokenInFlight: Promise<string | undefined> | null = null;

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
    if (base.username !== "" || base.password !== "") {
      throw new Error("URL userinfo is not allowed (SSRF blocked)");
    }
    if (/[?#\\]/.test(pathTemplate)) {
      throw new Error("Unsafe path template: query, fragment or backslash not allowed");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const supplied = pathParams[key];
      const value = key === "subscriptionId" && supplied === undefined ? this.subscriptionId : supplied;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    assertSameOrigin(url, base);
    appendQuery(url, query);
    return url;
  }

  /** `GET /providers/Microsoft.HybridData/operations` */
  async listOperations(options: RequestOptions = {}): Promise<AvailableProviderOperations> {
    return this.request<AvailableProviderOperations>(
      "GET",
      "/providers/Microsoft.HybridData/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridData/dataManagers` */
  async listDataManagers(options: RequestOptions = {}): Promise<DataManagerList> {
    return this.request<DataManagerList>(
      "GET",
      `${SUB}/providers/Microsoft.HybridData/dataManagers`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../dataManagers` */
  async listDataManagersByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DataManagerList> {
    return this.request<DataManagerList>("GET", DM_ROOT, { resourceGroupName }, undefined, options);
  }

  /** `GET .../dataManagers/{dataManagerName}` */
  async getDataManager(params: ManagerParams, options: RequestOptions = {}): Promise<DataManager> {
    return this.request<DataManager>("GET", DM, { ...params }, undefined, options);
  }

  /** `PUT .../dataManagers/{dataManagerName}` */
  async createDataManager(
    params: ManagerParams,
    body: DataManager,
    options: RequestOptions = {}
  ): Promise<DataManager> {
    return this.request<DataManager>("PUT", DM, { ...params }, body, options);
  }

  /** `PATCH .../dataManagers/{dataManagerName}` */
  async updateDataManager(
    params: ManagerParams,
    body: DataManagerUpdateParameter,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<DataManager> {
    const headers = ifMatch === undefined ? options.headers : { ...options.headers, "If-Match": ifMatch };
    return this.request<DataManager>("PATCH", DM, { ...params }, body, { ...options, headers });
  }

  /** `DELETE .../dataManagers/{dataManagerName}` */
  async deleteDataManager(params: ManagerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", DM, { ...params }, undefined, options);
  }

  /** `GET .../dataManagers/{dataManagerName}/dataServices` */
  async listDataServices(params: ManagerParams, options: RequestOptions = {}): Promise<DataServiceList> {
    return this.request<DataServiceList>("GET", `${DM}/dataServices`, { ...params }, undefined, options);
  }

  /** `GET .../dataServices/{dataServiceName}` */
  async getDataService(params: ServiceParams, options: RequestOptions = {}): Promise<DataService> {
    return this.request<DataService>("GET", DS, { ...params }, undefined, options);
  }

  /** `GET .../dataServices/{dataServiceName}/jobDefinitions` */
  async listJobDefinitionsByDataService(
    params: ServiceParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<JobDefinitionList> {
    return this.request<JobDefinitionList>(
      "GET",
      `${DS}/jobDefinitions`,
      { ...params },
      undefined,
      options,
      { $filter: filter }
    );
  }

  /** `GET .../jobDefinitions/{jobDefinitionName}` */
  async getJobDefinition(params: JobDefinitionParams, options: RequestOptions = {}): Promise<JobDefinition> {
    return this.request<JobDefinition>("GET", JD, { ...params }, undefined, options);
  }

  /** `PUT .../jobDefinitions/{jobDefinitionName}` */
  async createOrUpdateJobDefinition(
    params: JobDefinitionParams,
    body: JobDefinition,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    return this.request<JobDefinition>("PUT", JD, { ...params }, body, options);
  }

  /** `DELETE .../jobDefinitions/{jobDefinitionName}` */
  async deleteJobDefinition(params: JobDefinitionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", JD, { ...params }, undefined, options);
  }

  /** `POST .../jobDefinitions/{jobDefinitionName}/run` */
  async runJobDefinition(
    params: JobDefinitionParams,
    body: RunParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", `${JD}/run`, { ...params }, body, options);
  }

  /** `GET .../jobDefinitions/{jobDefinitionName}/jobs` */
  async listJobsByJobDefinition(
    params: JobDefinitionParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<JobList> {
    return this.request<JobList>("GET", `${JD}/jobs`, { ...params }, undefined, options, { $filter: filter });
  }

  /** `GET .../jobs/{jobId}` */
  async getJob(params: JobParams, expand?: string, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("GET", JOB, { ...params }, undefined, options, { $expand: expand });
  }

  /** `POST .../jobs/{jobId}/cancel` */
  async cancelJob(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${JOB}/cancel`, { ...params }, undefined, options);
  }

  /** `POST .../jobs/{jobId}/resume` */
  async resumeJob(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${JOB}/resume`, { ...params }, undefined, options);
  }

  /** `GET .../dataServices/{dataServiceName}/jobs` */
  async listJobsByDataService(
    params: ServiceParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<JobList> {
    return this.request<JobList>("GET", `${DS}/jobs`, { ...params }, undefined, options, { $filter: filter });
  }

  /** `GET .../dataManagers/{dataManagerName}/dataStoreTypes` */
  async listDataStoreTypes(params: ManagerParams, options: RequestOptions = {}): Promise<DataStoreTypeList> {
    return this.request<DataStoreTypeList>("GET", `${DM}/dataStoreTypes`, { ...params }, undefined, options);
  }

  /** `GET .../dataStoreTypes/{dataStoreTypeName}` */
  async getDataStoreType(params: StoreTypeParams, options: RequestOptions = {}): Promise<DataStoreType> {
    return this.request<DataStoreType>(
      "GET",
      `${DM}/dataStoreTypes/{dataStoreTypeName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../dataManagers/{dataManagerName}/dataStores` */
  async listDataStores(
    params: ManagerParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<DataStoreList> {
    return this.request<DataStoreList>("GET", `${DM}/dataStores`, { ...params }, undefined, options, {
      $filter: filter,
    });
  }

  /** `GET .../dataStores/{dataStoreName}` */
  async getDataStore(params: StoreParams, options: RequestOptions = {}): Promise<DataStore> {
    return this.request<DataStore>("GET", STORE, { ...params }, undefined, options);
  }

  /** `PUT .../dataStores/{dataStoreName}` */
  async createOrUpdateDataStore(
    params: StoreParams,
    body: DataStore,
    options: RequestOptions = {}
  ): Promise<DataStore> {
    return this.request<DataStore>("PUT", STORE, { ...params }, body, options);
  }

  /** `DELETE .../dataStores/{dataStoreName}` */
  async deleteDataStore(params: StoreParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", STORE, { ...params }, undefined, options);
  }

  /** `GET .../dataManagers/{dataManagerName}/jobDefinitions` */
  async listJobDefinitionsByDataManager(
    params: ManagerParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<JobDefinitionList> {
    return this.request<JobDefinitionList>("GET", `${DM}/jobDefinitions`, { ...params }, undefined, options, {
      $filter: filter,
    });
  }

  /** `GET .../dataManagers/{dataManagerName}/jobs` */
  async listJobsByDataManager(
    params: ManagerParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<JobList> {
    return this.request<JobList>("GET", `${DM}/jobs`, { ...params }, undefined, options, { $filter: filter });
  }

  /** `GET .../dataManagers/{dataManagerName}/publicKeys` */
  async listPublicKeys(params: ManagerParams, options: RequestOptions = {}): Promise<PublicKeyList> {
    return this.request<PublicKeyList>("GET", `${DM}/publicKeys`, { ...params }, undefined, options);
  }

  /** `GET .../publicKeys/{publicKeyName}` */
  async getPublicKey(params: PublicKeyParams, options: RequestOptions = {}): Promise<PublicKey> {
    return this.request<PublicKey>(
      "GET",
      `${DM}/publicKeys/{publicKeyName}`,
      { ...params },
      undefined,
      options
    );
  }

  /**
   * Resolve the bearer token. Concurrent callers share a single in-flight
   * refresh, so a burst of parallel requests cannot stampede the token
   * endpoint or observe two different tokens for one logical refresh.
   */
  private resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return Promise.resolve(this.accessToken);
    }
    if (this.tokenInFlight === null) {
      const refresh = this.accessToken;
      this.tokenInFlight = Promise.resolve(refresh()).finally(() => {
        this.tokenInFlight = null;
      });
    }
    return this.tokenInFlight;
  }

  private buildHeaders(payload: string | undefined, token: string | undefined, extra?: Record<string, string>): Headers {
    const headers = new Headers();
    const merged: Record<string, string> = { ...this.headers, ...extra };
    for (const [key, value] of Object.entries(merged)) {
      sanitizeHeaderName(key);
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    return headers;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    body: unknown,
    options: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = this.buildHeaders(payload, token, options.headers);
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
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redactSecrets(error.message)) : error;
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
