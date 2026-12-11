/**
 * Zero-dependency TypeScript SDK for the Azure Data Share Resource Provider
 * (`apisguru-apis-azure.com-datashare-datashare-2019-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request is hardened against SSRF, path traversal, header injection,
 * prototype pollution and oversized payloads (see `./security`).
 */
import {
  assertHeaderName,
  assertSafeBaseUrl,
  assertSafeJson,
  assertSafePathValue,
  redact,
  sanitizeHeaderValue,
  type QueryValue,
} from "./security";

export type { QueryValue } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts";
const ACCT = `${ACCOUNTS}/{accountName}`;
const SS = `${ACCT}/shareSubscriptions/{shareSubscriptionName}`;
const SHARE = `${ACCT}/shares/{shareName}`;

/** One table row: `[method, path, operationId]` for an OpenAPI operation. */
type EndpointRow = readonly [method: string, path: string, operationId: string];

const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.DataShare/ListInvitations", "ConsumerInvitations_ListInvitations"],
  ["POST", "/providers/Microsoft.DataShare/locations/{location}/RejectInvitation", "ConsumerInvitations_RejectInvitation"],
  ["GET", "/providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}", "ConsumerInvitations_Get"],
  ["GET", "/providers/Microsoft.DataShare/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts", "Accounts_ListBySubscription"],
  ["GET", ACCOUNTS, "Accounts_ListByResourceGroup"],
  ["DELETE", ACCT, "Accounts_Delete"],
  ["GET", ACCT, "Accounts_Get"],
  ["PATCH", ACCT, "Accounts_Update"],
  ["PUT", ACCT, "Accounts_Create"],
  ["GET", `${ACCT}/shareSubscriptions`, "ShareSubscriptions_ListByAccount"],
  ["DELETE", SS, "ShareSubscriptions_Delete"],
  ["GET", SS, "ShareSubscriptions_Get"],
  ["PUT", SS, "ShareSubscriptions_Create"],
  ["GET", `${SS}/ConsumerSourceDataSets`, "ConsumerSourceDataSets_ListByShareSubscription"],
  ["POST", `${SS}/Synchronize`, "ShareSubscriptions_Synchronize"],
  ["POST", `${SS}/cancelSynchronization`, "ShareSubscriptions_CancelSynchronization"],
  ["GET", `${SS}/dataSetMappings`, "DataSetMappings_ListByShareSubscription"],
  ["DELETE", `${SS}/dataSetMappings/{dataSetMappingName}`, "DataSetMappings_Delete"],
  ["GET", `${SS}/dataSetMappings/{dataSetMappingName}`, "DataSetMappings_Get"],
  ["PUT", `${SS}/dataSetMappings/{dataSetMappingName}`, "DataSetMappings_Create"],
  ["POST", `${SS}/listSourceShareSynchronizationSettings`, "ShareSubscriptions_ListSourceShareSynchronizationSettings"],
  ["POST", `${SS}/listSynchronizationDetails`, "ShareSubscriptions_ListSynchronizationDetails"],
  ["POST", `${SS}/listSynchronizations`, "ShareSubscriptions_ListSynchronizations"],
  ["GET", `${SS}/triggers`, "Triggers_ListByShareSubscription"],
  ["DELETE", `${SS}/triggers/{triggerName}`, "Triggers_Delete"],
  ["GET", `${SS}/triggers/{triggerName}`, "Triggers_Get"],
  ["PUT", `${SS}/triggers/{triggerName}`, "Triggers_Create"],
  ["GET", `${ACCT}/shares`, "Shares_ListByAccount"],
  ["DELETE", SHARE, "Shares_Delete"],
  ["GET", SHARE, "Shares_Get"],
  ["PUT", SHARE, "Shares_Create"],
  ["GET", `${SHARE}/dataSets`, "DataSets_ListByShare"],
  ["DELETE", `${SHARE}/dataSets/{dataSetName}`, "DataSets_Delete"],
  ["GET", `${SHARE}/dataSets/{dataSetName}`, "DataSets_Get"],
  ["PUT", `${SHARE}/dataSets/{dataSetName}`, "DataSets_Create"],
  ["GET", `${SHARE}/invitations`, "Invitations_ListByShare"],
  ["DELETE", `${SHARE}/invitations/{invitationName}`, "Invitations_Delete"],
  ["GET", `${SHARE}/invitations/{invitationName}`, "Invitations_Get"],
  ["PUT", `${SHARE}/invitations/{invitationName}`, "Invitations_Create"],
  ["POST", `${SHARE}/listSynchronizationDetails`, "Shares_ListSynchronizationDetails"],
  ["POST", `${SHARE}/listSynchronizations`, "Shares_ListSynchronizations"],
  ["GET", `${SHARE}/providerShareSubscriptions`, "ProviderShareSubscriptions_ListByShare"],
  ["GET", `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}`, "ProviderShareSubscriptions_GetByShare"],
  ["POST", `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}/reinstate`, "ProviderShareSubscriptions_Reinstate"],
  ["POST", `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}/revoke`, "ProviderShareSubscriptions_Revoke"],
  ["GET", `${SHARE}/synchronizationSettings`, "SynchronizationSettings_ListByShare"],
  ["DELETE", `${SHARE}/synchronizationSettings/{synchronizationSettingName}`, "SynchronizationSettings_Delete"],
  ["GET", `${SHARE}/synchronizationSettings/{synchronizationSettingName}`, "SynchronizationSettings_Get"],
  ["PUT", `${SHARE}/synchronizationSettings/{synchronizationSettingName}`, "SynchronizationSettings_Create"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Semantic role of an operation, for example `accounts.get`. */
export function roleOf(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  const lower = (value: string): string => `${value.charAt(0).toLowerCase()}${value.slice(1)}`;
  return `${lower(group)}.${lower(action)}`;
}

const ENDPOINT_BY_KEY = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

const ENDPOINT_BY_OPERATION = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

const OPERATION_BY_ROLE = new Map<string, string>(
  SDK_ENDPOINTS.map((endpoint) => [roleOf(endpoint.operationId), endpoint.operationId])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON object payload accepted by create/update operations. */
export type JsonBody = Readonly<Record<string, unknown>>;

/** One pageable result collection returned by the Data Share RP. */
export interface ListResult<T> {
  readonly value: readonly T[];
  readonly nextLink?: string;
}

/** Display metadata of one Data Share RP operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One entry of the operations catalogue. */
export interface OperationModel {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationDisplay;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Long-running operation envelope. */
export interface OperationResponse {
  readonly status: "Accepted" | "InProgress" | "TransientFailure" | "Succeeded" | "Failed" | "Canceled";
  readonly startTime?: string;
  readonly endTime?: string;
  readonly error?: DataShareErrorInfo;
}

/** Error body of the Data Share RP. */
export interface DataShareErrorInfo {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
  readonly details?: readonly DataShareErrorInfo[];
}

/** Envelope of an error response. */
export interface DataShareError {
  readonly error: DataShareErrorInfo;
}

/** Identity attached to a Data Share account. */
export interface Identity {
  readonly type?: "SystemAssigned";
  readonly principalId?: string;
  readonly tenantId?: string;
}

/** Account property bag. */
export interface AccountProperties {
  readonly createdAt?: string;
  readonly provisioningState?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A Data Share account. */
export interface Account {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly identity: Identity;
  readonly properties?: AccountProperties;
}

/** Update parameters for an account. */
export interface AccountUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Share subscription properties. */
export interface ShareSubscriptionProperties {
  readonly invitationId: string;
  readonly sourceShareLocation: string;
  readonly createdAt?: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly providerTenantName?: string;
  readonly provisioningState?: string;
  readonly shareDescription?: string;
  readonly shareKind?: "CopyBased" | "InPlace";
  readonly shareName?: string;
  readonly shareSubscriptionStatus?: "Active" | "Revoked" | "SourceDeleted" | "Revoking";
  readonly shareTerms?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A share subscription. */
export interface ShareSubscription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: ShareSubscriptionProperties;
}

/** Synchronization payload used to start or cancel a copy job. */
export interface Synchronize {
  readonly synchronizationMode?: "Incremental" | "FullSync";
}

/** A share subscription synchronization record. */
export interface ShareSubscriptionSynchronization {
  readonly synchronizationId: string;
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly message?: string;
  readonly startTime?: string;
  readonly status?: string;
  readonly synchronizationMode?: "Incremental" | "FullSync";
}

/** A share synchronization record. */
export interface ShareSynchronization {
  readonly consumerEmail?: string;
  readonly consumerName?: string;
  readonly consumerTenantName?: string;
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly message?: string;
  readonly startTime?: string;
  readonly status?: string;
  readonly synchronizationId?: string;
  readonly synchronizationMode?: "Incremental" | "FullSync";
}

/** Synchronization details at data set level. */
export interface SynchronizationDetails {
  readonly dataSetId?: string;
  readonly dataSetType?: string;
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly filesRead?: number;
  readonly filesWritten?: number;
  readonly message?: string;
  readonly name?: string;
  readonly rowsCopied?: number;
  readonly rowsRead?: number;
  readonly sizeRead?: number;
  readonly sizeWritten?: number;
  readonly startTime?: string;
  readonly status?: string;
  readonly vCore?: number;
}

/** A source share synchronization setting. */
export interface SourceShareSynchronizationSetting {
  readonly kind: "ScheduleBased";
  readonly recurrenceInterval?: "Hour" | "Day";
  readonly synchronizationTime?: string;
}

/** A synchronization setting. */
export interface SynchronizationSetting {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: "ScheduleBased";
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A trigger. */
export interface Trigger {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: "ScheduleBased";
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A share. */
export interface Share {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A data set. */
export interface DataSet {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A data set mapping. */
export interface DataSetMapping {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** An invitation to a share. */
export interface Invitation {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A consumer-side invitation. */
export interface ConsumerInvitation {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: Readonly<Record<string, unknown>>;
}

/** A consumer-side source data set. */
export interface ConsumerSourceDataSet {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A provider-side share subscription. */
export interface ProviderShareSubscription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
}

/** Query/body bag accepted by the generic operation runner. */
export interface OperationInput {
  /** Path parameters keyed by their OpenAPI placeholder name. */
  path?: Readonly<Record<string, string>>;
  /** Query parameters (the `api-version` default is applied automatically). */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  body?: unknown;
}

/** Options accepted by operations that only take `api-version`. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by operations scoped to a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by operations scoped to a subscription and resource group. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by operations scoped to an account. */
export interface AccountParams extends ResourceGroupParams {
  accountName: string;
}

/** Options accepted by operations scoped to a share subscription. */
export interface ShareSubscriptionParams extends AccountParams {
  shareSubscriptionName: string;
}

/** Options accepted by operations scoped to a data set mapping. */
export interface DataSetMappingParams extends ShareSubscriptionParams {
  dataSetMappingName: string;
}

/** Options accepted by operations scoped to a trigger. */
export interface TriggerParams extends ShareSubscriptionParams {
  triggerName: string;
}

/** Options accepted by operations scoped to a share. */
export interface ShareParams extends AccountParams {
  shareName: string;
}

/** Options accepted by operations scoped to a data set. */
export interface DataSetParams extends ShareParams {
  dataSetName: string;
}

/** Options accepted by operations scoped to an invitation. */
export interface InvitationParams extends ShareParams {
  invitationName: string;
}

/** Options accepted by operations scoped to a synchronization setting. */
export interface SynchronizationSettingParams extends ShareParams {
  synchronizationSettingName: string;
}

/** Options accepted by operations scoped to a provider share subscription. */
export interface ProviderShareSubscriptionParams extends ShareParams {
  providerShareSubscriptionId: string;
}

/** Options accepted by the consumer invitation operations. */
export interface ConsumerInvitationParams {
  location: string;
  invitationId: string;
  apiVersion?: string;
}

/** Options accepted by `ConsumerInvitations_RejectInvitation`. */
export interface RejectInvitationParams {
  location: string;
  body: JsonBody;
  apiVersion?: string;
}

/** Options accepted by the paged list operations. */
export interface PagedParams {
  skipToken?: string;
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
const DEFAULT_API_VERSION = "2019-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

function expandPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(PATH_PARAM, (_match, rawName: string) => {
    const value = values[rawName];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${rawName}`);
    }
    return assertSafePathValue(value, rawName);
  });
}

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

function queryText(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return String(value);
}

/**
 * Typed client for the Azure Data Share Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = assertSafeBaseUrl(rawBase).toString().replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      assertHeaderName(name);
      sanitizeHeaderValue(value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.toString().replace(/\/$/, "")}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const text = queryText(value);
      if (text !== undefined) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Resolve the {@link EndpointSpec} for a method and templated path. */
  endpoint(method: string, path: string): EndpointSpec {
    const found = ENDPOINT_BY_KEY.get(`${method.toUpperCase()} ${path}`);
    if (!found) {
      throw new Error(`Unknown endpoint: ${method.toUpperCase()} ${path}`);
    }
    return found;
  }

  /** Resolve the {@link EndpointSpec} for an `operationId`. */
  operation(operationId: string): EndpointSpec {
    const found = ENDPOINT_BY_OPERATION.get(operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /** Resolve the {@link EndpointSpec} for a semantic role such as `accounts.get`. */
  operationByRole(role: string): EndpointSpec {
    const operationId = OPERATION_BY_ROLE.get(role);
    if (operationId === undefined) {
      throw new Error(`Unknown operation role: ${role}`);
    }
    return this.operation(operationId);
  }

  /** Execute any of the 100% covered OpenAPI operations by `operationId`. */
  async invoke<T = unknown>(
    operationId: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = this.operation(operationId);
    const path = expandPath(endpoint.path, input.path ?? {});
    const query: Record<string, QueryValue> = { ...(input.query ?? {}) };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    return this.request<T>(endpoint.method, path, query, input.body, options);
  }

  /** Execute an operation by semantic role (`accounts.get`) with path and query values. */
  async call<T = unknown>(
    role: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = this.operationByRole(role);
    return this.invoke<T>(endpoint.operationId, input, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJson(body, "request body");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertHeaderName(key);
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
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
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, [this.accessToken]),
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
        if (error instanceof Error) {
          throw new Error(redact(error.message, [this.accessToken]));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message, [this.accessToken]));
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

/** Operation table: one row per OpenAPI operation, in document order. */
export const ENDPOINTS: readonly EndpointSpec[] = SDK_ENDPOINTS;

/** Typed convenience methods, one per OpenAPI operation, backed by `call`. */
export interface OrchidClient {
  operationsList(params?: ApiVersionParams & PagedParams): Promise<ListResult<OperationModel>>;
  consumerInvitationsListInvitations(params?: ApiVersionParams & PagedParams): Promise<ListResult<ConsumerInvitation>>;
  consumerInvitationsGet(params: ConsumerInvitationParams): Promise<ConsumerInvitation>;
  consumerInvitationsRejectInvitation(params: RejectInvitationParams): Promise<ConsumerInvitation>;
  accountsListBySubscription(params: SubscriptionParams & PagedParams): Promise<ListResult<Account>>;
  accountsListByResourceGroup(params: ResourceGroupParams & PagedParams): Promise<ListResult<Account>>;
  accountsGet(params: AccountParams): Promise<Account>;
  accountsCreate(params: AccountParams & { body: JsonBody }): Promise<Account>;
  accountsUpdate(params: AccountParams & { body: AccountUpdateParameters }): Promise<Account>;
  accountsDelete(params: AccountParams): Promise<OperationResponse | undefined>;
  shareSubscriptionsListByAccount(params: AccountParams & PagedParams): Promise<ListResult<ShareSubscription>>;
  shareSubscriptionsGet(params: ShareSubscriptionParams): Promise<ShareSubscription>;
  shareSubscriptionsCreate(params: ShareSubscriptionParams & { body: JsonBody }): Promise<ShareSubscription>;
  shareSubscriptionsDelete(params: ShareSubscriptionParams): Promise<OperationResponse | undefined>;
  consumerSourceDataSetsListByShareSubscription(
    params: ShareSubscriptionParams & PagedParams
  ): Promise<ListResult<ConsumerSourceDataSet>>;
  shareSubscriptionsSynchronize(
    params: ShareSubscriptionParams & { body: Synchronize }
  ): Promise<ShareSubscriptionSynchronization>;
  shareSubscriptionsCancelSynchronization(
    params: ShareSubscriptionParams & { body: JsonBody }
  ): Promise<ShareSubscriptionSynchronization>;
  shareSubscriptionsListSourceShareSynchronizationSettings(
    params: ShareSubscriptionParams & PagedParams
  ): Promise<ListResult<SourceShareSynchronizationSetting>>;
  shareSubscriptionsListSynchronizationDetails(
    params: ShareSubscriptionParams & PagedParams & { body: JsonBody }
  ): Promise<ListResult<SynchronizationDetails>>;
  shareSubscriptionsListSynchronizations(
    params: ShareSubscriptionParams & PagedParams
  ): Promise<ListResult<ShareSubscriptionSynchronization>>;
  dataSetMappingsListByShareSubscription(params: ShareSubscriptionParams & PagedParams): Promise<ListResult<DataSetMapping>>;
  dataSetMappingsGet(params: DataSetMappingParams): Promise<DataSetMapping>;
  dataSetMappingsCreate(params: DataSetMappingParams & { body: JsonBody }): Promise<DataSetMapping>;
  dataSetMappingsDelete(params: DataSetMappingParams): Promise<undefined>;
  triggersListByShareSubscription(params: ShareSubscriptionParams & PagedParams): Promise<ListResult<Trigger>>;
  triggersGet(params: TriggerParams): Promise<Trigger>;
  triggersCreate(params: TriggerParams & { body: JsonBody }): Promise<Trigger>;
  triggersDelete(params: TriggerParams): Promise<OperationResponse | undefined>;
  sharesListByAccount(params: AccountParams & PagedParams): Promise<ListResult<Share>>;
  sharesGet(params: ShareParams): Promise<Share>;
  sharesCreate(params: ShareParams & { body: JsonBody }): Promise<Share>;
  sharesDelete(params: ShareParams): Promise<OperationResponse | undefined>;
  dataSetsListByShare(params: ShareParams & PagedParams): Promise<ListResult<DataSet>>;
  dataSetsGet(params: DataSetParams): Promise<DataSet>;
  dataSetsCreate(params: DataSetParams & { body: JsonBody }): Promise<DataSet>;
  dataSetsDelete(params: DataSetParams): Promise<undefined>;
  invitationsListByShare(params: ShareParams & PagedParams): Promise<ListResult<Invitation>>;
  invitationsGet(params: InvitationParams): Promise<Invitation>;
  invitationsCreate(params: InvitationParams & { body: JsonBody }): Promise<Invitation>;
  invitationsDelete(params: InvitationParams): Promise<undefined>;
  sharesListSynchronizationDetails(
    params: ShareParams & PagedParams & { body: JsonBody }
  ): Promise<ListResult<SynchronizationDetails>>;
  sharesListSynchronizations(params: ShareParams & PagedParams): Promise<ListResult<ShareSynchronization>>;
  providerShareSubscriptionsListByShare(params: ShareParams & PagedParams): Promise<ListResult<ProviderShareSubscription>>;
  providerShareSubscriptionsGetByShare(params: ProviderShareSubscriptionParams): Promise<ProviderShareSubscription>;
  providerShareSubscriptionsReinstate(params: ProviderShareSubscriptionParams): Promise<ProviderShareSubscription>;
  providerShareSubscriptionsRevoke(params: ProviderShareSubscriptionParams): Promise<ProviderShareSubscription>;
  synchronizationSettingsListByShare(params: ShareParams & PagedParams): Promise<ListResult<SynchronizationSetting>>;
  synchronizationSettingsGet(params: SynchronizationSettingParams): Promise<SynchronizationSetting>;
  synchronizationSettingsCreate(params: SynchronizationSettingParams & { body: JsonBody }): Promise<SynchronizationSetting>;
  synchronizationSettingsDelete(params: SynchronizationSettingParams): Promise<OperationResponse | undefined>;
}

function queryOf(params: { apiVersion?: string; skipToken?: string }): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (params.apiVersion !== undefined) {
    query["api-version"] = params.apiVersion;
  }
  if (params.skipToken !== undefined) {
    query["$skipToken"] = params.skipToken;
  }
  return query;
}

function accountPath(params: AccountParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    accountName: params.accountName,
  };
}

function shareSubscriptionPath(params: ShareSubscriptionParams): Record<string, string> {
  return { ...accountPath(params), shareSubscriptionName: params.shareSubscriptionName };
}

function sharePath(params: ShareParams): Record<string, string> {
  return { ...accountPath(params), shareName: params.shareName };
}

const proto = OrchidClient.prototype;

proto.operationsList = function (params = {}) {
  return this.call("operations.list", { query: queryOf(params) });
};
proto.consumerInvitationsListInvitations = function (params = {}) {
  return this.call("consumerInvitations.listInvitations", { query: queryOf(params) });
};
proto.consumerInvitationsGet = function (params) {
  return this.call("consumerInvitations.get", {
    path: { location: params.location, invitationId: params.invitationId },
    query: queryOf(params),
  });
};
proto.consumerInvitationsRejectInvitation = function (params) {
  return this.call("consumerInvitations.rejectInvitation", {
    path: { location: params.location },
    query: queryOf(params),
    body: params.body,
  });
};
proto.accountsListBySubscription = function (params) {
  return this.call("accounts.listBySubscription", {
    path: { subscriptionId: params.subscriptionId },
    query: queryOf(params),
  });
};
proto.accountsListByResourceGroup = function (params) {
  return this.call("accounts.listByResourceGroup", {
    path: { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
    query: queryOf(params),
  });
};
proto.accountsGet = function (params) {
  return this.call("accounts.get", { path: accountPath(params), query: queryOf(params) });
};
proto.accountsCreate = function (params) {
  return this.call("accounts.create", { path: accountPath(params), query: queryOf(params), body: params.body });
};
proto.accountsUpdate = function (params) {
  return this.call("accounts.update", { path: accountPath(params), query: queryOf(params), body: params.body });
};
proto.accountsDelete = function (params) {
  return this.call("accounts.delete", { path: accountPath(params), query: queryOf(params) });
};
proto.shareSubscriptionsListByAccount = function (params) {
  return this.call("shareSubscriptions.listByAccount", { path: accountPath(params), query: queryOf(params) });
};
proto.shareSubscriptionsGet = function (params) {
  return this.call("shareSubscriptions.get", { path: shareSubscriptionPath(params), query: queryOf(params) });
};
proto.shareSubscriptionsCreate = function (params) {
  return this.call("shareSubscriptions.create", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
    body: params.body,
  });
};
proto.shareSubscriptionsDelete = function (params) {
  return this.call("shareSubscriptions.delete", { path: shareSubscriptionPath(params), query: queryOf(params) });
};
proto.consumerSourceDataSetsListByShareSubscription = function (params) {
  return this.call("consumerSourceDataSets.listByShareSubscription", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
  });
};
proto.shareSubscriptionsSynchronize = function (params) {
  return this.call("shareSubscriptions.synchronize", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
    body: params.body,
  });
};
proto.shareSubscriptionsCancelSynchronization = function (params) {
  return this.call("shareSubscriptions.cancelSynchronization", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
    body: params.body,
  });
};
proto.shareSubscriptionsListSourceShareSynchronizationSettings = function (params) {
  return this.call("shareSubscriptions.listSourceShareSynchronizationSettings", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
  });
};
proto.shareSubscriptionsListSynchronizationDetails = function (params) {
  return this.call("shareSubscriptions.listSynchronizationDetails", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
    body: params.body,
  });
};
proto.shareSubscriptionsListSynchronizations = function (params) {
  return this.call("shareSubscriptions.listSynchronizations", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
  });
};
proto.dataSetMappingsListByShareSubscription = function (params) {
  return this.call("dataSetMappings.listByShareSubscription", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
  });
};
proto.dataSetMappingsGet = function (params) {
  return this.call("dataSetMappings.get", {
    path: { ...shareSubscriptionPath(params), dataSetMappingName: params.dataSetMappingName },
    query: queryOf(params),
  });
};
proto.dataSetMappingsCreate = function (params) {
  return this.call("dataSetMappings.create", {
    path: { ...shareSubscriptionPath(params), dataSetMappingName: params.dataSetMappingName },
    query: queryOf(params),
    body: params.body,
  });
};
proto.dataSetMappingsDelete = function (params) {
  return this.call("dataSetMappings.delete", {
    path: { ...shareSubscriptionPath(params), dataSetMappingName: params.dataSetMappingName },
    query: queryOf(params),
  });
};
proto.triggersListByShareSubscription = function (params) {
  return this.call("triggers.listByShareSubscription", {
    path: shareSubscriptionPath(params),
    query: queryOf(params),
  });
};
proto.triggersGet = function (params) {
  return this.call("triggers.get", {
    path: { ...shareSubscriptionPath(params), triggerName: params.triggerName },
    query: queryOf(params),
  });
};
proto.triggersCreate = function (params) {
  return this.call("triggers.create", {
    path: { ...shareSubscriptionPath(params), triggerName: params.triggerName },
    query: queryOf(params),
    body: params.body,
  });
};
proto.triggersDelete = function (params) {
  return this.call("triggers.delete", {
    path: { ...shareSubscriptionPath(params), triggerName: params.triggerName },
    query: queryOf(params),
  });
};
proto.sharesListByAccount = function (params) {
  return this.call("shares.listByAccount", { path: accountPath(params), query: queryOf(params) });
};
proto.sharesGet = function (params) {
  return this.call("shares.get", { path: sharePath(params), query: queryOf(params) });
};
proto.sharesCreate = function (params) {
  return this.call("shares.create", { path: sharePath(params), query: queryOf(params), body: params.body });
};
proto.sharesDelete = function (params) {
  return this.call("shares.delete", { path: sharePath(params), query: queryOf(params) });
};
proto.dataSetsListByShare = function (params) {
  return this.call("dataSets.listByShare", { path: sharePath(params), query: queryOf(params) });
};
proto.dataSetsGet = function (params) {
  return this.call("dataSets.get", {
    path: { ...sharePath(params), dataSetName: params.dataSetName },
    query: queryOf(params),
  });
};
proto.dataSetsCreate = function (params) {
  return this.call("dataSets.create", {
    path: { ...sharePath(params), dataSetName: params.dataSetName },
    query: queryOf(params),
    body: params.body,
  });
};
proto.dataSetsDelete = function (params) {
  return this.call("dataSets.delete", {
    path: { ...sharePath(params), dataSetName: params.dataSetName },
    query: queryOf(params),
  });
};
proto.invitationsListByShare = function (params) {
  return this.call("invitations.listByShare", { path: sharePath(params), query: queryOf(params) });
};
proto.invitationsGet = function (params) {
  return this.call("invitations.get", {
    path: { ...sharePath(params), invitationName: params.invitationName },
    query: queryOf(params),
  });
};
proto.invitationsCreate = function (params) {
  return this.call("invitations.create", {
    path: { ...sharePath(params), invitationName: params.invitationName },
    query: queryOf(params),
    body: params.body,
  });
};
proto.invitationsDelete = function (params) {
  return this.call("invitations.delete", {
    path: { ...sharePath(params), invitationName: params.invitationName },
    query: queryOf(params),
  });
};
proto.sharesListSynchronizationDetails = function (params) {
  return this.call("shares.listSynchronizationDetails", {
    path: sharePath(params),
    query: queryOf(params),
    body: params.body,
  });
};
proto.sharesListSynchronizations = function (params) {
  return this.call("shares.listSynchronizations", { path: sharePath(params), query: queryOf(params) });
};
proto.providerShareSubscriptionsListByShare = function (params) {
  return this.call("providerShareSubscriptions.listByShare", { path: sharePath(params), query: queryOf(params) });
};
proto.providerShareSubscriptionsGetByShare = function (params) {
  return this.call("providerShareSubscriptions.getByShare", {
    path: { ...sharePath(params), providerShareSubscriptionId: params.providerShareSubscriptionId },
    query: queryOf(params),
  });
};
proto.providerShareSubscriptionsReinstate = function (params) {
  return this.call("providerShareSubscriptions.reinstate", {
    path: { ...sharePath(params), providerShareSubscriptionId: params.providerShareSubscriptionId },
    query: queryOf(params),
  });
};
proto.providerShareSubscriptionsRevoke = function (params) {
  return this.call("providerShareSubscriptions.revoke", {
    path: { ...sharePath(params), providerShareSubscriptionId: params.providerShareSubscriptionId },
    query: queryOf(params),
  });
};
proto.synchronizationSettingsListByShare = function (params) {
  return this.call("synchronizationSettings.listByShare", { path: sharePath(params), query: queryOf(params) });
};
proto.synchronizationSettingsGet = function (params) {
  return this.call("synchronizationSettings.get", {
    path: { ...sharePath(params), synchronizationSettingName: params.synchronizationSettingName },
    query: queryOf(params),
  });
};
proto.synchronizationSettingsCreate = function (params) {
  return this.call("synchronizationSettings.create", {
    path: { ...sharePath(params), synchronizationSettingName: params.synchronizationSettingName },
    query: queryOf(params),
    body: params.body,
  });
};
proto.synchronizationSettingsDelete = function (params) {
  return this.call("synchronizationSettings.delete", {
    path: { ...sharePath(params), synchronizationSettingName: params.synchronizationSettingName },
    query: queryOf(params),
  });
};
