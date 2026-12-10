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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P.listInvitations, operationId: "ConsumerInvitations_ListInvitations" },
  { method: "POST", path: P.rejectInvitation, operationId: "ConsumerInvitations_RejectInvitation" },
  { method: "GET", path: P.getInvitation, operationId: "ConsumerInvitations_Get" },
  { method: "GET", path: P.operations, operationId: "Operations_List" },
  { method: "GET", path: P.accountsBySubscription, operationId: "Accounts_ListBySubscription" },
  { method: "GET", path: P.accountsByResourceGroup, operationId: "Accounts_ListByResourceGroup" },
  { method: "DELETE", path: P.account, operationId: "Accounts_Delete" },
  { method: "GET", path: P.account, operationId: "Accounts_Get" },
  { method: "PATCH", path: P.account, operationId: "Accounts_Update" },
  { method: "PUT", path: P.account, operationId: "Accounts_Create" },
  { method: "GET", path: P.shareSubscriptions, operationId: "ShareSubscriptions_ListByAccount" },
  { method: "DELETE", path: P.shareSubscription, operationId: "ShareSubscriptions_Delete" },
  { method: "GET", path: P.shareSubscription, operationId: "ShareSubscriptions_Get" },
  { method: "PUT", path: P.shareSubscription, operationId: "ShareSubscriptions_Create" },
  { method: "GET", path: P.consumerSourceDataSets, operationId: "ConsumerSourceDataSets_ListByShareSubscription" },
  { method: "POST", path: P.synchronize, operationId: "ShareSubscriptions_Synchronize" },
  { method: "POST", path: P.cancelSynchronization, operationId: "ShareSubscriptions_CancelSynchronization" },
  { method: "GET", path: P.dataSetMappings, operationId: "DataSetMappings_ListByShareSubscription" },
  { method: "DELETE", path: P.dataSetMapping, operationId: "DataSetMappings_Delete" },
  { method: "GET", path: P.dataSetMapping, operationId: "DataSetMappings_Get" },
  { method: "PUT", path: P.dataSetMapping, operationId: "DataSetMappings_Create" },
  {
    method: "POST",
    path: P.sourceShareSynchronizationSettings,
    operationId: "ShareSubscriptions_ListSourceShareSynchronizationSettings",
  },
  {
    method: "POST",
    path: P.shareSubscriptionSynchronizationDetails,
    operationId: "ShareSubscriptions_ListSynchronizationDetails",
  },
  {
    method: "POST",
    path: P.shareSubscriptionSynchronizations,
    operationId: "ShareSubscriptions_ListSynchronizations",
  },
  { method: "GET", path: P.triggers, operationId: "Triggers_ListByShareSubscription" },
  { method: "DELETE", path: P.trigger, operationId: "Triggers_Delete" },
  { method: "GET", path: P.trigger, operationId: "Triggers_Get" },
  { method: "PUT", path: P.trigger, operationId: "Triggers_Create" },
  { method: "GET", path: P.shares, operationId: "Shares_ListByAccount" },
  { method: "DELETE", path: P.share, operationId: "Shares_Delete" },
  { method: "GET", path: P.share, operationId: "Shares_Get" },
  { method: "PUT", path: P.share, operationId: "Shares_Create" },
  { method: "GET", path: P.dataSets, operationId: "DataSets_ListByShare" },
  { method: "DELETE", path: P.dataSet, operationId: "DataSets_Delete" },
  { method: "GET", path: P.dataSet, operationId: "DataSets_Get" },
  { method: "PUT", path: P.dataSet, operationId: "DataSets_Create" },
  { method: "GET", path: P.invitations, operationId: "Invitations_ListByShare" },
  { method: "DELETE", path: P.invitation, operationId: "Invitations_Delete" },
  { method: "GET", path: P.invitation, operationId: "Invitations_Get" },
  { method: "PUT", path: P.invitation, operationId: "Invitations_Create" },
  { method: "POST", path: P.shareSynchronizationDetails, operationId: "Shares_ListSynchronizationDetails" },
  { method: "POST", path: P.shareSynchronizations, operationId: "Shares_ListSynchronizations" },
  { method: "GET", path: P.providerShareSubscriptions, operationId: "ProviderShareSubscriptions_ListByShare" },
  { method: "GET", path: P.providerShareSubscription, operationId: "ProviderShareSubscriptions_GetByShare" },
  { method: "POST", path: P.reinstate, operationId: "ProviderShareSubscriptions_Reinstate" },
  { method: "POST", path: P.revoke, operationId: "ProviderShareSubscriptions_Revoke" },
  { method: "GET", path: P.synchronizationSettings, operationId: "SynchronizationSettings_ListByShare" },
  { method: "DELETE", path: P.synchronizationSetting, operationId: "SynchronizationSettings_Delete" },
  { method: "GET", path: P.synchronizationSetting, operationId: "SynchronizationSettings_Get" },
  { method: "PUT", path: P.synchronizationSetting, operationId: "SynchronizationSettings_Create" },
];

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
export type OperationStatus =
  | "Accepted"
  | "InProgress"
  | "TransientFailure"
  | "Succeeded"
  | "Failed"
  | "Canceled";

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_SEGMENT_LENGTH = 512;
const MAX_RETRIES = 10;
const MAX_TIMEOUT_MS = 600_000;

