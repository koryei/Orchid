/**
 * Zero-dependency TypeScript SDK for the Azure DataShare management API
 * (`apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}";
const SHARE_SUB = `${ACCOUNT}/shareSubscriptions/{shareSubscriptionName}`;
const SHARE = `${ACCOUNT}/shares/{shareName}`;
const PROVIDER_SUB = `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}`;

/** Every path template of the OpenAPI document (shared with the MCP server). */
export const API_PATHS = {
  listInvitations: "/providers/Microsoft.DataShare/ListInvitations",
  rejectInvitation: "/providers/Microsoft.DataShare/locations/{location}/RejectInvitation",
  getInvitation: "/providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}",
  operations: "/providers/Microsoft.DataShare/operations",
  accountsBySubscription: "/subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts",
  accountsByResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts",
  account: ACCOUNT,
  shareSubscriptions: `${ACCOUNT}/shareSubscriptions`,
  shareSubscription: SHARE_SUB,
  consumerSourceDataSets: `${SHARE_SUB}/ConsumerSourceDataSets`,
  synchronize: `${SHARE_SUB}/Synchronize`,
  cancelSynchronization: `${SHARE_SUB}/cancelSynchronization`,
  dataSetMappings: `${SHARE_SUB}/dataSetMappings`,
  dataSetMapping: `${SHARE_SUB}/dataSetMappings/{dataSetMappingName}`,
  sourceShareSynchronizationSettings: `${SHARE_SUB}/listSourceShareSynchronizationSettings`,
  shareSubscriptionSynchronizationDetails: `${SHARE_SUB}/listSynchronizationDetails`,
  shareSubscriptionSynchronizations: `${SHARE_SUB}/listSynchronizations`,
  triggers: `${SHARE_SUB}/triggers`,
  trigger: `${SHARE_SUB}/triggers/{triggerName}`,
  shares: `${ACCOUNT}/shares`,
  share: SHARE,
  dataSets: `${SHARE}/dataSets`,
  dataSet: `${SHARE}/dataSets/{dataSetName}`,
  invitations: `${SHARE}/invitations`,
  invitation: `${SHARE}/invitations/{invitationName}`,
  shareSynchronizationDetails: `${SHARE}/listSynchronizationDetails`,
  shareSynchronizations: `${SHARE}/listSynchronizations`,
  providerShareSubscriptions: `${SHARE}/providerShareSubscriptions`,
  providerShareSubscription: PROVIDER_SUB,
  reinstate: `${PROVIDER_SUB}/reinstate`,
  revoke: `${PROVIDER_SUB}/revoke`,
  synchronizationSettings: `${SHARE}/synchronizationSettings`,
  synchronizationSetting: `${SHARE}/synchronizationSettings/{synchronizationSettingName}`,
} as const;

const P = API_PATHS;

/**
 * Compact manifest of every operation: `METHOD pathKey operationId`, comma
 * separated, so the 50 entries share their boilerplate.
 */
