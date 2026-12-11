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
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const UNSAFE_SEGMENT = /[%:/\\?#@\u0000-\u001f\u007f]/;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 64;

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic`;
const WF = `${RG}/workflows/{workflowName}`;
const AK = `${WF}/accessKeys/{accessKeyName}`;
const RUN = `${WF}/runs/{runName}`;
const TRG = `${WF}/triggers/{triggerName}`;

/**
 * Compact route table: `"<METHOD> <path template> <operationId> <kind>"`.
 *
 * Kinds: `-` plain call, `B` JSON body, `L` OData list options, `T` `$top` only.
 */
const ROUTES: readonly string[] = [
  `GET ${SUB}/providers/Microsoft.Logic/workflows Workflows_ListBySubscription L`,
  `GET ${RG}/workflows Workflows_ListByResourceGroup L`,
  `DELETE ${WF} Workflows_Delete -`,
  `GET ${WF} Workflows_Get -`,
  `PATCH ${WF} Workflows_Update B`,
  `PUT ${WF} Workflows_CreateOrUpdate B`,
  `GET ${WF}/accessKeys WorkflowAccessKeys_List T`,
  `DELETE ${AK} WorkflowAccessKeys_Delete -`,
  `GET ${AK} WorkflowAccessKeys_Get -`,
  `PUT ${AK} WorkflowAccessKeys_CreateOrUpdate B`,
  `POST ${AK}/list WorkflowAccessKeys_ListSecretKeys -`,
  `POST ${AK}/regenerate WorkflowAccessKeys_RegenerateSecretKey B`,
  `POST ${WF}/disable Workflows_Disable -`,
  `POST ${WF}/enable Workflows_Enable -`,
  `POST ${WF}/run Workflows_Run B`,
  `GET ${WF}/runs WorkflowRuns_List L`,
  `GET ${RUN} WorkflowRuns_Get -`,
  `GET ${RUN}/actions WorkflowRunActions_List L`,
  `GET ${RUN}/actions/{actionName} WorkflowRunActions_Get -`,
  `POST ${RUN}/cancel WorkflowRuns_Cancel -`,
  `GET ${WF}/triggers/ WorkflowTriggers_List L`,
  `GET ${TRG} WorkflowTriggers_Get -`,
  `GET ${TRG}/histories WorkflowTriggerHistories_List L`,
  `GET ${TRG}/histories/{historyName} WorkflowTriggerHistories_Get -`,
  `POST ${TRG}/run WorkflowTriggers_Run -`,
  `POST ${WF}/validate Workflows_Validate B`,
  `GET ${WF}/versions/{versionId} WorkflowVersions_Get -`,
];

type RouteTuple = [method: string, path: string, operationId: string, kind: string];

const parseRoute = (route: string): RouteTuple => route.split(" ") as RouteTuple;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => {
  const [method, path, operationId] = parseRoute(route);
  return { method, path, operationId };
});

/**
 * Reject CRLF sequences so caller supplied headers cannot smuggle
 * extra header lines or a second request into the wire format.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject traversal, encoded separators, absolute-path characters and control
 * bytes in a path parameter before percent-encoding it.
 */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || UNSAFE_SEGMENT.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Walk a value and reject prototype-polluting keys and unbounded depth.
 * Returns the same value so it can wrap `JSON.parse` output.
 */
export function assertSafePayload<T>(value: T, depth = 0): T {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafePayload(entry, depth + 1);
    }
    return value;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe object key: ${key}`);
      }
      assertSafePayload(record[key], depth + 1);
    }
  }
  return value;
}

