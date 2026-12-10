/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps management service
 * (`apisguru-apis-azure.com-logic-2015-02-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Free-form JSON object used by `Object`-typed schema properties. */
export type JsonObject = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Optional OData style listing parameters. */
export interface ListOptions {
  top?: number;
  filter?: string;
}

/** Parameters identifying a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Parameters identifying a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying a workflow. */
export interface WorkflowParams extends ResourceGroupParams {
  workflowName: string;
}

/** Parameters identifying a workflow access key. */
export interface AccessKeyParams extends WorkflowParams {
  accessKeyName: string;
}

/** Parameters identifying a workflow run. */
export interface RunParams extends WorkflowParams {
  runName: string;
}

/** Parameters identifying a workflow run action. */
export interface RunActionParams extends RunParams {
  actionName: string;
}

/** Parameters identifying a workflow trigger. */
export interface TriggerParams extends WorkflowParams {
  triggerName: string;
}

/** Parameters identifying a workflow trigger history. */
export interface TriggerHistoryParams extends TriggerParams {
  historyName: string;
}

/** Parameters identifying a workflow version. */
export interface VersionParams extends WorkflowParams {
  versionId: string;
}

/** Azure resource envelope. */
export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Azure sub-resource envelope. */
export interface SubResource {
  id?: string;
}

/** Content hash descriptor. */
export interface ContentHash {
  algorithm?: string;
  value?: string;
}

/** Content link descriptor. */
export interface ContentLink {
  contentHash?: ContentHash;
  contentSize?: number;
  contentVersion?: string;
  metadata?: JsonObject;
  uri?: string;
}

/** Reference to another Azure resource. */
export interface ResourceReference {
  id?: string;
  name?: string;
  type?: string;
}

/** Workflow state enumeration. */
export type WorkflowState = "NotSpecified" | "Enabled" | "Disabled" | "Deleted" | "Suspended";

/** Workflow run status enumeration. */
export type WorkflowStatus =
  | "NotSpecified"
  | "Paused"
  | "Running"
  | "Waiting"
  | "Succeeded"
  | "Skipped"
  | "Suspended"
  | "Cancelled"
  | "Failed"
  | "Faulted"
  | "TimedOut"
  | "Aborted";

/** Workflow parameter type enumeration. */
export type ParameterType =
  | "NotSpecified"
  | "String"
  | "SecureString"
  | "Int"
  | "Float"
  | "Bool"
  | "Array"
  | "Object"
  | "SecureObject";

/** Recurrence frequency enumeration. */
export type RecurrenceFrequency = "Second" | "Minute" | "Hour" | "Day" | "Week" | "Month" | "Year";

/** Access key type enumeration. */
export type KeyType = "NotSpecified" | "Primary" | "Secondary";

/** SKU name enumeration. */
export type SkuName = "NotSpecified" | "Free" | "Shared" | "Basic" | "Standard" | "Premium";

/** Workflow provisioning state enumeration. */
export type WorkflowProvisioningState = "NotSpecified" | "Moving" | "Succeeded";

/** Workflow trigger provisioning state enumeration. */
export type WorkflowTriggerProvisioningState = "NotSpecified" | "Creating" | "Succeeded" | "Updating";

/** Workflow parameter definition. */
export interface WorkflowParameter {
  metadata?: JsonObject;
  type?: ParameterType;
  value?: JsonObject;
}

/** Workflow output parameter definition. */
export interface WorkflowOutputParameter extends WorkflowParameter {
  error?: JsonObject;
}

/** Workflow SKU. */
export interface Sku {
  name?: SkuName;
  plan?: ResourceReference;
}

/** Workflow trigger recurrence. */
export interface WorkflowTriggerRecurrence {
  frequency?: RecurrenceFrequency;
  interval?: number;
  startTime?: string;
  timeZone?: string;
}

/** Workflow resource properties. */
export interface WorkflowProperties {
  accessEndpoint?: string;
  changedTime?: string;
  createdTime?: string;
  definition?: JsonObject;
  definitionLink?: ContentLink;
  parameters?: Record<string, WorkflowParameter>;
  parametersLink?: ContentLink;
  provisioningState?: WorkflowProvisioningState;
  sku?: Sku;
  state?: WorkflowState;
  version?: string;
}

/** Workflow resource. */
export interface Workflow extends Resource {
  properties?: WorkflowProperties;
}

/** Paged workflow list. */
export interface WorkflowListResult {
  nextLink?: string;
  value?: Workflow[];
}

/** Workflow access key properties. */
export interface WorkflowAccessKeyProperties {
  notAfter?: string;
  notBefore?: string;
}

/** Workflow access key resource. */
export interface WorkflowAccessKey extends SubResource {
  name?: string;
  properties?: WorkflowAccessKeyProperties;
  type?: string;
}

/** Paged workflow access key list. */
export interface WorkflowAccessKeyListResult {
  nextLink?: string;
  value?: WorkflowAccessKey[];
}

/** Secret keys of a workflow access key. */
export interface WorkflowSecretKeys {
  primarySecretKey?: string;
  secondarySecretKey?: string;
}

/** Parameters for regenerating a secret key. */
export interface RegenerateSecretKeyParameters {
  keyType?: KeyType;
}

/** Parameters for running a workflow. */
export interface RunWorkflowParameters {
  name?: string;
  outputs?: JsonObject;
}

/** Trigger details of a workflow run. */
export interface WorkflowRunTrigger {
  code?: string;
  endTime?: string;
  error?: JsonObject;
  inputs?: JsonObject;
  inputsLink?: ContentLink;
  name?: string;
  outputs?: JsonObject;
  outputsLink?: ContentLink;
  startTime?: string;
  status?: WorkflowStatus;
  trackingId?: string;
}

/** Workflow run properties. */
export interface WorkflowRunProperties {
  code?: string;
  correlationId?: string;
  endTime?: string;
  error?: JsonObject;
  outputs?: Record<string, WorkflowOutputParameter>;
  startTime?: string;
  status?: WorkflowStatus;
  trigger?: WorkflowRunTrigger;
  workflow?: ResourceReference;
}

/** Workflow run resource. */
export interface WorkflowRun extends SubResource {
  name?: string;
  properties?: WorkflowRunProperties;
  type?: string;
}

/** Paged workflow run list. */
export interface WorkflowRunListResult {
  nextLink?: string;
  value?: WorkflowRun[];
}

/** Workflow run action properties. */
export interface WorkflowRunActionProperties {
  code?: string;
  endTime?: string;
  error?: JsonObject;
  inputsLink?: ContentLink;
  outputsLink?: ContentLink;
  startTime?: string;
  status?: WorkflowStatus;
  trackingId?: string;
}

/** Workflow run action resource. */
export interface WorkflowRunAction extends SubResource {
  name?: string;
  properties?: WorkflowRunActionProperties;
  type?: string;
}

/** Paged workflow run action list. */
export interface WorkflowRunActionListResult {
  nextLink?: string;
  value?: WorkflowRunAction[];
}

/** Workflow trigger properties. */
export interface WorkflowTriggerProperties {
  changedTime?: string;
  createdTime?: string;
  lastExecutionTime?: string;
  nextExecutionTime?: string;
  provisioningState?: WorkflowTriggerProvisioningState;
  recurrence?: WorkflowTriggerRecurrence;
  state?: WorkflowState;
  status?: WorkflowStatus;
  workflow?: ResourceReference;
}

/** Workflow trigger resource. */
export interface WorkflowTrigger extends SubResource {
  name?: string;
  properties?: WorkflowTriggerProperties;
  type?: string;
}

/** Paged workflow trigger list. */
export interface WorkflowTriggerListResult {
  nextLink?: string;
  value?: WorkflowTrigger[];
}

/** Workflow trigger history properties. */
export interface WorkflowTriggerHistoryProperties {
  code?: string;
  endTime?: string;
  error?: JsonObject;
  fired?: boolean;
  inputsLink?: ContentLink;
  outputsLink?: ContentLink;
  run?: ResourceReference;
  startTime?: string;
  status?: WorkflowStatus;
  trackingId?: string;
}

/** Workflow trigger history resource. */
export interface WorkflowTriggerHistory extends SubResource {
  name?: string;
  properties?: WorkflowTriggerHistoryProperties;
  type?: string;
}

/** Paged workflow trigger history list. */
export interface WorkflowTriggerHistoryListResult {
  nextLink?: string;
  value?: WorkflowTriggerHistory[];
}

/** Workflow version properties. */
export interface WorkflowVersionProperties {
  accessEndpoint?: string;
  changedTime?: string;
  createdTime?: string;
  definition?: JsonObject;
  definitionLink?: ContentLink;
  parameters?: Record<string, WorkflowParameter>;
  parametersLink?: ContentLink;
  sku?: Sku;
  state?: WorkflowState;
  version?: string;
}

/** Workflow version resource. */
export interface WorkflowVersion extends Resource {
  properties?: WorkflowVersionProperties;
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
const DEFAULT_API_VERSION = "2015-02-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic`;
const WF = `${RG}/workflows/{workflowName}`;
const AK = `${WF}/accessKeys/{accessKeyName}`;
const RUN = `${WF}/runs/{runName}`;
const TRG = `${WF}/triggers/{triggerName}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${SUB}/providers/Microsoft.Logic/workflows`, "Workflows_ListBySubscription"],
  ["GET", `${RG}/workflows`, "Workflows_ListByResourceGroup"],
  ["DELETE", WF, "Workflows_Delete"],
  ["GET", WF, "Workflows_Get"],
  ["PATCH", WF, "Workflows_Update"],
  ["PUT", WF, "Workflows_CreateOrUpdate"],
  ["GET", `${WF}/accessKeys`, "WorkflowAccessKeys_List"],
  ["DELETE", AK, "WorkflowAccessKeys_Delete"],
  ["GET", AK, "WorkflowAccessKeys_Get"],
  ["PUT", AK, "WorkflowAccessKeys_CreateOrUpdate"],
  ["POST", `${AK}/list`, "WorkflowAccessKeys_ListSecretKeys"],
  ["POST", `${AK}/regenerate`, "WorkflowAccessKeys_RegenerateSecretKey"],
  ["POST", `${WF}/disable`, "Workflows_Disable"],
  ["POST", `${WF}/enable`, "Workflows_Enable"],
  ["POST", `${WF}/run`, "Workflows_Run"],
  ["GET", `${WF}/runs`, "WorkflowRuns_List"],
  ["GET", RUN, "WorkflowRuns_Get"],
  ["GET", `${RUN}/actions`, "WorkflowRunActions_List"],
  ["GET", `${RUN}/actions/{actionName}`, "WorkflowRunActions_Get"],
  ["POST", `${RUN}/cancel`, "WorkflowRuns_Cancel"],
  ["GET", `${WF}/triggers/`, "WorkflowTriggers_List"],
  ["GET", TRG, "WorkflowTriggers_Get"],
  ["GET", `${TRG}/histories`, "WorkflowTriggerHistories_List"],
  ["GET", `${TRG}/histories/{historyName}`, "WorkflowTriggerHistories_Get"],
  ["POST", `${TRG}/run`, "WorkflowTriggers_Run"],
  ["POST", `${WF}/validate`, "Workflows_Validate"],
  ["GET", `${WF}/versions/{versionId}`, "WorkflowVersions_Get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
 * Typed client for the Azure Logic Apps management service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const workflow = await client.workflowsGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   workflowName: "wf",
 * });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows` */
  async workflowsListBySubscription(
    params: SubscriptionParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<WorkflowListResult> {
    return this.request<WorkflowListResult>(
      "GET",
      `${SUB}/providers/Microsoft.Logic/workflows`,
      { subscriptionId: params.subscriptionId },
      { $top: list.top, $filter: list.filter },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows` */
  async workflowsListByResourceGroup(
    params: ResourceGroupParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<WorkflowListResult> {
    return this.request<WorkflowListResult>(
      "GET",
      `${RG}/workflows`,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { $top: list.top, $filter: list.filter },
      options
    );
  }

  /** `DELETE .../workflows/{workflowName}` */
  async workflowsDelete(params: WorkflowParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", WF, workflowPath(params), {}, options);
  }

  /** `GET .../workflows/{workflowName}` */
  async workflowsGet(params: WorkflowParams, options: RequestOptions = {}): Promise<Workflow> {
    return this.request<Workflow>("GET", WF, workflowPath(params), {}, options);
  }

  /** `PATCH .../workflows/{workflowName}` */
  async workflowsUpdate(params: WorkflowParams, body: Workflow, options: RequestOptions = {}): Promise<Workflow> {
    return this.request<Workflow>("PATCH", WF, workflowPath(params), {}, options, body);
  }

  /** `PUT .../workflows/{workflowName}` */
  async workflowsCreateOrUpdate(
    params: WorkflowParams,
    body: Workflow,
    options: RequestOptions = {}
  ): Promise<Workflow> {
    return this.request<Workflow>("PUT", WF, workflowPath(params), {}, options, body);
  }

  /** `GET .../workflows/{workflowName}/accessKeys` */
  async workflowAccessKeysList(
    params: WorkflowParams,
    top?: number,
    options: RequestOptions = {}
  ): Promise<WorkflowAccessKeyListResult> {
    return this.request<WorkflowAccessKeyListResult>(
      "GET",
      `${WF}/accessKeys`,
      workflowPath(params),
      { $top: top },
      options
    );
  }

  /** `DELETE .../workflows/{workflowName}/accessKeys/{accessKeyName}` */
  async workflowAccessKeysDelete(params: AccessKeyParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", AK, accessKeyPath(params), {}, options);
  }

  /** `GET .../workflows/{workflowName}/accessKeys/{accessKeyName}` */
  async workflowAccessKeysGet(params: AccessKeyParams, options: RequestOptions = {}): Promise<WorkflowAccessKey> {
    return this.request<WorkflowAccessKey>("GET", AK, accessKeyPath(params), {}, options);
  }

  /** `PUT .../workflows/{workflowName}/accessKeys/{accessKeyName}` */
  async workflowAccessKeysCreateOrUpdate(
    params: AccessKeyParams,
    body: WorkflowAccessKey,
    options: RequestOptions = {}
  ): Promise<WorkflowAccessKey> {
    return this.request<WorkflowAccessKey>("PUT", AK, accessKeyPath(params), {}, options, body);
  }

  /** `POST .../workflows/{workflowName}/accessKeys/{accessKeyName}/list` */
  async workflowAccessKeysListSecretKeys(
    params: AccessKeyParams,
    options: RequestOptions = {}
  ): Promise<WorkflowSecretKeys> {
    return this.request<WorkflowSecretKeys>("POST", `${AK}/list`, accessKeyPath(params), {}, options);
  }

  /** `POST .../workflows/{workflowName}/accessKeys/{accessKeyName}/regenerate` */
  async workflowAccessKeysRegenerateSecretKey(
    params: AccessKeyParams,
    body: RegenerateSecretKeyParameters,
    options: RequestOptions = {}
  ): Promise<WorkflowSecretKeys> {
    return this.request<WorkflowSecretKeys>("POST", `${AK}/regenerate`, accessKeyPath(params), {}, options, body);
  }

  /** `POST .../workflows/{workflowName}/disable` */
  async workflowsDisable(params: WorkflowParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${WF}/disable`, workflowPath(params), {}, options);
  }

  /** `POST .../workflows/{workflowName}/enable` */
  async workflowsEnable(params: WorkflowParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${WF}/enable`, workflowPath(params), {}, options);
  }

  /** `POST .../workflows/{workflowName}/run` */
  async workflowsRun(
    params: WorkflowParams,
    body: RunWorkflowParameters,
    options: RequestOptions = {}
  ): Promise<WorkflowRun> {
    return this.request<WorkflowRun>("POST", `${WF}/run`, workflowPath(params), {}, options, body);
  }

  /** `GET .../workflows/{workflowName}/runs` */
  async workflowRunsList(
    params: WorkflowParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<WorkflowRunListResult> {
    return this.request<WorkflowRunListResult>(
      "GET",
      `${WF}/runs`,
      workflowPath(params),
      { $top: list.top, $filter: list.filter },
      options
    );
  }

  /** `GET .../workflows/{workflowName}/runs/{runName}` */
  async workflowRunsGet(params: RunParams, options: RequestOptions = {}): Promise<WorkflowRun> {
    return this.request<WorkflowRun>("GET", RUN, runPath(params), {}, options);
  }

  /** `GET .../workflows/{workflowName}/runs/{runName}/actions` */
  async workflowRunActionsList(
    params: RunParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<WorkflowRunActionListResult> {
    return this.request<WorkflowRunActionListResult>(
      "GET",
      `${RUN}/actions`,
      runPath(params),
      { $top: list.top, $filter: list.filter },
      options
    );
  }

  /** `GET .../workflows/{workflowName}/runs/{runName}/actions/{actionName}` */
  async workflowRunActionsGet(params: RunActionParams, options: RequestOptions = {}): Promise<WorkflowRunAction> {
    return this.request<WorkflowRunAction>(
      "GET",
      `${RUN}/actions/{actionName}`,
      { ...runPath(params), actionName: params.actionName },
      {},
      options
    );
  }

  /** `POST .../workflows/{workflowName}/runs/{runName}/cancel` */
  async workflowRunsCancel(params: RunParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${RUN}/cancel`, runPath(params), {}, options);
  }

  /** `GET .../workflows/{workflowName}/triggers/` */
  async workflowTriggersList(
    params: WorkflowParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<WorkflowTriggerListResult> {
    return this.request<WorkflowTriggerListResult>(
      "GET",
      `${WF}/triggers/`,
      workflowPath(params),
      { $top: list.top, $filter: list.filter },
      options
    );
  }

  /** `GET .../workflows/{workflowName}/triggers/{triggerName}` */
  async workflowTriggersGet(params: TriggerParams, options: RequestOptions = {}): Promise<WorkflowTrigger> {
    return this.request<WorkflowTrigger>("GET", TRG, triggerPath(params), {}, options);
  }

  /** `GET .../workflows/{workflowName}/triggers/{triggerName}/histories` */
  async workflowTriggerHistoriesList(
    params: TriggerParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<WorkflowTriggerHistoryListResult> {
    return this.request<WorkflowTriggerHistoryListResult>(
      "GET",
      `${TRG}/histories`,
      triggerPath(params),
      { $top: list.top, $filter: list.filter },
      options
    );
  }

  /** `GET .../workflows/{workflowName}/triggers/{triggerName}/histories/{historyName}` */
  async workflowTriggerHistoriesGet(
    params: TriggerHistoryParams,
    options: RequestOptions = {}
  ): Promise<WorkflowTriggerHistory> {
    return this.request<WorkflowTriggerHistory>(
      "GET",
      `${TRG}/histories/{historyName}`,
      { ...triggerPath(params), historyName: params.historyName },
      {},
      options
    );
  }

  /** `POST .../workflows/{workflowName}/triggers/{triggerName}/run` */
  async workflowTriggersRun(params: TriggerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${TRG}/run`, triggerPath(params), {}, options);
  }

  /** `POST .../workflows/{workflowName}/validate` */
  async workflowsValidate(params: WorkflowParams, body: Workflow, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${WF}/validate`, workflowPath(params), {}, options, body);
  }

  /** `GET .../workflows/{workflowName}/versions/{versionId}` */
  async workflowVersionsGet(params: VersionParams, options: RequestOptions = {}): Promise<WorkflowVersion> {
    return this.request<WorkflowVersion>(
      "GET",
      `${WF}/versions/{versionId}`,
      { ...workflowPath(params), versionId: params.versionId },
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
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

function workflowPath(params: WorkflowParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    workflowName: params.workflowName,
  };
}

function accessKeyPath(params: AccessKeyParams): Record<string, PathValue> {
  return { ...workflowPath(params), accessKeyName: params.accessKeyName };
}

function runPath(params: RunParams): Record<string, PathValue> {
  return { ...workflowPath(params), runName: params.runName };
}

function triggerPath(params: TriggerParams): Record<string, PathValue> {
  return { ...workflowPath(params), triggerName: params.triggerName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