/** Control characters (CR, LF, NUL, ...) are never valid in headers or paths. */
const CONTROL_CHARS = /\p{Cc}/u;

/** Reject unsafe object keys so `__proto__` payloads cannot pollute prototypes. */
export function assertSafeKey(key: string): string {
  if (UNSAFE_OBJECT_KEYS.has(key)) {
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
  out = out.replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [REDACTED]");
  return out.replace(
    /((?:access_token|refresh_token|id_token|client_secret|password|sig|api[-_]?key)=)[^&\s"',;]+/gi,
    "$1[REDACTED]"
  );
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
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\") || decoded.includes("\0")) {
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
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    value.includes("\0") ||
    CONTROL_CHARS.test(value) ||
    hidesTraversal(value)
  ) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.accessTokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = clamp(options.timeoutMs ?? 15_000, 1, MAX_TIMEOUT_MS);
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
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      throw new Error("Invalid endpoint path");
    }
    if (CONTROL_CHARS.test(path)) {
      throw new Error("Invalid endpoint path");
    }
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARS.test(text)) {
          throw new Error(`Unsafe query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  // --- Consumer invitations -------------------------------------------------

  /** `GET /providers/Microsoft.DataShare/ListInvitations` */
  listConsumerInvitations(
    query: { skipToken?: string; apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<ConsumerInvitationList> {
    return this.request("GET", P.listInvitations, {
      query: { "api-version": query.apiVersion ?? this.apiVersion, $skipToken: query.skipToken },
      options,
    });
  }

  /** `POST /providers/Microsoft.DataShare/locations/{location}/RejectInvitation` */
  rejectConsumerInvitation(
    params: { location: string; body: ConsumerInvitation; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ConsumerInvitation> {
    return this.request("POST", P.rejectInvitation, {
      pathParams: { location: params.location },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  /** `GET /providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}` */
  getConsumerInvitation(
    params: { location: string; invitationId: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ConsumerInvitation> {
    return this.request("GET", P.getInvitation, {
      pathParams: { location: params.location, invitationId: params.invitationId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  // --- Operations -----------------------------------------------------------

  /** `GET /providers/Microsoft.DataShare/operations` */
  operationsList(params: { apiVersion?: string } = {}, options: RequestOptions = {}): Promise<OperationList> {
    return this.request("GET", P.operations, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  // --- Accounts -------------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts` */
  accountsListBySubscription(
    params: { subscriptionId: string; skipToken?: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<AccountList> {
    return this.request("GET", P.accountsBySubscription, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts` */
  accountsListByResourceGroup(
    params: { subscriptionId: string; resourceGroupName: string; skipToken?: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<AccountList> {
    return this.request("GET", P.accountsByResourceGroup, {
      pathParams: { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../accounts/{accountName}` */
  accountsDelete(params: AccountScope, options: RequestOptions = {}): Promise<OperationResponse | undefined> {
    return this.request("DELETE", P.account, {
      pathParams: this.accountPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../accounts/{accountName}` */
  accountsGet(params: AccountScope, options: RequestOptions = {}): Promise<Account> {
    return this.request("GET", P.account, {
      pathParams: this.accountPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PATCH .../accounts/{accountName}` */
  accountsUpdate(
    params: AccountScope & { body: AccountUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request("PATCH", P.account, {
      pathParams: this.accountPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  /** `PUT .../accounts/{accountName}` */
  accountsCreate(params: AccountScope & { body: Account }, options: RequestOptions = {}): Promise<Account> {
    return this.request("PUT", P.account, {
      pathParams: this.accountPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  // --- Share subscriptions --------------------------------------------------

  /** `GET .../shareSubscriptions` */
  shareSubscriptionsListByAccount(
    params: AccountScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<ShareSubscriptionList> {
    return this.request("GET", P.shareSubscriptions, {
      pathParams: this.accountPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../shareSubscriptions/{shareSubscriptionName}` */
  shareSubscriptionsDelete(
    params: ShareSubscriptionScope,
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.request("DELETE", P.shareSubscription, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../shareSubscriptions/{shareSubscriptionName}` */
  shareSubscriptionsGet(params: ShareSubscriptionScope, options: RequestOptions = {}): Promise<ShareSubscription> {
    return this.request("GET", P.shareSubscription, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../shareSubscriptions/{shareSubscriptionName}` */
  shareSubscriptionsCreate(
    params: ShareSubscriptionScope & { body: ShareSubscription },
    options: RequestOptions = {}
  ): Promise<ShareSubscription> {
    return this.request("PUT", P.shareSubscription, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  /** `GET .../shareSubscriptions/{shareSubscriptionName}/ConsumerSourceDataSets` */
  consumerSourceDataSetsList(
    params: ShareSubscriptionScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<ConsumerSourceDataSetList> {
    return this.request("GET", P.consumerSourceDataSets, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/Synchronize` */
  shareSubscriptionsSynchronize(
    params: ShareSubscriptionScope & { body: Synchronize },
    options: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronization> {
    return this.request("POST", P.synchronize, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/cancelSynchronization` */
  shareSubscriptionsCancelSynchronization(
    params: ShareSubscriptionScope & { body: ShareSubscriptionSynchronization },
    options: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronization> {
    return this.request("POST", P.cancelSynchronization, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/listSourceShareSynchronizationSettings` */
  shareSubscriptionsListSourceShareSynchronizationSettings(
    params: ShareSubscriptionScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<SourceShareSynchronizationSettingList> {
    return this.request("POST", P.sourceShareSynchronizationSettings, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/listSynchronizationDetails` */
  shareSubscriptionsListSynchronizationDetails(
    params: ShareSubscriptionScope & { skipToken?: string; body?: ShareSubscriptionSynchronization },
    options: RequestOptions = {}
  ): Promise<SynchronizationDetailsList> {
    return this.request("POST", P.shareSubscriptionSynchronizationDetails, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      body: params.body,
      options,
    });
  }

  /** `POST .../shareSubscriptions/{shareSubscriptionName}/listSynchronizations` */
  shareSubscriptionsListSynchronizations(
    params: ShareSubscriptionScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<ShareSubscriptionSynchronizationList> {
    return this.request("POST", P.shareSubscriptionSynchronizations, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  // --- Data set mappings ----------------------------------------------------

  /** `GET .../shareSubscriptions/{shareSubscriptionName}/dataSetMappings` */
  dataSetMappingsList(
    params: ShareSubscriptionScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<DataSetMappingList> {
    return this.request("GET", P.dataSetMappings, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../dataSetMappings/{dataSetMappingName}` */
  dataSetMappingsDelete(
    params: ShareSubscriptionScope & { dataSetMappingName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", P.dataSetMapping, {
      pathParams: { ...this.shareSubscriptionPath(params), dataSetMappingName: params.dataSetMappingName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../dataSetMappings/{dataSetMappingName}` */
  dataSetMappingsGet(
    params: ShareSubscriptionScope & { dataSetMappingName: string },
    options: RequestOptions = {}
  ): Promise<DataSetMapping> {
    return this.request("GET", P.dataSetMapping, {
      pathParams: { ...this.shareSubscriptionPath(params), dataSetMappingName: params.dataSetMappingName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../dataSetMappings/{dataSetMappingName}` */
  dataSetMappingsCreate(
    params: ShareSubscriptionScope & { dataSetMappingName: string; body: DataSetMapping },
    options: RequestOptions = {}
  ): Promise<DataSetMapping> {
    return this.request("PUT", P.dataSetMapping, {
      pathParams: { ...this.shareSubscriptionPath(params), dataSetMappingName: params.dataSetMappingName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  // --- Triggers -------------------------------------------------------------

  /** `GET .../shareSubscriptions/{shareSubscriptionName}/triggers` */
  triggersList(params: ShareSubscriptionScope & { skipToken?: string }, options: RequestOptions = {}): Promise<TriggerList> {
    return this.request("GET", P.triggers, {
      pathParams: this.shareSubscriptionPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../triggers/{triggerName}` */
  triggersDelete(
    params: ShareSubscriptionScope & { triggerName: string },
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.request("DELETE", P.trigger, {
      pathParams: { ...this.shareSubscriptionPath(params), triggerName: params.triggerName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../triggers/{triggerName}` */
  triggersGet(params: ShareSubscriptionScope & { triggerName: string }, options: RequestOptions = {}): Promise<Trigger> {
    return this.request("GET", P.trigger, {
      pathParams: { ...this.shareSubscriptionPath(params), triggerName: params.triggerName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../triggers/{triggerName}` */
  triggersCreate(
    params: ShareSubscriptionScope & { triggerName: string; body: Trigger },
    options: RequestOptions = {}
  ): Promise<Trigger> {
    return this.request("PUT", P.trigger, {
      pathParams: { ...this.shareSubscriptionPath(params), triggerName: params.triggerName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  // --- Shares ---------------------------------------------------------------

  /** `GET .../accounts/{accountName}/shares` */
  sharesListByAccount(params: AccountScope & { skipToken?: string }, options: RequestOptions = {}): Promise<ShareList> {
    return this.request("GET", P.shares, {
      pathParams: this.accountPath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../shares/{shareName}` */
  sharesDelete(params: ShareScope, options: RequestOptions = {}): Promise<OperationResponse | undefined> {
    return this.request("DELETE", P.share, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../shares/{shareName}` */
  sharesGet(params: ShareScope, options: RequestOptions = {}): Promise<Share> {
    return this.request("GET", P.share, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../shares/{shareName}` */
  sharesCreate(params: ShareScope & { body: Share }, options: RequestOptions = {}): Promise<Share> {
    return this.request("PUT", P.share, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  /** `POST .../shares/{shareName}/listSynchronizationDetails` */
  sharesListSynchronizationDetails(
    params: ShareScope & { skipToken?: string; body: ShareSynchronization },
    options: RequestOptions = {}
  ): Promise<SynchronizationDetailsList> {
    return this.request("POST", P.shareSynchronizationDetails, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      body: params.body,
      options,
    });
  }

  /** `POST .../shares/{shareName}/listSynchronizations` */
  sharesListSynchronizations(
    params: ShareScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<ShareSynchronizationList> {
    return this.request("POST", P.shareSynchronizations, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `GET .../shares/{shareName}/providerShareSubscriptions` */
  providerShareSubscriptionsList(
    params: ShareScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<ProviderShareSubscriptionList> {
    return this.request("GET", P.providerShareSubscriptions, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `GET .../providerShareSubscriptions/{providerShareSubscriptionId}` */
  providerShareSubscriptionsGet(
    params: ShareScope & { providerShareSubscriptionId: string },
    options: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.request("GET", P.providerShareSubscription, {
      pathParams: { ...this.sharePath(params), providerShareSubscriptionId: params.providerShareSubscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST .../providerShareSubscriptions/{providerShareSubscriptionId}/reinstate` */
  providerShareSubscriptionsReinstate(
    params: ShareScope & { providerShareSubscriptionId: string },
    options: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.request("POST", P.reinstate, {
      pathParams: { ...this.sharePath(params), providerShareSubscriptionId: params.providerShareSubscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST .../providerShareSubscriptions/{providerShareSubscriptionId}/revoke` */
  providerShareSubscriptionsRevoke(
    params: ShareScope & { providerShareSubscriptionId: string },
    options: RequestOptions = {}
  ): Promise<ProviderShareSubscription> {
    return this.request("POST", P.revoke, {
      pathParams: { ...this.sharePath(params), providerShareSubscriptionId: params.providerShareSubscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  // --- Synchronization settings --------------------------------------------

  /** `GET .../shares/{shareName}/synchronizationSettings` */
  synchronizationSettingsList(
    params: ShareScope & { skipToken?: string },
    options: RequestOptions = {}
  ): Promise<SynchronizationSettingList> {
    return this.request("GET", P.synchronizationSettings, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../synchronizationSettings/{synchronizationSettingName}` */
  synchronizationSettingsDelete(
    params: ShareScope & { synchronizationSettingName: string },
    options: RequestOptions = {}
  ): Promise<OperationResponse | undefined> {
    return this.request("DELETE", P.synchronizationSetting, {
      pathParams: {
        ...this.sharePath(params),
        synchronizationSettingName: params.synchronizationSettingName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../synchronizationSettings/{synchronizationSettingName}` */
  synchronizationSettingsGet(
    params: ShareScope & { synchronizationSettingName: string },
    options: RequestOptions = {}
  ): Promise<SynchronizationSetting> {
    return this.request("GET", P.synchronizationSetting, {
      pathParams: {
        ...this.sharePath(params),
        synchronizationSettingName: params.synchronizationSettingName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../synchronizationSettings/{synchronizationSettingName}` */
  synchronizationSettingsCreate(
    params: ShareScope & { synchronizationSettingName: string; body: SynchronizationSetting },
    options: RequestOptions = {}
  ): Promise<SynchronizationSetting> {
    return this.request("PUT", P.synchronizationSetting, {
      pathParams: {
        ...this.sharePath(params),
        synchronizationSettingName: params.synchronizationSettingName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  // --- Data sets ------------------------------------------------------------

  /** `GET .../shares/{shareName}/dataSets` */
  dataSetsList(params: ShareScope & { skipToken?: string }, options: RequestOptions = {}): Promise<DataSetList> {
    return this.request("GET", P.dataSets, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../dataSets/{dataSetName}` */
  dataSetsDelete(params: ShareScope & { dataSetName: string }, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", P.dataSet, {
      pathParams: { ...this.sharePath(params), dataSetName: params.dataSetName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../dataSets/{dataSetName}` */
  dataSetsGet(params: ShareScope & { dataSetName: string }, options: RequestOptions = {}): Promise<DataSet> {
    return this.request("GET", P.dataSet, {
      pathParams: { ...this.sharePath(params), dataSetName: params.dataSetName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../dataSets/{dataSetName}` */
  dataSetsCreate(params: ShareScope & { dataSetName: string; body: DataSet }, options: RequestOptions = {}): Promise<DataSet> {
    return this.request("PUT", P.dataSet, {
      pathParams: { ...this.sharePath(params), dataSetName: params.dataSetName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  // --- Invitations ----------------------------------------------------------

  /** `GET .../shares/{shareName}/invitations` */
  invitationsList(params: ShareScope & { skipToken?: string }, options: RequestOptions = {}): Promise<InvitationList> {
    return this.request("GET", P.invitations, {
      pathParams: this.sharePath(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../invitations/{invitationName}` */
  invitationsDelete(params: ShareScope & { invitationName: string }, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", P.invitation, {
      pathParams: { ...this.sharePath(params), invitationName: params.invitationName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../invitations/{invitationName}` */
  invitationsGet(params: ShareScope & { invitationName: string }, options: RequestOptions = {}): Promise<Invitation> {
    return this.request("GET", P.invitation, {
      pathParams: { ...this.sharePath(params), invitationName: params.invitationName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../invitations/{invitationName}` */
  invitationsCreate(
    params: ShareScope & { invitationName: string; body: Invitation },
    options: RequestOptions = {}
  ): Promise<Invitation> {
    return this.request("PUT", P.invitation, {
      pathParams: { ...this.sharePath(params), invitationName: params.invitationName },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  // --- Shared plumbing ------------------------------------------------------

  private accountPath(params: AccountScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    };
  }

  private shareSubscriptionPath(params: ShareSubscriptionScope): Record<string, string> {
    return { ...this.accountPath(params), shareSubscriptionName: params.shareSubscriptionName };
  }

  private sharePath(params: ShareScope): Record<string, string> {
    return { ...this.accountPath(params), shareName: params.shareName };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    call: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = call.pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
    const url = this.buildUrl(path, call.query);
    const token = await this.resolveToken();
    const secrets: string[] = token === undefined ? [] : [token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.options.signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = safeJsonBody(call.body);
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
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, secrets),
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
        const message = error instanceof Error ? redactSecrets(error.message, secrets) : "Request failed";
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        call.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, secrets));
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
