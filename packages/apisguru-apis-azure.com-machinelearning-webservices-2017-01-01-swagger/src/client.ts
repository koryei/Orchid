/**
 * Zero-dependency TypeScript SDK for the Azure ML Web Services Management API
 * (`apisguru-apis-azure.com-machinelearning-webservices-2017-01-01-swagger`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.MachineLearning/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/webServices",
    operationId: "WebServices_ListBySubscriptionId",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices",
    operationId: "WebServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_Remove",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}/CreateRegionalBlob",
    operationId: "WebServices_CreateRegionalProperties",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}/listKeys",
    operationId: "WebServices_ListKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Asset types supported by a web service package. */
export type AssetType = "Module" | "Resource";

/** Provisioning state of a web service or async operation. */
export type ProvisioningState = "Unknown" | "Provisioning" | "Succeeded" | "Failed";

/** Verbosity of the diagnostic output. */
export type DiagnosticsLevel = "None" | "Error" | "All";

/** Data type of a column within a service input or output table. */
export type ColumnType = "Boolean" | "Integer" | "Number" | "String";

/** Additional format information for a column data type. */
export type ColumnFormat =
  | "Byte"
  | "Char"
  | "Complex64"
  | "Complex128"
  | "Date-time"
  | "Date-timeOffset"
  | "Double"
  | "Duration"
  | "Float"
  | "Int8"
  | "Int16"
  | "Int32"
  | "Int64"
  | "Uint8"
  | "Uint16"
  | "Uint32"
  | "Uint64";

/** Package type of a web service resource. */
export type PackageType = "Graph";

/** Global graph parameter type. */
export type ParameterType =
  | "String"
  | "Int"
  | "Float"
  | "Enumerated"
  | "Script"
  | "Mode"
  | "Credential"
  | "Boolean"
  | "Double"
  | "ColumnPicker"
  | "ParameterRange"
  | "DataGatewayName";

/** Describes the access location for a blob. */
export interface BlobLocation {
  readonly credentials?: string;
  readonly uri: string;
}

/** Asset input port. */
export interface InputPort {
  readonly type?: "Dataset";
}

/** Asset output port. */
export interface OutputPort {
  readonly type?: "Dataset";
}

/** Nested parameter definition. */
export interface ModeValueInfo {
  readonly interfaceString?: string;
  readonly parameters?: readonly ModuleAssetParameter[];
}

/** Parameter definition for a module asset. */
export interface ModuleAssetParameter {
  readonly modeValuesInfo?: Record<string, ModeValueInfo>;
  readonly name?: string;
  readonly parameterType?: string;
}

/** Information about an asset associated with the web service. */
export interface AssetItem {
  readonly id?: string;
  readonly inputPorts?: Record<string, InputPort>;
  readonly locationInfo: BlobLocation;
  readonly metadata?: Record<string, string>;
  readonly name: string;
  readonly outputPorts?: Record<string, OutputPort>;
  readonly parameters?: readonly ModuleAssetParameter[];
  readonly type: AssetType;
}

/** Swagger 2.0 schema for a column within a data table. */
export interface ColumnSpecification {
  readonly enum?: readonly unknown[];
  readonly format?: ColumnFormat;
  readonly type: ColumnType;
  readonly "x-ms-isnullable"?: boolean;
  readonly "x-ms-isordered"?: boolean;
}

/** Swagger 2.0 schema describing a single service input or output table. */
export interface TableSpecification {
  readonly description?: string;
  readonly format?: string;
  readonly properties?: Record<string, ColumnSpecification>;
  readonly title?: string;
  readonly type: string;
}

/** Swagger 2.0 schema describing the service's inputs or outputs. */
export interface ServiceInputOutputSpecification {
  readonly description?: string;
  readonly properties: Record<string, TableSpecification>;
  readonly title?: string;
  readonly type: string;
}

/** Information about the machine learning commitment plan. */
export interface CommitmentPlan {
  readonly id: string;
}

/** Diagnostics settings for an Azure ML web service. */
export interface DiagnosticsConfiguration {
  readonly expiry?: string;
  readonly level: DiagnosticsLevel;
}

