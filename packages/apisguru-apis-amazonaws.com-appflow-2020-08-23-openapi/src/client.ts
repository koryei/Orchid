/**
 * Zero-dependency TypeScript SDK for the Amazon AppFlow API (2020-08-23).
 *
 * Pure Web Standards transport: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-appflow-2020-08-23-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import {
  appendQuery,
  fillPath,
  requestPath,
  resolveSameOrigin,
  type PathParams,
  type QueryParams,
} from "./url";

/** Loose JSON object shape used for free-form connector payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AppflowClient}. */
export interface AppflowClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AppflowApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppflowApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://appflow.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Flow name, matching the documented `[a-zA-Z0-9][\w!@#.-]+` pattern. */
export type FlowName = string;
/** Connector profile name. */
export type ConnectorProfileName = string;
/** Connector label used by custom connector registrations. */
export type ConnectorLabel = string;
/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Identifier of one flow run. */
export type ExecutionId = string;
/** Lifecycle state of a flow. */
export type FlowStatus = "Active" | "Deprecated" | "Deleted" | "Draft" | "Errored" | "Suspended";
/** Lifecycle state of a flow run. */
export type ExecutionStatus =
  | "InProgress"
  | "Successful"
  | "Error"
  | "CancelStarted"
  | "Canceled";
/** Connector family supported by AppFlow. */
export type ConnectorType =
  | "Salesforce"
  | "Singular"
  | "Slack"
  | "Redshift"
  | "S3"
  | "Marketo"
  | "Googleanalytics"
  | "Zendesk"
  | "Servicenow"
  | "Datadog"
  | "Trendmicro"
  | "Snowflake"
  | "Dynatrace"
  | "Infornexus"
  | "Amplitude"
  | "Veeva"
  | "EventBridge"
  | "LookoutMetrics"
  | "Upsolver"
  | "Honeycode"
  | "CustomerProfiles"
  | "SAPOData"
  | "CustomConnector"
  | "Pardot";
/** Public or PrivateLink connection mode. */
export type ConnectionMode = "Public" | "Private";
/** Write operation performed by a destination connector. */
export type WriteOperationType = "INSERT" | "UPSERT" | "UPDATE" | "DELETE";

export interface CancelFlowExecutionsRequest extends JsonObject {
  flowName: FlowName;
  executionIds?: ExecutionId[];
}

export interface CancelFlowExecutionsResponse extends JsonObject {
  invalidExecutions?: ExecutionId[];
}

export interface CreateConnectorProfileRequest extends JsonObject {
  connectorProfileName: ConnectorProfileName;
  connectorType: ConnectorType;
  connectionMode: ConnectionMode;
  connectorProfileConfig: JsonObject;
  connectorLabel?: ConnectorLabel;
  kmsArn?: Arn;
  clientToken?: string;
}

export interface CreateConnectorProfileResponse extends JsonObject {
  connectorProfileArn?: Arn;
}

export interface CreateFlowRequest extends JsonObject {
  flowName: FlowName;
  triggerConfig: JsonObject;
  sourceFlowConfig: JsonObject;
  destinationFlowConfigList: JsonObject[];
  tasks: JsonObject[];
  description?: string;
  kmsArn?: Arn;
  tags?: Record<string, string>;
  metadataCatalogConfig?: JsonObject;
  clientToken?: string;
}

export interface CreateFlowResponse extends JsonObject {
  flowArn?: Arn;
  flowStatus?: FlowStatus;
}

export interface DeleteConnectorProfileRequest extends JsonObject {
  connectorProfileName: ConnectorProfileName;
  forceDelete?: boolean;
}

export interface DeleteFlowRequest extends JsonObject {
  flowName: FlowName;
  forceDelete?: boolean;
}

export interface DescribeConnectorRequest extends JsonObject {
  connectorType: ConnectorType;
  connectorLabel?: ConnectorLabel;
}

export interface DescribeConnectorResponse extends JsonObject {
  connectorConfiguration?: JsonObject;
}

export interface DescribeConnectorEntityRequest extends JsonObject {
  connectorEntityName: string;
  connectorType?: ConnectorType;
  connectorProfileName?: ConnectorProfileName;
  apiVersion?: string;
}

export interface DescribeConnectorEntityResponse extends JsonObject {
  connectorEntityFields?: JsonObject[];
}