/** Remove `Bearer` credentials from any text before it leaves the SDK. */
export function redactSecrets(text: string, token?: string): string {
  let out = text.replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [REDACTED]");
  if (token && token.length > 0) {
    out = out.split(token).join("[REDACTED]");
  }
  return out;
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
 * const workflow = await client.workflowsGet({ subscriptionId: "sub", resourceGroupName: "rg", workflowName: "wf" });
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
  private inFlightToken: Promise<string | undefined> | null = null;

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

  /**
   * Resolve the bearer token, sharing one in-flight refresh across concurrent
   * callers so a refresh race can never mint or leak multiple tokens.
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return source;
    }
    if (!this.inFlightToken) {
      this.inFlightToken = Promise.resolve()
        .then(() => source())
        .finally(() => {
          this.inFlightToken = null;
        });
    }
    return this.inFlightToken;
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
    if (url.origin !== base.origin || base.username !== "" || base.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Execute one operation against the service. */
  async request<T>(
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
    const payload = body === undefined ? undefined : JSON.stringify(assertSafePayload(body));
    let lastError: unknown = null;
    let token: string | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError =
          error instanceof Error ? new Error(redactSecrets(error.message, token)) : new Error("Request failed");
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

/** Typed operation methods bound to every OpenAPI endpoint. */
export interface OrchidClient {
  workflowsListBySubscription(
    params: SubscriptionParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<WorkflowListResult>;
  workflowsListByResourceGroup(
    params: ResourceGroupParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<WorkflowListResult>;
  workflowsDelete(params: WorkflowParams, options?: RequestOptions): Promise<void>;
  workflowsGet(params: WorkflowParams, options?: RequestOptions): Promise<Workflow>;
  workflowsUpdate(params: WorkflowParams, body: Workflow, options?: RequestOptions): Promise<Workflow>;
  workflowsCreateOrUpdate(params: WorkflowParams, body: Workflow, options?: RequestOptions): Promise<Workflow>;
  workflowAccessKeysList(
    params: WorkflowParams,
    top?: number,
    options?: RequestOptions
  ): Promise<WorkflowAccessKeyListResult>;
  workflowAccessKeysDelete(params: AccessKeyParams, options?: RequestOptions): Promise<void>;
  workflowAccessKeysGet(params: AccessKeyParams, options?: RequestOptions): Promise<WorkflowAccessKey>;
  workflowAccessKeysCreateOrUpdate(
    params: AccessKeyParams,
    body: WorkflowAccessKey,
    options?: RequestOptions
  ): Promise<WorkflowAccessKey>;
  workflowAccessKeysListSecretKeys(params: AccessKeyParams, options?: RequestOptions): Promise<WorkflowSecretKeys>;
  workflowAccessKeysRegenerateSecretKey(
    params: AccessKeyParams,
    body: RegenerateSecretKeyParameters,
    options?: RequestOptions
  ): Promise<WorkflowSecretKeys>;
  workflowsDisable(params: WorkflowParams, options?: RequestOptions): Promise<void>;
  workflowsEnable(params: WorkflowParams, options?: RequestOptions): Promise<void>;
  workflowsRun(params: WorkflowParams, body: RunWorkflowParameters, options?: RequestOptions): Promise<WorkflowRun>;
  workflowRunsList(params: WorkflowParams, list?: ListOptions, options?: RequestOptions): Promise<WorkflowRunListResult>;
  workflowRunsGet(params: RunParams, options?: RequestOptions): Promise<WorkflowRun>;
  workflowRunActionsList(
    params: RunParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<WorkflowRunActionListResult>;
  workflowRunActionsGet(params: RunActionParams, options?: RequestOptions): Promise<WorkflowRunAction>;
  workflowRunsCancel(params: RunParams, options?: RequestOptions): Promise<void>;
  workflowTriggersList(
    params: WorkflowParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<WorkflowTriggerListResult>;
  workflowTriggersGet(params: TriggerParams, options?: RequestOptions): Promise<WorkflowTrigger>;
  workflowTriggerHistoriesList(
    params: TriggerParams,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<WorkflowTriggerHistoryListResult>;
  workflowTriggerHistoriesGet(
    params: TriggerHistoryParams,
    options?: RequestOptions
  ): Promise<WorkflowTriggerHistory>;
  workflowTriggersRun(params: TriggerParams, options?: RequestOptions): Promise<void>;
  workflowsValidate(params: WorkflowParams, body: Workflow, options?: RequestOptions): Promise<void>;
  workflowVersionsGet(params: VersionParams, options?: RequestOptions): Promise<WorkflowVersion>;
}

/** `Workflows_Get` becomes `workflowsGet`, `WorkflowRuns_List` becomes `workflowRunsList`. */
function methodName(operationId: string): string {
  return (operationId.charAt(0).toLowerCase() + operationId.slice(1)).replace(/_(\w)/g, (_m, c: string) =>
    c.toUpperCase()
  );
}

function operation(method: string, path: string, kind: string) {
  return async function (
    this: OrchidClient,
    params: Record<string, PathValue> = {},
    first?: unknown,
    second?: RequestOptions
  ): Promise<unknown> {
    const list = first as ListOptions | undefined;
    const query: Record<string, QueryValue> =
      kind === "L" ? { $top: list?.top, $filter: list?.filter } : kind === "T" ? { $top: first as number } : {};
    const options = (kind === "-" ? (first as RequestOptions | undefined) : second) ?? {};
    return this.request(method, path, params, query, options, kind === "B" ? first : undefined);
  };
}

const prototype = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const route of ROUTES) {
  const [method, path, operationId, kind] = parseRoute(route);
  prototype[methodName(operationId)] = operation(method, path, kind);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