const MANIFEST =
  "GET listInvitations ConsumerInvitations_ListInvitations," +
  "POST rejectInvitation ConsumerInvitations_RejectInvitation," +
  "GET getInvitation ConsumerInvitations_Get," +
  "GET operations Operations_List," +
  "GET accountsBySubscription Accounts_ListBySubscription," +
  "GET accountsByResourceGroup Accounts_ListByResourceGroup," +
  "DELETE account Accounts_Delete," +
  "GET account Accounts_Get," +
  "PATCH account Accounts_Update," +
  "PUT account Accounts_Create," +
  "GET shareSubscriptions ShareSubscriptions_ListByAccount," +
  "DELETE shareSubscription ShareSubscriptions_Delete," +
  "GET shareSubscription ShareSubscriptions_Get," +
  "PUT shareSubscription ShareSubscriptions_Create," +
  "GET consumerSourceDataSets ConsumerSourceDataSets_ListByShareSubscription," +
  "POST synchronize ShareSubscriptions_Synchronize," +
  "POST cancelSynchronization ShareSubscriptions_CancelSynchronization," +
  "GET dataSetMappings DataSetMappings_ListByShareSubscription," +
  "DELETE dataSetMapping DataSetMappings_Delete," +
  "GET dataSetMapping DataSetMappings_Get," +
  "PUT dataSetMapping DataSetMappings_Create," +
  "POST sourceShareSynchronizationSettings ShareSubscriptions_ListSourceShareSynchronizationSettings," +
  "POST shareSubscriptionSynchronizationDetails ShareSubscriptions_ListSynchronizationDetails," +
  "POST shareSubscriptionSynchronizations ShareSubscriptions_ListSynchronizations," +
  "GET triggers Triggers_ListByShareSubscription," +
  "DELETE trigger Triggers_Delete," +
  "GET trigger Triggers_Get," +
  "PUT trigger Triggers_Create," +
  "GET shares Shares_ListByAccount," +
  "DELETE share Shares_Delete," +
  "GET share Shares_Get," +
  "PUT share Shares_Create," +
  "GET dataSets DataSets_ListByShare," +
  "DELETE dataSet DataSets_Delete," +
  "GET dataSet DataSets_Get," +
  "PUT dataSet DataSets_Create," +
  "GET invitations Invitations_ListByShare," +
  "DELETE invitation Invitations_Delete," +
  "GET invitation Invitations_Get," +
  "PUT invitation Invitations_Create," +
  "POST shareSynchronizationDetails Shares_ListSynchronizationDetails," +
  "POST shareSynchronizations Shares_ListSynchronizations," +
  "GET providerShareSubscriptions ProviderShareSubscriptions_ListByShare," +
  "GET providerShareSubscription ProviderShareSubscriptions_GetByShare," +
  "POST reinstate ProviderShareSubscriptions_Reinstate," +
  "POST revoke ProviderShareSubscriptions_Revoke," +
  "GET synchronizationSettings SynchronizationSettings_ListByShare," +
  "DELETE synchronizationSetting SynchronizationSettings_Delete," +
  "GET synchronizationSetting SynchronizationSettings_Get," +
  "PUT synchronizationSetting SynchronizationSettings_Create";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = MANIFEST.split(",").map((entry) => {
  const [method = "", key = "", operationId = ""] = entry.split(" ");
  return { method, path: P[key as keyof typeof P], operationId };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state shared by most DataShare resources. */
export type ProvisioningState = "Succeeded" | "Creating" | "Deleting" | "Moving" | "Failed";

/** Kind of a share. */
export type ShareKind = "CopyBased" | "InPlace";

/** Status of a share subscription. */
export type ShareSubscriptionStatus = "Active" | "Revoked" | "SourceDeleted" | "Revoking";

/** Status of an invitation. */
export type InvitationStatus = "Pending" | "Accepted" | "Rejected" | "Withdrawn";

/** Synchronization mode used by triggers and snapshot sync. */
export type SynchronizationMode = "Incremental" | "FullSync";

/** Kind discriminator of a data set. */
export type DataSetKind =
  | "Blob"
  | "Container"
  | "BlobFolder"
  | "AdlsGen2FileSystem"
  | "AdlsGen2Folder"
  | "AdlsGen2File"
  | "AdlsGen1Folder"
  | "AdlsGen1File"
  | "KustoCluster"
  | "KustoDatabase"
  | "SqlDBTable"
  | "SqlDWTable";

/** State of a long running operation. */
export type OperationStatus = "Accepted" | "InProgress" | "TransientFailure" | "Succeeded" | "Failed" | "Canceled";

/** Error body returned by the DataShare resource provider. */
export interface DataShareErrorInfo {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly DataShareErrorInfo[];
}

/** Top level error envelope of the DataShare resource provider. */
export interface DataShareError {
  readonly error?: DataShareErrorInfo;
}

/** Base data transfer object for proxy resources. */
export interface ProxyDto {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Base data transfer object for default (tracked) resources. */
export interface DefaultDto extends ProxyDto {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Managed identity of an account. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Account property bag. */
export interface AccountProperties {
  readonly createdAt?: string;
  readonly provisioningState?: ProvisioningState;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** An account data transfer object. */
export interface Account extends DefaultDto {
  readonly identity?: Identity;
  readonly properties?: AccountProperties;
}

/** Update parameters for accounts. */
export interface AccountUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** List response for accounts. */
export interface AccountList {
  readonly value: readonly Account[];
  readonly nextLink?: string;
}

/** Share subscription property bag. */
export interface ShareSubscriptionProperties {
  readonly createdAt?: string;
  readonly invitationId: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly providerTenantName?: string;
  readonly provisioningState?: ProvisioningState;
  readonly shareDescription?: string;
  readonly shareKind?: ShareKind;
  readonly shareName?: string;
  readonly shareSubscriptionStatus?: ShareSubscriptionStatus;
  readonly shareTerms?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A share subscription data transfer object. */
export interface ShareSubscription extends ProxyDto {
  readonly properties: ShareSubscriptionProperties;
}

/** List response for share subscriptions. */
export interface ShareSubscriptionList {
  readonly value: readonly ShareSubscription[];
  readonly nextLink?: string;
}

/** Share property bag. */
export interface ShareProperties {
  readonly createdAt?: string;
  readonly description?: string;
  readonly provisioningState?: ProvisioningState;
  readonly shareKind?: ShareKind;
  readonly terms?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A share data transfer object. */
export interface Share extends ProxyDto {
  readonly properties?: ShareProperties;
}

/** List response for shares. */
export interface ShareList {
  readonly value: readonly Share[];
  readonly nextLink?: string;
}

/** A data set data transfer object. */
export interface DataSet extends ProxyDto {
  readonly kind: DataSetKind;
}

/** List response for data sets. */
export interface DataSetList {
  readonly value: readonly DataSet[];
  readonly nextLink?: string;
}

/** A data set mapping data transfer object. */
export interface DataSetMapping extends ProxyDto {
  readonly kind: DataSetKind;
}

/** List response for data set mappings. */
export interface DataSetMappingList {
  readonly value: readonly DataSetMapping[];
  readonly nextLink?: string;
}

/** Invitation property bag. */
export interface InvitationProperties {
  readonly invitationId?: string;
  readonly invitationStatus?: InvitationStatus;
  readonly respondedAt?: string;
  readonly sentAt?: string;
  readonly targetActiveDirectoryId?: string;
  readonly targetEmail?: string;
  readonly targetObjectId?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** An invitation data transfer object. */
export interface Invitation extends ProxyDto {
  readonly properties?: InvitationProperties;
}

/** List response for invitations. */
export interface InvitationList {
  readonly value: readonly Invitation[];
  readonly nextLink?: string;
}

/** Consumer invitation property bag. */
export interface ConsumerInvitationProperties {
  readonly dataSetCount?: number;
  readonly description?: string;
  readonly invitationId: string;
  readonly invitationStatus?: InvitationStatus;
  readonly location?: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly providerTenantName?: string;
  readonly respondedAt?: string;
  readonly sentAt?: string;
  readonly shareName?: string;
  readonly termsOfUse?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A consumer invitation data transfer object. */
export interface ConsumerInvitation extends ProxyDto {
  readonly properties: ConsumerInvitationProperties;
}

/** List response for consumer invitations. */
export interface ConsumerInvitationList {
  readonly value: readonly ConsumerInvitation[];
  readonly nextLink?: string;
}

/** Properties of a consumer source data set. */
export interface ConsumerSourceDataSetProperties {
  readonly dataSetId?: string;
  readonly dataSetLocation?: string;
  readonly dataSetName?: string;
  readonly dataSetPath?: string;
  readonly dataSetType?: DataSetKind;
}

/** A consumer side data set data transfer object. */
export interface ConsumerSourceDataSet extends ProxyDto {
  readonly properties?: ConsumerSourceDataSetProperties;
}

/** List of consumer source data sets. */
export interface ConsumerSourceDataSetList {
  readonly value: readonly ConsumerSourceDataSet[];
  readonly nextLink?: string;
}

/** A trigger data transfer object. */
export interface Trigger extends ProxyDto {
  readonly kind: string;
}

/** List response for triggers. */
export interface TriggerList {
  readonly value: readonly Trigger[];
  readonly nextLink?: string;
}

/** A synchronization setting data transfer object. */
export interface SynchronizationSetting extends ProxyDto {
  readonly kind: string;
}

/** List response for synchronization settings. */
export interface SynchronizationSettingList {
  readonly value: readonly SynchronizationSetting[];
  readonly nextLink?: string;
}

/** A view of a synchronization setting added by the provider. */
export interface SourceShareSynchronizationSetting {
  readonly kind: string;
}

/** List response for source share synchronization settings. */
export interface SourceShareSynchronizationSettingList {
  readonly value: readonly SourceShareSynchronizationSetting[];
  readonly nextLink?: string;
}

/** Provider share subscription properties. */
export interface ProviderShareSubscriptionProperties {
  readonly consumerEmail?: string;
  readonly consumerName?: string;
  readonly consumerTenantName?: string;
  readonly createdAt?: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly shareSubscriptionObjectId?: string;
  readonly shareSubscriptionStatus?: ShareSubscriptionStatus;
  readonly sharedAt?: string;
}

/** A provider side share subscription data transfer object. */
export interface ProviderShareSubscription extends ProxyDto {
  readonly properties?: ProviderShareSubscriptionProperties;
}

/** List response for provider share subscriptions. */
export interface ProviderShareSubscriptionList {
  readonly value: readonly ProviderShareSubscription[];
  readonly nextLink?: string;
}

/** Response for a long running operation. */
export interface OperationResponse {
  readonly endTime?: string;
  readonly error?: DataShareErrorInfo;
  readonly startTime?: string;
  readonly status: OperationStatus;
}

/** Display metadata of one DataShare operation. */
export interface OperationModelProperties {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The response model for get operations. */
export interface OperationModel {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationModelProperties;
}

/** List response for operations. */
export interface OperationList {
  readonly value: readonly OperationModel[];
  readonly nextLink?: string;
}

/** A share subscription synchronization data transfer object. */
export interface ShareSubscriptionSynchronization {
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly message?: string;
  readonly startTime?: string;
  readonly status?: string;
  readonly synchronizationId: string;
  readonly synchronizationMode?: SynchronizationMode;
}

/** List of share subscription synchronizations. */
export interface ShareSubscriptionSynchronizationList {
  readonly value: readonly ShareSubscriptionSynchronization[];
  readonly nextLink?: string;
}

/** Payload for synchronizing data. */
export interface Synchronize {
  readonly synchronizationMode?: SynchronizationMode;
}

/** A share synchronization data transfer object. */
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
  readonly synchronizationMode?: SynchronizationMode;
}

/** List response for share synchronizations. */
export interface ShareSynchronizationList {
  readonly value: readonly ShareSynchronization[];
  readonly nextLink?: string;
}

/** Synchronization details at data set level. */
export interface SynchronizationDetails {
  readonly dataSetId?: string;
  readonly dataSetType?: DataSetKind;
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

/** Details of a synchronization. */
export interface SynchronizationDetailsList {
  readonly value: readonly SynchronizationDetails[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async bearer token source; concurrent refreshes collapse into one call. */
  accessTokenProvider?: () => Promise<string>;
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

/** Common path parameters of the account scoped operations. */
export interface AccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Path parameters of the share subscription scoped operations. */
export interface ShareSubscriptionScope extends AccountScope {
  shareSubscriptionName: string;
}

/** Path parameters of the share scoped operations. */
export interface ShareScope extends AccountScope {
  shareName: string;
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-11-01-preview";
const RETRYABLE = [429, 502, 503, 504];
const UNSAFE = ["__proto__", "constructor", "prototype"];
const MAX_SEGMENT = 512;
const MAX_RETRIES = 10;
const MAX_TIMEOUT = 600_000;

/** Control characters (CR, LF, NUL, ...) are never valid in headers or paths. */
const CONTROL = /\p{Cc}/u;

/** Reject unsafe object keys so `__proto__` payloads cannot pollute prototypes. */
export function assertSafeKey(key: string): string {
  if (UNSAFE.includes(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
  return key;
}

/** Remove credentials from a message before it reaches logs or error surfaces. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [REDACTED]")
    .replace(/((?:access_token|refresh_token|id_token|client_secret|password|sig|api[-_]?key)=)[^&\s"',;]+/gi, "$1[REDACTED]");
}

/** Serialize a JSON body while rejecting prototype-polluting keys. */
export function safeJsonBody(value: unknown): string {
  const text = JSON.stringify(value, (key: string, entry: unknown): unknown => {
    assertSafeKey(key);
    return entry;
  });
  if (text === undefined) {
    throw new Error("Body is not JSON serializable");
  }
  return text;
}

/** Reject CRLF and other control characters in header values. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function unsafeText(value: string): boolean {
  return value.includes("..") || value.includes("/") || value.includes("\\") || value.includes("\0");
}

/** True when a value hides traversal segments behind percent-encoding. */
function hidesTraversal(value: string): boolean {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return true;
    }
    if (next === decoded) {
      return false;
    }
    decoded = next;
    if (unsafeText(decoded)) {
      return true;
    }
  }
  return false;
}

/** Encode one path parameter, rejecting empty, oversized and traversal values. */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (unsafeText(value) || CONTROL.test(value) || hidesTraversal(value)) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

/** One call bag: path parameters plus optional paging, version and body. */
interface Call {
  readonly apiVersion?: string;
  readonly skipToken?: string;
  readonly body?: unknown;
}

/**
 * Typed client for the Azure DataShare management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly accessTokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private tokenPromise: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.accessTokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = clamp(options.timeoutMs ?? 15_000, 1, MAX_TIMEOUT);
    this.maxRetries = clamp(options.maxRetries ?? 2, 0, MAX_RETRIES);
    this.baseDelayMs = clamp(options.baseDelayMs ?? 50, 0, 60_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight promise so parallel requests cannot race the OAuth flow.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessTokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    const inFlight = this.tokenPromise;
    if (inFlight !== undefined) {
      return inFlight;
    }
    const refresh = this.accessTokenProvider().then((token: string) => {
      this.cachedToken = token;
      this.tokenPromise = undefined;
      return token;
    });
    this.tokenPromise = refresh;
    return refresh;
  }

  /** Drop the cached token so the next request performs a fresh refresh. */
  invalidateToken(): void {
    this.cachedToken = undefined;
    this.tokenPromise = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    const origin = baseUrl.origin;
    if (!origin.startsWith("http:") && !origin.startsWith("https:")) {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || CONTROL.test(path)) {
      throw new Error("Invalid endpoint path");
    }
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL.test(text)) {
          throw new Error(`Unsafe query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  // --- OpenAPI operations (100% parity) ------------------------------------

  /**
   * Dispatch one OpenAPI operation: `bag` carries the path parameters, the
   * optional `skipToken` / `apiVersion` query values and an optional `body`.
   */
  private call<T>(method: string, template: string, bag: Call & object, options: RequestOptions): Promise<T> {
    return this.request<T>(method, template, bag as Record<string, unknown>, options);
  }

  /** `GET /providers/Microsoft.DataShare/ListInvitations` */
  listConsumerInvitations(
    p: { skipToken?: string; apiVersion?: string } = {},
    o: RequestOptions = {}
  ): Promise<ConsumerInvitationList> {
    return this.call("GET", P.listInvitations, p, o);
  }

  /** `POST /providers/Microsoft.DataShare/locations/{location}/RejectInvitation` */
  rejectConsumerInvitation(
    p: { location: string; body: ConsumerInvitation; apiVersion?: string },
    o: RequestOptions = {}
  ): Promise<ConsumerInvitation> {
    return this.call("POST", P.rejectInvitation, p, o);
  }

  /** `GET /providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}` */
  getConsumerInvitation(
    p: { location: string; invitationId: string; apiVersion?: string },
    o: RequestOptions = {}
  ): Promise<ConsumerInvitation> {
    return this.call("GET", P.getInvitation, p, o);
  }

  /** `GET /providers/Microsoft.DataShare/operations` */
  operationsList(p: { apiVersion?: string } = {}, o: RequestOptions = {}): Promise<OperationList> {
    return this.call("GET", P.operations, p, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts` */
  accountsListBySubscription(
    p: { subscriptionId: string; skipToken?: string; apiVersion?: string },
    o: RequestOptions = {}
  ): Promise<AccountList> {
    return this.call("GET", P.accountsBySubscription, p, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts` */
  accountsListByResourceGroup(
    p: { subscriptionId: string; resourceGroupName: string; skipToken?: string; apiVersion?: string },
    o: RequestOptions = {}
  ): Promise<AccountList> {
    return this.call("GET", P.accountsByResourceGroup, p, o);
  }

  /** `DELETE .../accounts/{accountName}` */
  accountsDelete(p: AccountScope, o: RequestOptions = {}): Promise<OperationResponse | undefined> {
    return this.call("DELETE", P.account, p, o);
  }

  /** `GET .../accounts/{accountName}` */
  accountsGet(p: AccountScope, o: RequestOptions = {}): Promise<Account> {
    return this.call("GET", P.account, p, o);
  }

  /** `PATCH .../accounts/{accountName}` */
  accountsUpdate(p: AccountScope & { body: AccountUpdateParameters }, o: RequestOptions = {}): Promise<Account> {
    return this.call("PATCH", P.account, p, o);
  }

  /** `PUT .../accounts/{accountName}` */
  accountsCreate(p: AccountScope & { body: Account }, o: RequestOptions = {}): Promise<Account> {
    return this.call("PUT", P.account, p, o);
  }

  /** `GET .../shareSubscriptions` */
  shareSubscriptionsListByAccount(
    p: AccountScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<ShareSubscriptionList> {
    return this.call("GET", P.shareSubscriptions, p, o);
  }

  /** `DELETE .../shareSubscriptions/{shareSubscriptionName}` */
  shareSubscriptionsDelete(p: ShareSubscriptionScope, o: RequestOptions = {}): Promise<OperationResponse | undefined> {
    return this.call("DELETE", P.shareSubscription, p, o);
  }

  /** `GET .../shareSubscriptions/{shareSubscriptionName}` */
  shareSubscriptionsGet(p: ShareSubscriptionScope, o: RequestOptions = {}): Promise<ShareSubscription> {
    return this.call("GET", P.shareSubscription, p, o);
  }

  /** `PUT .../shareSubscriptions/{shareSubscriptionName}` */
  shareSubscriptionsCreate(
    p: ShareSubscriptionScope & { body: ShareSubscription },
    o: RequestOptions = {}
  ): Promise<ShareSubscription> {
    return this.call("PUT", P.shareSubscription, p, o);
  }

  /** `GET .../shareSubscriptions/{shareSubscriptionName}/ConsumerSourceDataSets` */
  consumerSourceDataSetsList(
    p: ShareSubscriptionScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<ConsumerSourceDataSetList> {
    return this.call("GET", P.consumerSourceDataSets, p, o);
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/Synchronize` */
  shareSubscriptionsSynchronize(
    p: ShareSubscriptionScope & { body: Synchronize },
    o: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronization> {
    return this.call("POST", P.synchronize, p, o);
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/cancelSynchronization` */
  shareSubscriptionsCancelSynchronization(
    p: ShareSubscriptionScope & { body: ShareSubscriptionSynchronization },
    o: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronization> {
    return this.call("POST", P.cancelSynchronization, p, o);
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/listSourceShareSynchronizationSettings` */
  shareSubscriptionsListSourceShareSynchronizationSettings(
    p: ShareSubscriptionScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<SourceShareSynchronizationSettingList> {
    return this.call("POST", P.sourceShareSynchronizationSettings, p, o);
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/listSynchronizationDetails` */
  shareSubscriptionsListSynchronizationDetails(
    p: ShareSubscriptionScope & { skipToken?: string; body?: ShareSubscriptionSynchronization },
    o: RequestOptions = {}
  ): Promise<SynchronizationDetailsList> {
    return this.call("POST", P.shareSubscriptionSynchronizationDetails, p, o);
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/listSynchronizations` */
  shareSubscriptionsListSynchronizations(
    p: ShareSubscriptionScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronizationList> {
    return this.call("POST", P.shareSubscriptionSynchronizations, p, o);
  }

  /** `GET .../shareSubscriptions/{shareSubscriptionName}/dataSetMappings` */
  dataSetMappingsList(
    p: ShareSubscriptionScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<DataSetMappingList> {
    return this.call("GET", P.dataSetMappings, p, o);
  }

  /** `DELETE .../dataSetMappings/{dataSetMappingName}` */
  dataSetMappingsDelete(
    p: ShareSubscriptionScope & { dataSetMappingName: string },
    o: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", P.dataSetMapping, p, o);
  }

  /** `GET .../dataSetMappings/{dataSetMappingName}` */
  dataSetMappingsGet(
    p: ShareSubscriptionScope & { dataSetMappingName: string },
    o: RequestOptions = {}
  ): Promise<DataSetMapping> {
    return this.call("GET", P.dataSetMapping, p, o);
  }

  /** `PUT .../dataSetMappings/{dataSetMappingName}` */
  dataSetMappingsCreate(
    p: ShareSubscriptionScope & { dataSetMappingName: string; body: DataSetMapping },
    o: RequestOptions = {}
  ): Promise<DataSetMapping> {
    return this.call("PUT", P.dataSetMapping, p, o);
  }

  /** `GET .../shareSubscriptions/{shareSubscriptionName}/triggers` */
  triggersList(p: ShareSubscriptionScope & { skipToken?: string }, o: RequestOptions = {}): Promise<TriggerList> {
    return this.call("GET", P.triggers, p, o);
  }

  /** `DELETE .../triggers/{triggerName}` */
  triggersDelete(
    p: ShareSubscriptionScope & { triggerName: string },
    o: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.call("DELETE", P.trigger, p, o);
  }

  /** `GET .../triggers/{triggerName}` */
  triggersGet(p: ShareSubscriptionScope & { triggerName: string }, o: RequestOptions = {}): Promise<Trigger> {
    return this.call("GET", P.trigger, p, o);
  }

  /** `PUT .../triggers/{triggerName}` */
  triggersCreate(
    p: ShareSubscriptionScope & { triggerName: string; body: Trigger },
    o: RequestOptions = {}
  ): Promise<Trigger> {
    return this.call("PUT", P.trigger, p, o);
  }

  /** `GET .../accounts/{accountName}/shares` */
  sharesListByAccount(p: AccountScope & { skipToken?: string }, o: RequestOptions = {}): Promise<ShareList> {
    return this.call("GET", P.shares, p, o);
  }

  /** `DELETE .../shares/{shareName}` */
  sharesDelete(p: ShareScope, o: RequestOptions = {}): Promise<OperationResponse | undefined> {
    return this.call("DELETE", P.share, p, o);
  }

  /** `GET .../shares/{shareName}` */
  sharesGet(p: ShareScope, o: RequestOptions = {}): Promise<Share> {
    return this.call("GET", P.share, p, o);
  }

  /** `PUT .../shares/{shareName}` */
  sharesCreate(p: ShareScope & { body: Share }, o: RequestOptions = {}): Promise<Share> {
    return this.call("PUT", P.share, p, o);
  }

  /** `POST .../shares/{shareName}/listSynchronizationDetails` */
  sharesListSynchronizationDetails(
    p: ShareScope & { skipToken?: string; body: ShareSynchronization },
    o: RequestOptions = {}
  ): Promise<SynchronizationDetailsList> {
    return this.call("POST", P.shareSynchronizationDetails, p, o);
  }

  /** `POST .../shares/{shareName}/listSynchronizations` */
  sharesListSynchronizations(
    p: ShareScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<ShareSynchronizationList> {
    return this.call("POST", P.shareSynchronizations, p, o);
  }

  /** `GET .../shares/{shareName}/providerShareSubscriptions` */
  providerShareSubscriptionsList(
    p: ShareScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<ProviderShareSubscriptionList> {
    return this.call("GET", P.providerShareSubscriptions, p, o);
  }

  /** `GET .../providerShareSubscriptions/{providerShareSubscriptionId}` */
  providerShareSubscriptionsGet(
    p: ShareScope & { providerShareSubscriptionId: string },
    o: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.call("GET", P.providerShareSubscription, p, o);
  }

  /** `POST .../providerShareSubscriptions/{providerShareSubscriptionId}/reinstate` */
  providerShareSubscriptionsReinstate(
    p: ShareScope & { providerShareSubscriptionId: string },
    o: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.call("POST", P.reinstate, p, o);
  }

  /** `POST .../providerShareSubscriptions/{providerShareSubscriptionId}/revoke` */
  providerShareSubscriptionsRevoke(
    p: ShareScope & { providerShareSubscriptionId: string },
    o: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.call("POST", P.revoke, p, o);
  }

  /** `GET .../shares/{shareName}/synchronizationSettings` */
  synchronizationSettingsList(
    p: ShareScope & { skipToken?: string },
    o: RequestOptions = {}
  ): Promise<SynchronizationSettingList> {
    return this.call("GET", P.synchronizationSettings, p, o);
  }

  /** `DELETE .../synchronizationSettings/{synchronizationSettingName}` */
  synchronizationSettingsDelete(
    p: ShareScope & { synchronizationSettingName: string },
    o: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.call("DELETE", P.synchronizationSetting, p, o);
  }

  /** `GET .../synchronizationSettings/{synchronizationSettingName}` */
  synchronizationSettingsGet(
    p: ShareScope & { synchronizationSettingName: string },
    o: RequestOptions = {}
  ): Promise<SynchronizationSetting> {
    return this.call("GET", P.synchronizationSetting, p, o);
  }

  /** `PUT .../synchronizationSettings/{synchronizationSettingName}` */
  synchronizationSettingsCreate(
    p: ShareScope & { synchronizationSettingName: string; body: SynchronizationSetting },
    o: RequestOptions = {}
  ): Promise<SynchronizationSetting> {
    return this.call("PUT", P.synchronizationSetting, p, o);
  }

  /** `GET .../shares/{shareName}/dataSets` */
  dataSetsList(p: ShareScope & { skipToken?: string }, o: RequestOptions = {}): Promise<DataSetList> {
    return this.call("GET", P.dataSets, p, o);
  }

  /** `DELETE .../dataSets/{dataSetName}` */
  dataSetsDelete(p: ShareScope & { dataSetName: string }, o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", P.dataSet, p, o);
  }

  /** `GET .../dataSets/{dataSetName}` */
  dataSetsGet(p: ShareScope & { dataSetName: string }, o: RequestOptions = {}): Promise<DataSet> {
    return this.call("GET", P.dataSet, p, o);
  }

  /** `PUT .../dataSets/{dataSetName}` */
  dataSetsCreate(p: ShareScope & { dataSetName: string; body: DataSet }, o: RequestOptions = {}): Promise<DataSet> {
    return this.call("PUT", P.dataSet, p, o);
  }

  /** `GET .../shares/{shareName}/invitations` */
  invitationsList(p: ShareScope & { skipToken?: string }, o: RequestOptions = {}): Promise<InvitationList> {
    return this.call("GET", P.invitations, p, o);
  }

  /** `DELETE .../invitations/{invitationName}` */
  invitationsDelete(p: ShareScope & { invitationName: string }, o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", P.invitation, p, o);
  }

  /** `GET .../invitations/{invitationName}` */
  invitationsGet(p: ShareScope & { invitationName: string }, o: RequestOptions = {}): Promise<Invitation> {
    return this.call("GET", P.invitation, p, o);
  }

  /** `PUT .../invitations/{invitationName}` */
  invitationsCreate(
    p: ShareScope & { invitationName: string; body: Invitation },
    o: RequestOptions = {}
  ): Promise<Invitation> {
    return this.call("PUT", P.invitation, p, o);
  }

  // --- Transport ------------------------------------------------------------

  private async request<T>(
    method: string,
    template: string,
    bag: Record<string, unknown>,
    options: RequestOptions
  ): Promise<T> {
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = bag[key];
      if (typeof value !== "string") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
    const version = bag.apiVersion;
    const url = this.buildUrl(path, {
      "api-version": typeof version === "string" ? version : this.apiVersion,
      $skipToken: bag.skipToken as string | undefined,
    });
    const body = bag.body;
    const token = await this.resolveToken();
    const secrets: string[] = token === undefined ? [] : [token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeKey(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = safeJsonBody(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        const delay =
          Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs;
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await this.sleep(delay * (attempt + 1));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${template}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await this.sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(error instanceof Error ? redactSecrets(error.message, secrets) : "Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, secrets));
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