/** Sample input data for the service's input(s). */
export interface ExampleRequest {
  readonly globalParameters?: Record<string, unknown>;
  readonly inputs?: Record<string, readonly (readonly unknown[])[]>;
}

/** Defines an edge within the web service's graph. */
export interface GraphEdge {
  readonly sourceNodeId?: string;
  readonly sourcePortId?: string;
  readonly targetNodeId?: string;
  readonly targetPortId?: string;
}

/** Web service parameter for a node or global parameter. */
export interface WebServiceParameter {
  readonly certificateThumbprint?: string;
  readonly value?: unknown;
}

/** Association link for a graph global parameter to a node in the graph. */
export interface GraphParameterLink {
  readonly nodeId: string;
  readonly parameterKey: string;
}

/** Defines a global parameter in the graph. */
export interface GraphParameter {
  readonly description?: string;
  readonly links: readonly GraphParameterLink[];
  readonly type: ParameterType;
}

/** Specifies a node in the web service graph. */
export interface GraphNode {
  readonly assetId?: string;
  readonly inputId?: string;
  readonly outputId?: string;
  readonly parameters?: Record<string, WebServiceParameter>;
}

/** Defines the graph of modules making up the machine learning solution. */
export interface GraphPackage {
  readonly edges?: readonly GraphEdge[];
  readonly graphParameters?: Record<string, GraphParameter>;
  readonly nodes?: Record<string, GraphNode>;
}

/** Information about the machine learning workspace. */
export interface MachineLearningWorkspace {
  readonly id: string;
}

/** Holds the configuration options for a web service endpoint. */
export interface RealtimeConfiguration {
  readonly maxConcurrentCalls?: number;
}

/** Access information for a storage account. */
export interface StorageAccount {
  readonly key?: string;
  readonly name?: string;
}

/** Access keys for the web service calls. */
export interface WebServiceKeys {
  readonly primary?: string;
  readonly secondary?: string;
}

/** The set of properties specific to the Azure ML web service resource. */
export interface WebServiceProperties {
  readonly assets?: Record<string, AssetItem>;
  readonly commitmentPlan?: CommitmentPlan;
  readonly createdOn?: string;
  readonly description?: string;
  readonly diagnostics?: DiagnosticsConfiguration;
  readonly exampleRequest?: ExampleRequest;
  readonly exposeSampleData?: boolean;
  readonly input?: ServiceInputOutputSpecification;
  readonly keys?: WebServiceKeys;
  readonly machineLearningWorkspace?: MachineLearningWorkspace;
  readonly modifiedOn?: string;
  readonly output?: ServiceInputOutputSpecification;
  readonly packageType: PackageType;
  readonly parameters?: Record<string, WebServiceParameter>;
  readonly payloadsInBlobStorage?: boolean;
  readonly payloadsLocation?: BlobLocation;
  readonly provisioningState?: ProvisioningState;
  readonly readOnly?: boolean;
  readonly realtimeConfiguration?: RealtimeConfiguration;
  readonly storageAccount?: StorageAccount;
  readonly swaggerLocation?: string;
  readonly title?: string;
}

/** Properties specific to a Graph based web service. */
export interface WebServicePropertiesForGraph extends WebServiceProperties {
  readonly package?: GraphPackage;
}

/** Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Azure resource as returned by a PATCH operation. */
export interface PatchedResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Instance of an Azure ML web service resource. */
export interface WebService extends Resource {
  readonly properties: WebServiceProperties;
}

/** Instance of a patched Azure ML web service resource. */
export interface PatchedWebService extends PatchedResource {
  readonly properties?: WebServiceProperties;
}

/** Paginated list of web services. */
export interface PaginatedWebServicesList {
  readonly nextLink?: string;
  readonly value?: readonly WebService[];
}

/** The API operation info. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An API operation. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
}

/** The list of REST API operations. */
export interface OperationEntityListResult {
  readonly value?: readonly OperationEntity[];
}