export interface DescribeConnectorProfilesRequest extends JsonObject {
  connectorProfileNames?: ConnectorProfileName[];
  connectorType?: ConnectorType;
  connectorLabel?: ConnectorLabel;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeConnectorProfilesResponse extends JsonObject {
  connectorProfileDetails?: JsonObject[];
  nextToken?: NextToken;
}

export interface DescribeConnectorsRequest extends JsonObject {
  connectorTypes?: ConnectorType[];
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeConnectorsResponse extends JsonObject {
  connectorConfigurations?: Record<string, JsonObject>;
  connectors?: JsonObject[];
  nextToken?: NextToken;
}

export interface DescribeFlowRequest extends JsonObject {
  flowName: FlowName;
}

export interface DescribeFlowResponse extends JsonObject {
  flowArn?: Arn;
  flowName?: FlowName;
  flowStatus?: FlowStatus;
  flowStatusMessage?: string;
  description?: string;
  kmsArn?: Arn;
  triggerConfig?: JsonObject;
  sourceFlowConfig?: JsonObject;
  destinationFlowConfigList?: JsonObject[];
  tasks?: JsonObject[];
  tags?: Record<string, string>;
  createdAt?: number;
  lastUpdatedAt?: number;
  createdBy?: string;
  lastUpdatedBy?: string;
  schemaVersion?: number;
}

export interface DescribeFlowExecutionRecordsRequest extends JsonObject {
  flowName: FlowName;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeFlowExecutionRecordsResponse extends JsonObject {
  flowExecutions?: JsonObject[];
  nextToken?: NextToken;
}

export interface ListConnectorEntitiesRequest extends JsonObject {
  connectorProfileName?: ConnectorProfileName;
  connectorType?: ConnectorType;
  entitiesPath?: string;
  apiVersion?: string;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface ListConnectorEntitiesResponse extends JsonObject {
  connectorEntityMap: Record<string, JsonObject[]>;
  nextToken?: NextToken;
}

export interface ListConnectorsRequest extends JsonObject {
  maxResults?: number;
  nextToken?: NextToken;
}

export interface ListConnectorsResponse extends JsonObject {
  connectors?: JsonObject[];
  nextToken?: NextToken;
}

export interface ListFlowsRequest extends JsonObject {
  maxResults?: number;
  nextToken?: NextToken;
}

export interface ListFlowsResponse extends JsonObject {
  flows?: JsonObject[];
  nextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: Record<string, string>;
}

export interface TagResourceRequest extends JsonObject {
  tags: Record<string, string>;
}

export interface RegisterConnectorRequest extends JsonObject {
  connectorLabel?: ConnectorLabel;
  description?: string;
  connectorProvisioningType?: "LAMBDA";
  connectorProvisioningConfig?: JsonObject;
  clientToken?: string;
}

export interface RegisterConnectorResponse extends JsonObject {
  connectorArn?: Arn;
}

export interface ResetConnectorMetadataCacheRequest extends JsonObject {
  connectorProfileName?: ConnectorProfileName;
  connectorType?: ConnectorType;
  connectorEntityName?: string;
  entitiesPath?: string;
  apiVersion?: string;
}

export interface StartFlowRequest extends JsonObject {
  flowName: FlowName;
  clientToken?: string;
}

export interface StartFlowResponse extends JsonObject {
  flowArn?: Arn;
  flowStatus?: FlowStatus;
  executionId?: ExecutionId;
}

export interface StopFlowRequest extends JsonObject {
  flowName: FlowName;
}

export interface StopFlowResponse extends JsonObject {
  flowArn?: Arn;
  flowStatus?: FlowStatus;
}

export interface UnregisterConnectorRequest extends JsonObject {
  connectorLabel: ConnectorLabel;
  forceDelete?: boolean;
}

export interface UpdateConnectorProfileRequest extends JsonObject {
  connectorProfileName: ConnectorProfileName;
  connectionMode: ConnectionMode;
  connectorProfileConfig: JsonObject;
  clientToken?: string;
}

export interface UpdateConnectorProfileResponse extends JsonObject {
  connectorProfileArn?: Arn;
}

export interface UpdateConnectorRegistrationRequest extends JsonObject {
  connectorLabel: ConnectorLabel;
  description?: string;
  connectorProvisioningConfig?: JsonObject;
  clientToken?: string;
}

export interface UpdateConnectorRegistrationResponse extends JsonObject {
  connectorArn?: Arn;
}

export interface UpdateFlowRequest extends JsonObject {
  flowName: FlowName;
  triggerConfig: JsonObject;
  sourceFlowConfig: JsonObject;
  destinationFlowConfigList: JsonObject[];
  tasks: JsonObject[];
  description?: string;
  metadataCatalogConfig?: JsonObject;
  clientToken?: string;
}

export interface UpdateFlowResponse extends JsonObject {
  flowStatus?: FlowStatus;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/cancel-flow-executions", operationId: "CancelFlowExecutions" },
  { method: "POST", path: "/create-connector-profile", operationId: "CreateConnectorProfile" },
  { method: "POST", path: "/create-flow", operationId: "CreateFlow" },
  { method: "POST", path: "/delete-connector-profile", operationId: "DeleteConnectorProfile" },
  { method: "POST", path: "/delete-flow", operationId: "DeleteFlow" },
  { method: "POST", path: "/describe-connector", operationId: "DescribeConnector" },
  { method: "POST", path: "/describe-connector-entity", operationId: "DescribeConnectorEntity" },
  { method: "POST", path: "/describe-connector-profiles", operationId: "DescribeConnectorProfiles" },
  { method: "POST", path: "/describe-connectors", operationId: "DescribeConnectors" },
  { method: "POST", path: "/describe-flow", operationId: "DescribeFlow" },
  {
    method: "POST",
    path: "/describe-flow-execution-records",
    operationId: "DescribeFlowExecutionRecords",
  },
  { method: "POST", path: "/list-connector-entities", operationId: "ListConnectorEntities" },
  { method: "POST", path: "/list-connectors", operationId: "ListConnectors" },
  { method: "POST", path: "/list-flows", operationId: "ListFlows" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/register-connector", operationId: "RegisterConnector" },
  {
    method: "POST",
    path: "/reset-connector-metadata-cache",
    operationId: "ResetConnectorMetadataCache",
  },
  { method: "POST", path: "/start-flow", operationId: "StartFlow" },
  { method: "POST", path: "/stop-flow", operationId: "StopFlow" },
  { method: "POST", path: "/unregister-connector", operationId: "UnregisterConnector" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/update-connector-profile", operationId: "UpdateConnectorProfile" },
  {
    method: "POST",
    path: "/update-connector-registration",
    operationId: "UpdateConnectorRegistration",
  },
  { method: "POST", path: "/update-flow", operationId: "UpdateFlow" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface SendInit {
  query?: QueryParams;
  pathParams?: PathParams;
  body?: JsonObject;
  options?: RequestOptions;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon AppFlow API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin typed wrapper.
 */
export class AppflowClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppflowClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://appflow.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The service origin this client is bound to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves an endpoint path (query, path params, fragment marker) to a URL. */
  buildUrl(path: string, query?: QueryParams, pathParams?: PathParams): string {
    const filled = fillPath(requestPath(path), pathParams);
    return resolveSameOrigin(this.baseUrl, appendQuery(filled, query ?? {}));
  }

  private async send<T>(
    operationId: string,
    method: string,
    path: string,
    init: SendInit = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.query, init.pathParams);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = init.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(init.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AppflowApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AppflowApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Cancels active runs for a flow. */
  cancelFlowExecutions(
    body: CancelFlowExecutionsRequest,
    options?: RequestOptions
  ): Promise<CancelFlowExecutionsResponse> {
    return this.send("CancelFlowExecutions", "POST", "/cancel-flow-executions", { body, options });
  }

  /** Creates a connector profile in your AWS account. */
  createConnectorProfile(
    body: CreateConnectorProfileRequest,
    options?: RequestOptions
  ): Promise<CreateConnectorProfileResponse> {
    return this.send("CreateConnectorProfile", "POST", "/create-connector-profile", {
      body,
      options,
    });
  }

  /** Creates a new flow. */
  createFlow(body: CreateFlowRequest, options?: RequestOptions): Promise<CreateFlowResponse> {
    return this.send("CreateFlow", "POST", "/create-flow", { body, options });
  }

  /** Deletes an existing connector profile. */
  deleteConnectorProfile(
    body: DeleteConnectorProfileRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("DeleteConnectorProfile", "POST", "/delete-connector-profile", {
      body,
      options,
    });
  }

  /** Deletes an existing flow. */
  deleteFlow(body: DeleteFlowRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send("DeleteFlow", "POST", "/delete-flow", { body, options });
  }

  /** Describes a registered connector. */
  describeConnector(
    body: DescribeConnectorRequest,
    options?: RequestOptions
  ): Promise<DescribeConnectorResponse> {
    return this.send("DescribeConnector", "POST", "/describe-connector", { body, options });
  }

  /** Describes the data model of one connector entity. */
  describeConnectorEntity(
    body: DescribeConnectorEntityRequest,
    options?: RequestOptions
  ): Promise<DescribeConnectorEntityResponse> {
    return this.send("DescribeConnectorEntity", "POST", "/describe-connector-entity", {
      body,
      options,
    });
  }

  /** Lists connector profile details, optionally filtered. */
  describeConnectorProfiles(
    body: DescribeConnectorProfilesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeConnectorProfilesResponse> {
    return this.send("DescribeConnectorProfiles", "POST", "/describe-connector-profiles", {
      body,
      options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Describes the connectors vended by Amazon AppFlow. */
  describeConnectors(
    body: DescribeConnectorsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeConnectorsResponse> {
    return this.send("DescribeConnectors", "POST", "/describe-connectors", {
      body,
      options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Provides a description of the specified flow. */
  describeFlow(
    body: DescribeFlowRequest,
    options?: RequestOptions
  ): Promise<DescribeFlowResponse> {
    return this.send("DescribeFlow", "POST", "/describe-flow", { body, options });
  }

  /** Fetches the execution history of a flow. */
  describeFlowExecutionRecords(
    body: DescribeFlowExecutionRecordsRequest,
    options?: RequestOptions
  ): Promise<DescribeFlowExecutionRecordsResponse> {
    return this.send("DescribeFlowExecutionRecords", "POST", "/describe-flow-execution-records", {
      body,
      options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Lists the entities available for a connector. */
  listConnectorEntities(
    body: ListConnectorEntitiesRequest = {},
    options?: RequestOptions
  ): Promise<ListConnectorEntitiesResponse> {
    return this.send("ListConnectorEntities", "POST", "/list-connector-entities", {
      body,
      options,
    });
  }

  /** Lists the custom connectors registered in your account. */
  listConnectors(
    body: ListConnectorsRequest = {},
    options?: RequestOptions
  ): Promise<ListConnectorsResponse> {
    return this.send("ListConnectors", "POST", "/list-connectors", {
      body,
      options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Lists all flows associated with your account. */
  listFlows(body: ListFlowsRequest = {}, options?: RequestOptions): Promise<ListFlowsResponse> {
    return this.send("ListFlows", "POST", "/list-flows", {
      body,
      options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Retrieves the tags associated with a flow. */
  listTagsForResource(
    resourceArn: Arn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.send("ListTagsForResource", "GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      options,
    });
  }

  /** Applies tags to the specified flow. */
  tagResource(
    resourceArn: Arn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("TagResource", "POST", "/tags/{resourceArn}", {
      body,
      options,
      pathParams: { resourceArn },
    });
  }

  /** Registers a new custom connector with your account. */
  registerConnector(
    body: RegisterConnectorRequest = {},
    options?: RequestOptions
  ): Promise<RegisterConnectorResponse> {
    return this.send("RegisterConnector", "POST", "/register-connector", { body, options });
  }

  /** Resets metadata that Amazon AppFlow cached for a connector. */
  resetConnectorMetadataCache(
    body: ResetConnectorMetadataCacheRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("ResetConnectorMetadataCache", "POST", "/reset-connector-metadata-cache", {
      body,
      options,
    });
  }

  /** Activates an existing flow. */
  startFlow(body: StartFlowRequest, options?: RequestOptions): Promise<StartFlowResponse> {
    return this.send("StartFlow", "POST", "/start-flow", { body, options });
  }

  /** Deactivates an existing flow. */
  stopFlow(body: StopFlowRequest, options?: RequestOptions): Promise<StopFlowResponse> {
    return this.send("StopFlow", "POST", "/stop-flow", { body, options });
  }

  /** Unregisters a custom connector. */
  unregisterConnector(
    body: UnregisterConnectorRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("UnregisterConnector", "POST", "/unregister-connector", { body, options });
  }

  /** Removes a tag from the specified flow. */
  untagResource(
    resourceArn: Arn,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("UntagResource", "DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query: { tagKeys },
      options,
    });
  }

  /** Updates a connector profile. */
  updateConnectorProfile(
    body: UpdateConnectorProfileRequest,
    options?: RequestOptions
  ): Promise<UpdateConnectorProfileResponse> {
    return this.send("UpdateConnectorProfile", "POST", "/update-connector-profile", {
      body,
      options,
    });
  }

  /** Updates a custom connector registration. */
  updateConnectorRegistration(
    body: UpdateConnectorRegistrationRequest,
    options?: RequestOptions
  ): Promise<UpdateConnectorRegistrationResponse> {
    return this.send("UpdateConnectorRegistration", "POST", "/update-connector-registration", {
      body,
      options,
    });
  }

  /** Updates an existing flow. */
  updateFlow(body: UpdateFlowRequest, options?: RequestOptions): Promise<UpdateFlowResponse> {
    return this.send("UpdateFlow", "POST", "/update-flow", { body, options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppflowClientConfig = {}): AppflowClient {
  return new AppflowClient(config);
}
