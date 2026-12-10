/**
 * Zero-dependency TypeScript SDK for the Azure Data Share Resource Provider
 * (`apisguru-apis-azure.com-datashare-datashare-2019-11-01-swagger`).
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
    path: "/providers/Microsoft.DataShare/ListInvitations",
    operationId: "ConsumerInvitations_ListInvitations",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.DataShare/locations/{location}/RejectInvitation",
    operationId: "ConsumerInvitations_RejectInvitation",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}",
    operationId: "ConsumerInvitations_Get",
  },
  { method: "GET", path: "/providers/Microsoft.DataShare/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts",
    operationId: "Accounts_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}",
    operationId: "Accounts_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions",
    operationId: "ShareSubscriptions_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}",
    operationId: "ShareSubscriptions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}",
    operationId: "ShareSubscriptions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}",
    operationId: "ShareSubscriptions_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/ConsumerSourceDataSets",
    operationId: "ConsumerSourceDataSets_ListByShareSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/Synchronize",
    operationId: "ShareSubscriptions_Synchronize",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/cancelSynchronization",
    operationId: "ShareSubscriptions_CancelSynchronization",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings",
    operationId: "DataSetMappings_ListByShareSubscription",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings/{dataSetMappingName}",
    operationId: "DataSetMappings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings/{dataSetMappingName}",
    operationId: "DataSetMappings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings/{dataSetMappingName}",
    operationId: "DataSetMappings_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/listSourceShareSynchronizationSettings",
    operationId: "ShareSubscriptions_ListSourceShareSynchronizationSettings",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/listSynchronizationDetails",
    operationId: "ShareSubscriptions_ListSynchronizationDetails",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/listSynchronizations",
    operationId: "ShareSubscriptions_ListSynchronizations",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/triggers",
    operationId: "Triggers_ListByShareSubscription",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/triggers/{triggerName}",
    operationId: "Triggers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/triggers/{triggerName}",
    operationId: "Triggers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/triggers/{triggerName}",
    operationId: "Triggers_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares",
    operationId: "Shares_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}",
    operationId: "Shares_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}",
    operationId: "Shares_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}",
    operationId: "Shares_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/dataSets",
    operationId: "DataSets_ListByShare",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/dataSets/{dataSetName}",
    operationId: "DataSets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/dataSets/{dataSetName}",
    operationId: "DataSets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/dataSets/{dataSetName}",
    operationId: "DataSets_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/invitations",
    operationId: "Invitations_ListByShare",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/invitations/{invitationName}",
    operationId: "Invitations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/invitations/{invitationName}",
    operationId: "Invitations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/invitations/{invitationName}",
    operationId: "Invitations_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/listSynchronizationDetails",
    operationId: "Shares_ListSynchronizationDetails",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/listSynchronizations",
    operationId: "Shares_ListSynchronizations",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/providerShareSubscriptions",
    operationId: "ProviderShareSubscriptions_ListByShare",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/providerShareSubscriptions/{providerShareSubscriptionId}",
    operationId: "ProviderShareSubscriptions_GetByShare",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/providerShareSubscriptions/{providerShareSubscriptionId}/reinstate",
    operationId: "ProviderShareSubscriptions_Reinstate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/providerShareSubscriptions/{providerShareSubscriptionId}/revoke",
    operationId: "ProviderShareSubscriptions_Revoke",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/synchronizationSettings",
    operationId: "SynchronizationSettings_ListByShare",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/synchronizationSettings/{synchronizationSettingName}",
    operationId: "SynchronizationSettings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/synchronizationSettings/{synchronizationSettingName}",
    operationId: "SynchronizationSettings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/synchronizationSettings/{synchronizationSettingName}",
    operationId: "SynchronizationSettings_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function expandPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(PATH_PARAM, (_match, rawName: string) => {
    const value = values[rawName];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${rawName}`);
    }
    return encodeSegment(value, rawName);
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

/** Endpoint lookup keyed by `METHOD path`. */
const ENDPOINT_BY_KEY = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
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

  /** Resolve the {@link EndpointSpec} for a method and templated path. */
  endpoint(method: string, path: string): EndpointSpec {
    const found = ENDPOINT_BY_KEY.get(`${method.toUpperCase()} ${path}`);
    if (!found) {
      throw new Error(`Unknown endpoint: ${method.toUpperCase()} ${path}`);
    }
    return found;
  }

  /** Execute any of the 100% covered OpenAPI operations by `operationId`. */
  async invoke<T = unknown>(
    operationId: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const path = expandPath(endpoint.path, input.path ?? {});
    const query: Record<string, QueryValue> = { ...(input.query ?? {}) };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    return this.request<T>(endpoint.method, path, query, input.body, options);
  }

  /** `GET /providers/Microsoft.DataShare/operations` — list available operations. */
  async operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<ListResult<OperationModel>> {
    return this.invoke<ListResult<OperationModel>>(
      "Operations_List",
      { query: { "api-version": params.apiVersion ?? this.apiVersion } },
      options
    );
  }

  /** `GET /providers/Microsoft.DataShare/ListInvitations` — list consumer invitations. */
  async consumerInvitationsListInvitations(
    params: PagedParams & ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<ConsumerInvitation>> {
    return this.invoke<ListResult<ConsumerInvitation>>(
      "ConsumerInvitations_ListInvitations",
      { query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken } },
      options
    );
  }

  /** `GET .../consumerInvitations/{invitationId}` — get a consumer invitation. */
  async consumerInvitationsGet(
    params: ConsumerInvitationParams,
    options: RequestOptions = {}
  ): Promise<ConsumerInvitation> {
    return this.invoke<ConsumerInvitation>(
      "ConsumerInvitations_Get",
      {
        path: { location: params.location, invitationId: params.invitationId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** `POST .../RejectInvitation` — reject a consumer invitation. */
  async consumerInvitationsRejectInvitation(
    params: RejectInvitationParams,
    options: RequestOptions = {}
  ): Promise<ConsumerInvitation> {
    return this.invoke<ConsumerInvitation>(
      "ConsumerInvitations_RejectInvitation",
      {
        path: { location: params.location },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body: params.body,
      },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts` — list accounts. */
  async accountsListBySubscription(
    params: SubscriptionParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Account>> {
    return this.invoke<ListResult<Account>>(
      "Accounts_ListBySubscription",
      {
        path: { subscriptionId: params.subscriptionId },
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts` — list accounts in a group. */
  async accountsListByResourceGroup(
    params: ResourceGroupParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Account>> {
    return this.invoke<ListResult<Account>>(
      "Accounts_ListByResourceGroup",
      {
        path: { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../accounts/{accountName}` — get an account. */
  async accountsGet(params: AccountParams, options: RequestOptions = {}): Promise<Account> {
    return this.invoke<Account>("Accounts_Get", this.accountInput(params), options);
  }

  /** `PUT .../accounts/{accountName}` — create an account. */
  async accountsCreate(
    params: AccountParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.invoke<Account>("Accounts_Create", { ...this.accountInput(params), body: params.body }, options);
  }

  /** `PATCH .../accounts/{accountName}` — update an account. */
  async accountsUpdate(
    params: AccountParams & { body: AccountUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.invoke<Account>("Accounts_Update", { ...this.accountInput(params), body: params.body }, options);
  }

  /** `DELETE .../accounts/{accountName}` — delete an account. */
  async accountsDelete(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.invoke<OperationResponse | undefined>("Accounts_Delete", this.accountInput(params), options);
  }

  /** `GET .../shareSubscriptions` — list share subscriptions in an account. */
  async shareSubscriptionsListByAccount(
    params: AccountParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ShareSubscription>> {
    return this.invoke<ListResult<ShareSubscription>>(
      "ShareSubscriptions_ListByAccount",
      {
        path: this.accountPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../shareSubscriptions/{shareSubscriptionName}` — get a share subscription. */
  async shareSubscriptionsGet(
    params: ShareSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ShareSubscription> {
    return this.invoke<ShareSubscription>(
      "ShareSubscriptions_Get",
      this.shareSubscriptionInput(params),
      options
    );
  }

  /** `PUT .../shareSubscriptions/{shareSubscriptionName}` — create a share subscription. */
  async shareSubscriptionsCreate(
    params: ShareSubscriptionParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<ShareSubscription> {
    return this.invoke<ShareSubscription>(
      "ShareSubscriptions_Create",
      { ...this.shareSubscriptionInput(params), body: params.body },
      options
    );
  }

  /** `DELETE .../shareSubscriptions/{shareSubscriptionName}` — delete a share subscription. */
  async shareSubscriptionsDelete(
    params: ShareSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.invoke<OperationResponse | undefined>(
      "ShareSubscriptions_Delete",
      this.shareSubscriptionInput(params),
      options
    );
  }

  /** `GET .../ConsumerSourceDataSets` — list source data sets of a share subscription. */
  async consumerSourceDataSetsListByShareSubscription(
    params: ShareSubscriptionParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ConsumerSourceDataSet>> {
    return this.invoke<ListResult<ConsumerSourceDataSet>>(
      "ConsumerSourceDataSets_ListByShareSubscription",
      {
        path: this.shareSubscriptionPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `POST .../Synchronize` — initiate a copy. */
  async shareSubscriptionsSynchronize(
    params: ShareSubscriptionParams & { body: Synchronize },
    options: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronization> {
    return this.invoke<ShareSubscriptionSynchronization>(
      "ShareSubscriptions_Synchronize",
      { ...this.shareSubscriptionInput(params), body: params.body },
      options
    );
  }

  /** `POST .../cancelSynchronization` — request to cancel a synchronization. */
  async shareSubscriptionsCancelSynchronization(
    params: ShareSubscriptionParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronization> {
    return this.invoke<ShareSubscriptionSynchronization>(
      "ShareSubscriptions_CancelSynchronization",
      { ...this.shareSubscriptionInput(params), body: params.body },
      options
    );
  }

  /** `GET .../listSourceShareSynchronizationSettings` — get source share sync settings. */
  async shareSubscriptionsListSourceShareSynchronizationSettings(
    params: ShareSubscriptionParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<SourceShareSynchronizationSetting>> {
    return this.invoke<ListResult<SourceShareSynchronizationSetting>>(
      "ShareSubscriptions_ListSourceShareSynchronizationSettings",
      {
        path: this.shareSubscriptionPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `POST .../listSynchronizationDetails` — list data set level sync details. */
  async shareSubscriptionsListSynchronizationDetails(
    params: ShareSubscriptionParams & PagedParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<ListResult<SynchronizationDetails>> {
    return this.invoke<ListResult<SynchronizationDetails>>(
      "ShareSubscriptions_ListSynchronizationDetails",
      {
        path: this.shareSubscriptionPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
        body: params.body,
      },
      options
    );
  }

  /** `POST .../listSynchronizations` — list synchronizations of a share subscription. */
  async shareSubscriptionsListSynchronizations(
    params: ShareSubscriptionParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ShareSubscriptionSynchronization>> {
    return this.invoke<ListResult<ShareSubscriptionSynchronization>>(
      "ShareSubscriptions_ListSynchronizations",
      {
        path: this.shareSubscriptionPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../shareSubscriptions/{name}/dataSetMappings` — list data set mappings. */
  async dataSetMappingsListByShareSubscription(
    params: ShareSubscriptionParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<DataSetMapping>> {
    return this.invoke<ListResult<DataSetMapping>>(
      "DataSetMappings_ListByShareSubscription",
      {
        path: this.shareSubscriptionPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../dataSetMappings/{dataSetMappingName}` — get a data set mapping. */
  async dataSetMappingsGet(
    params: DataSetMappingParams,
    options: RequestOptions = {}
  ): Promise<DataSetMapping> {
    return this.invoke<DataSetMapping>("DataSetMappings_Get", this.dataSetMappingInput(params), options);
  }

  /** `PUT .../dataSetMappings/{dataSetMappingName}` — create a data set mapping. */
  async dataSetMappingsCreate(
    params: DataSetMappingParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<DataSetMapping> {
    return this.invoke<DataSetMapping>(
      "DataSetMappings_Create",
      { ...this.dataSetMappingInput(params), body: params.body },
      options
    );
  }

  /** `DELETE .../dataSetMappings/{dataSetMappingName}` — delete a data set mapping. */
  async dataSetMappingsDelete(
    params: DataSetMappingParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.invoke<undefined>("DataSetMappings_Delete", this.dataSetMappingInput(params), options);
  }

  /** `GET .../shareSubscriptions/{name}/triggers` — list triggers. */
  async triggersListByShareSubscription(
    params: ShareSubscriptionParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Trigger>> {
    return this.invoke<ListResult<Trigger>>(
      "Triggers_ListByShareSubscription",
      {
        path: this.shareSubscriptionPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../triggers/{triggerName}` — get a trigger. */
  async triggersGet(params: TriggerParams, options: RequestOptions = {}): Promise<Trigger> {
    return this.invoke<Trigger>("Triggers_Get", this.triggerInput(params), options);
  }

  /** `PUT .../triggers/{triggerName}` — create a trigger. */
  async triggersCreate(
    params: TriggerParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<Trigger> {
    return this.invoke<Trigger>("Triggers_Create", { ...this.triggerInput(params), body: params.body }, options);
  }

  /** `DELETE .../triggers/{triggerName}` — delete a trigger. */
  async triggersDelete(
    params: TriggerParams,
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.invoke<OperationResponse | undefined>("Triggers_Delete", this.triggerInput(params), options);
  }

  /** `GET .../shares` — list shares in an account. */
  async sharesListByAccount(
    params: AccountParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Share>> {
    return this.invoke<ListResult<Share>>(
      "Shares_ListByAccount",
      {
        path: this.accountPath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../shares/{shareName}` — get a share. */
  async sharesGet(params: ShareParams, options: RequestOptions = {}): Promise<Share> {
    return this.invoke<Share>("Shares_Get", this.shareInput(params), options);
  }

  /** `PUT .../shares/{shareName}` — create a share. */
  async sharesCreate(
    params: ShareParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<Share> {
    return this.invoke<Share>("Shares_Create", { ...this.shareInput(params), body: params.body }, options);
  }

  /** `DELETE .../shares/{shareName}` — delete a share. */
  async sharesDelete(
    params: ShareParams,
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.invoke<OperationResponse | undefined>("Shares_Delete", this.shareInput(params), options);
  }

  /** `GET .../shares/{shareName}/dataSets` — list data sets in a share. */
  async dataSetsListByShare(
    params: ShareParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<DataSet>> {
    return this.invoke<ListResult<DataSet>>(
      "DataSets_ListByShare",
      {
        path: this.sharePath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../dataSets/{dataSetName}` — get a data set. */
  async dataSetsGet(params: DataSetParams, options: RequestOptions = {}): Promise<DataSet> {
    return this.invoke<DataSet>("DataSets_Get", this.dataSetInput(params), options);
  }

  /** `PUT .../dataSets/{dataSetName}` — create a data set. */
  async dataSetsCreate(
    params: DataSetParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<DataSet> {
    return this.invoke<DataSet>("DataSets_Create", { ...this.dataSetInput(params), body: params.body }, options);
  }

  /** `DELETE .../dataSets/{dataSetName}` — delete a data set. */
  async dataSetsDelete(
    params: DataSetParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.invoke<undefined>("DataSets_Delete", this.dataSetInput(params), options);
  }

  /** `GET .../shares/{shareName}/invitations` — list invitations in a share. */
  async invitationsListByShare(
    params: ShareParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Invitation>> {
    return this.invoke<ListResult<Invitation>>(
      "Invitations_ListByShare",
      {
        path: this.sharePath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../invitations/{invitationName}` — get an invitation. */
  async invitationsGet(params: InvitationParams, options: RequestOptions = {}): Promise<Invitation> {
    return this.invoke<Invitation>("Invitations_Get", this.invitationInput(params), options);
  }

  /** `PUT .../invitations/{invitationName}` — create an invitation. */
  async invitationsCreate(
    params: InvitationParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<Invitation> {
    return this.invoke<Invitation>(
      "Invitations_Create",
      { ...this.invitationInput(params), body: params.body },
      options
    );
  }

  /** `DELETE .../invitations/{invitationName}` — delete an invitation. */
  async invitationsDelete(
    params: InvitationParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.invoke<undefined>("Invitations_Delete", this.invitationInput(params), options);
  }

  /** `POST .../shares/{shareName}/listSynchronizationDetails` — list sync details of a share. */
  async sharesListSynchronizationDetails(
    params: ShareParams & PagedParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<ListResult<SynchronizationDetails>> {
    return this.invoke<ListResult<SynchronizationDetails>>(
      "Shares_ListSynchronizationDetails",
      {
        path: this.sharePath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
        body: params.body,
      },
      options
    );
  }

  /** `POST .../shares/{shareName}/listSynchronizations` — list synchronizations of a share. */
  async sharesListSynchronizations(
    params: ShareParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ShareSynchronization>> {
    return this.invoke<ListResult<ShareSynchronization>>(
      "Shares_ListSynchronizations",
      {
        path: this.sharePath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../providerShareSubscriptions` — list share subs of a provider share. */
  async providerShareSubscriptionsListByShare(
    params: ShareParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ProviderShareSubscription>> {
    return this.invoke<ListResult<ProviderShareSubscription>>(
      "ProviderShareSubscriptions_ListByShare",
      {
        path: this.sharePath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../providerShareSubscriptions/{id}` — get a provider share subscription. */
  async providerShareSubscriptionsGetByShare(
    params: ProviderShareSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.invoke<ProviderShareSubscription>(
      "ProviderShareSubscriptions_GetByShare",
      this.providerShareSubscriptionInput(params),
      options
    );
  }

  /** `POST .../providerShareSubscriptions/{id}/reinstate` — reinstate a share subscription. */
  async providerShareSubscriptionsReinstate(
    params: ProviderShareSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.invoke<ProviderShareSubscription>(
      "ProviderShareSubscriptions_Reinstate",
      this.providerShareSubscriptionInput(params),
      options
    );
  }

  /** `POST .../providerShareSubscriptions/{id}/revoke` — revoke a share subscription. */
  async providerShareSubscriptionsRevoke(
    params: ProviderShareSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.invoke<ProviderShareSubscription>(
      "ProviderShareSubscriptions_Revoke",
      this.providerShareSubscriptionInput(params),
      options
    );
  }

  /** `GET .../shares/{shareName}/synchronizationSettings` — list sync settings. */
  async synchronizationSettingsListByShare(
    params: ShareParams & PagedParams,
    options: RequestOptions = {}
  ): Promise<ListResult<SynchronizationSetting>> {
    return this.invoke<ListResult<SynchronizationSetting>>(
      "SynchronizationSettings_ListByShare",
      {
        path: this.sharePath(params),
        query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      },
      options
    );
  }

  /** `GET .../synchronizationSettings/{name}` — get a synchronization setting. */
  async synchronizationSettingsGet(
    params: SynchronizationSettingParams,
    options: RequestOptions = {}
  ): Promise<SynchronizationSetting> {
    return this.invoke<SynchronizationSetting>(
      "SynchronizationSettings_Get",
      this.synchronizationSettingInput(params),
      options
    );
  }

  /** `PUT .../synchronizationSettings/{name}` — create or update a synchronization setting. */
  async synchronizationSettingsCreate(
    params: SynchronizationSettingParams & { body: JsonBody },
    options: RequestOptions = {}
  ): Promise<SynchronizationSetting> {
    return this.invoke<SynchronizationSetting>(
      "SynchronizationSettings_Create",
      { ...this.synchronizationSettingInput(params), body: params.body },
      options
    );
  }

  /** `DELETE .../synchronizationSettings/{name}` — delete a synchronization setting. */
  async synchronizationSettingsDelete(
    params: SynchronizationSettingParams,
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.invoke<OperationResponse | undefined>(
      "SynchronizationSettings_Delete",
      this.synchronizationSettingInput(params),
      options
    );
  }

  private accountPath(params: AccountParams): Record<string, string> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, accountName: params.accountName };
  }

  private shareSubscriptionPath(params: ShareSubscriptionParams): Record<string, string> {
    return { ...this.accountPath(params), shareSubscriptionName: params.shareSubscriptionName };
  }

  private sharePath(params: ShareParams): Record<string, string> {
    return { ...this.accountPath(params), shareName: params.shareName };
  }

  private accountInput(params: AccountParams): OperationInput {
    return {
      path: this.accountPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private shareSubscriptionInput(params: ShareSubscriptionParams): OperationInput {
    return {
      path: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private dataSetMappingInput(params: DataSetMappingParams): OperationInput {
    return {
      path: { ...this.shareSubscriptionPath(params), dataSetMappingName: params.dataSetMappingName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private triggerInput(params: TriggerParams): OperationInput {
    return {
      path: { ...this.shareSubscriptionPath(params), triggerName: params.triggerName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private shareInput(params: ShareParams): OperationInput {
    return {
      path: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private dataSetInput(params: DataSetParams): OperationInput {
    return {
      path: { ...this.sharePath(params), dataSetName: params.dataSetName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private invitationInput(params: InvitationParams): OperationInput {
    return {
      path: { ...this.sharePath(params), invitationName: params.invitationName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private synchronizationSettingInput(params: SynchronizationSettingParams): OperationInput {
    return {
      path: { ...this.sharePath(params), synchronizationSettingName: params.synchronizationSettingName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private providerShareSubscriptionInput(params: ProviderShareSubscriptionParams): OperationInput {
    return {
      path: { ...this.sharePath(params), providerShareSubscriptionId: params.providerShareSubscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