/** The error detail information for an async operation. */
export interface AsyncOperationErrorInfo {
  readonly code?: string;
  readonly details?: readonly AsyncOperationErrorInfo[];
  readonly message?: string;
  readonly target?: string;
}

/** Azure async operation status. */
export interface AsyncOperationStatus {
  readonly endTime?: string;
  readonly errorInfo?: AsyncOperationErrorInfo;
  readonly id?: string;
  readonly name?: string;
  readonly percentComplete?: number;
  readonly provisioningState?: ProvisioningState;
  readonly startTime?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + web service scoped parameters. */
export interface WebServiceParams extends ResourceGroupParams {
  webServiceName: string;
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
const DEFAULT_API_VERSION = "2017-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearning/operations";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/webServices";
const RG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices";
const WS_BASE = `${RG_BASE}/{webServiceName}`;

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
 * Typed client for the Azure ML Web Services Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const services = await client.webServicesListByResourceGroup(subscriptionId, resourceGroupName);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /providers/Microsoft.MachineLearning/operations` — list available REST API operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>("GET", OPERATIONS_PATH, {}, {}, options);
  }

  /** `GET .../subscriptions/{subscriptionId}/.../webServices` — list services in the subscription. */
  async webServicesListBySubscriptionId(
    subscriptionId: string,
    skiptoken?: string,
    options: RequestOptions = {}
  ): Promise<PaginatedWebServicesList> {
    return this.request<PaginatedWebServicesList>(
      "GET",
      SUB_BASE,
      { subscriptionId },
      { $skiptoken: skiptoken },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../webServices` — list services in a group. */
  async webServicesListByResourceGroup(
    params: ResourceGroupParams,
    skiptoken?: string,
    options: RequestOptions = {}
  ): Promise<PaginatedWebServicesList> {
    return this.request<PaginatedWebServicesList>(
      "GET",
      RG_BASE,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { $skiptoken: skiptoken },
      options
    );
  }

  /** `DELETE .../webServices/{webServiceName}` — delete the specified web service. */
  async webServicesRemove(params: WebServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", WS_BASE, this.webServicePath(params), {}, options);
  }

  /** `GET .../webServices/{webServiceName}` — get the web service definition. */
  async webServicesGet(
    params: WebServiceParams,
    region?: string,
    options: RequestOptions = {}
  ): Promise<WebService> {
    return this.request<WebService>("GET", WS_BASE, this.webServicePath(params), { region }, options);
  }

  /** `PATCH .../webServices/{webServiceName}` — modify an existing web service resource. */
  async webServicesPatch(
    params: WebServiceParams,
    body: PatchedWebService,
    options: RequestOptions = {}
  ): Promise<WebService> {
    return this.request<WebService>("PATCH", WS_BASE, this.webServicePath(params), {}, options, body);
  }

  /** `PUT .../webServices/{webServiceName}` — create or update a web service. */
  async webServicesCreateOrUpdate(
    params: WebServiceParams,
    body: WebService,
    options: RequestOptions = {}
  ): Promise<WebService> {
    return this.request<WebService>("PUT", WS_BASE, this.webServicePath(params), {}, options, body);
  }

  /** `POST .../webServices/{webServiceName}/CreateRegionalBlob` — create regional credentials blob. */
  async webServicesCreateRegionalProperties(
    params: WebServiceParams,
    region: string,
    options: RequestOptions = {}
  ): Promise<AsyncOperationStatus> {
    return this.request<AsyncOperationStatus>(
      "POST",
      `${WS_BASE}/CreateRegionalBlob`,
      this.webServicePath(params),
      { region },
      options
    );
  }

  /** `GET .../webServices/{webServiceName}/listKeys` — get the access keys of the web service. */
  async webServicesListKeys(params: WebServiceParams, options: RequestOptions = {}): Promise<WebServiceKeys> {
    return this.request<WebServiceKeys>("GET", `${WS_BASE}/listKeys`, this.webServicePath(params), {}, options);
  }

  private webServicePath(params: WebServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      webServiceName: params.webServiceName,
    };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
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
