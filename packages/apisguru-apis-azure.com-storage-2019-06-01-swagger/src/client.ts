/**
 * Zero-dependency TypeScript SDK for the Azure Storage management API
 * (`apisguru-apis-azure.com-storage-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-06-01";
const PROVIDER = "/providers/Microsoft.Storage";
const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage";
const ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const POLICY = `${ACCOUNT}/managementPolicies/{managementPolicyName}`;
const CONNECTION = `${ACCOUNT}/privateEndpointConnections/{privateEndpointConnectionName}`;
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${PROVIDER}/operations`, "Operations_List"],
  ["POST", `${SUB}/checkNameAvailability`, "StorageAccounts_CheckNameAvailability"],
  ["GET", `${SUB}/locations/{location}/usages`, "Usages_ListByLocation"],
  ["GET", `${SUB}/skus`, "Skus_List"],
  ["GET", `${SUB}/storageAccounts`, "StorageAccounts_List"],
  ["GET", ACCOUNTS, "StorageAccounts_ListByResourceGroup"],
  ["DELETE", ACCOUNT, "StorageAccounts_Delete"],
  ["GET", ACCOUNT, "StorageAccounts_GetProperties"],
  ["PATCH", ACCOUNT, "StorageAccounts_Update"],
  ["PUT", ACCOUNT, "StorageAccounts_Create"],
  ["POST", `${ACCOUNT}/ListAccountSas`, "StorageAccounts_ListAccountSAS"],
  ["POST", `${ACCOUNT}/ListServiceSas`, "StorageAccounts_ListServiceSAS"],
  ["POST", `${ACCOUNT}/failover`, "StorageAccounts_Failover"],
  ["POST", `${ACCOUNT}/listKeys`, "StorageAccounts_ListKeys"],
  ["DELETE", POLICY, "ManagementPolicies_Delete"],
  ["GET", POLICY, "ManagementPolicies_Get"],
  ["PUT", POLICY, "ManagementPolicies_CreateOrUpdate"],
  ["DELETE", CONNECTION, "PrivateEndpointConnections_Delete"],
  ["GET", CONNECTION, "PrivateEndpointConnections_Get"],
  ["PUT", CONNECTION, "PrivateEndpointConnections_Put"],
  ["GET", `${ACCOUNT}/privateLinkResources`, "PrivateLinkResources_ListByStorageAccount"],
  ["POST", `${ACCOUNT}/regenerateKey`, "StorageAccounts_RegenerateKey"],
  ["POST", `${ACCOUNT}/restoreBlobRanges`, "StorageAccounts_RestoreBlobRanges"],
  ["POST", `${ACCOUNT}/revokeUserDelegationKeys`, "StorageAccounts_RevokeUserDelegationKeys"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Parameters identifying one storage account. */
export interface AccountParams {
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Parameters identifying one management policy. */
export interface ManagementPolicyParams extends AccountParams {
  readonly managementPolicyName: string;
}

/** Parameters identifying one private endpoint connection. */
export interface PrivateEndpointConnectionParams extends AccountParams {
  readonly privateEndpointConnectionName: string;
}

/** The SKU of a storage account. */
export interface Sku {
  readonly name?: string;
  readonly tier?: string;
}

/** Identity for a resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
}

/** A custom domain assigned to a storage account. */
export interface CustomDomain {
  readonly name: string;
  readonly useSubDomainName?: boolean;
}

/** IP ACL rule. */
export interface IpRule {
  readonly action?: string;
  readonly value: string;
}

/** Virtual network ACL rule. */
export interface VirtualNetworkRule {
  readonly action?: string;
  readonly id: string;
  readonly state?: string;
}

/** Network rule set of a storage account. */
export interface NetworkRuleSet {
  readonly bypass?: string;
  readonly defaultAction: string;
  readonly ipRules?: readonly IpRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** The private endpoint connection of a storage account. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly privateEndpoint?: { readonly id?: string };
    readonly privateLinkServiceConnectionState: {
      readonly actionRequired?: string;
      readonly description?: string;
      readonly status?: string;
    };
    readonly provisioningState?: string;
  };
}

/** A tagged Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly sku?: Sku;
  readonly identity?: Identity;
}

/** The storage account properties returned by the API. */
export interface StorageAccountProperties {
  readonly accessTier?: string;
  readonly creationTime?: string;
  readonly customDomain?: CustomDomain;
  readonly failoverInProgress?: boolean;
  readonly isHnsEnabled?: boolean;
  readonly lastGeoFailoverTime?: string;
  readonly networkAcls?: NetworkRuleSet;
  readonly primaryEndpoints?: Record<string, string | undefined>;
  readonly primaryLocation?: string;
  readonly privateEndpointConnections?: readonly PrivateEndpointConnection[];
  readonly provisioningState?: string;
  readonly secondaryEndpoints?: Record<string, string | undefined>;
  readonly secondaryLocation?: string;
  readonly statusOfPrimary?: string;
  readonly statusOfSecondary?: string;
  readonly supportsHttpsTrafficOnly?: boolean;
}

/** A storage account. */
export interface StorageAccount extends Resource {
  readonly properties?: StorageAccountProperties;
}

/** The response from the List Storage Accounts operation. */
export interface StorageAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly StorageAccount[];
}

/** The parameters used to create a storage account. */
export interface StorageAccountCreateParameters {
  readonly identity?: Identity;
  readonly kind: string;
  readonly location: string;
  readonly properties?: Record<string, unknown>;
  readonly sku: Sku;
  readonly tags?: Record<string, string>;
}

/** The parameters that can be provided when updating a storage account. */
export interface StorageAccountUpdateParameters {
  readonly identity?: Identity;
  readonly kind?: string;
  readonly properties?: Record<string, unknown>;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The parameters used to check the availability of a storage account name. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** The parameters to list SAS credentials of a storage account. */
export interface AccountSasParameters {
  readonly keyToSign?: string;
  readonly signedExpiry: string;
  readonly signedIp?: string;
  readonly signedPermission: string;
  readonly signedProtocol?: string;
  readonly signedResourceTypes: string;
  readonly signedServices: string;
  readonly signedStart?: string;
}

/** The parameters to list service SAS credentials of a specific resource. */
export interface ServiceSasParameters {
  readonly canonicalizedResource: string;
  readonly endPk?: string;
  readonly endRk?: string;
  readonly keyToSign?: string;
  readonly rscc?: string;
  readonly rscd?: string;
  readonly rsce?: string;
  readonly rscl?: string;
  readonly rsct?: string;
  readonly signedExpiry?: string;
  readonly signedIdentifier?: string;
  readonly signedIp?: string;
  readonly signedPermission?: string;
  readonly signedProtocol?: string;
  readonly signedResource?: string;
  readonly signedStart?: string;
  readonly startPk?: string;
  readonly startRk?: string;
}

/** The List SAS credentials operation response. */
export interface ListAccountSasResponse {
  readonly accountSasToken?: string;
}

/** The List service SAS credentials operation response. */
export interface ListServiceSasResponse {
  readonly serviceSasToken?: string;
}

/** The parameters used to regenerate a storage account key. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** An access key for a storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: string;
  readonly value?: string;
}

/** The response from the ListKeys operation. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** The ManagementPolicy set on a storage account. */
export interface ManagementPolicy extends Resource {
  readonly properties?: {
    readonly lastModifiedTime?: string;
    readonly policy: Record<string, unknown>;
  };
}

/** A private link resource. */
export interface PrivateLinkResource extends Resource {
  readonly properties?: {
    readonly groupId?: string;
    readonly requiredMembers?: readonly string[];
    readonly requiredZoneNames?: readonly string[];
  };
}

/** A list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly value?: readonly PrivateLinkResource[];
}

/** Blob restore parameters. */
export interface BlobRestoreParameters {
  readonly blobRanges: readonly { readonly startRange: string; readonly endRange: string }[];
  readonly timeToRestore: string;
}

/** Blob restore status. */
export interface BlobRestoreStatus {
  readonly failureReason?: string;
  readonly parameters?: BlobRestoreParameters;
  readonly restoreId?: string;
  readonly status?: string;
}

/** Describes Storage Resource Usage. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** The response from the List Usages operation. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** A storage SKU and its properties. */
export interface SkuInformation extends Resource {
  readonly capabilities?: readonly { readonly name?: string; readonly value?: string }[];
  readonly locations?: readonly string[];
  readonly resourceType?: string;
  readonly restrictions?: readonly {
    readonly reasonCode?: string;
    readonly type?: string;
    readonly values?: readonly string[];
  }[];
}

/** The response from the List Storage SKUs operation. */
export interface StorageSkuListResult {
  readonly value?: readonly SkuInformation[];
}

/** Storage REST API operation definition. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list Storage operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = redactBody(body);
  }
}

const MAX_DEPTH = 64;
const MAX_PAYLOAD_CHARS = 4 * 1024 * 1024;
const SECRET_KEY = /token|secret|password|key|authorization|sas|credential|signature/i;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH = /\.\.|[/\\\u0000-\u001f\u007f]|%2e|%2f|%5c/i;
const UNSAFE_HEADER_VALUE = /[\r\n\u0000]/;
const UNSAFE_HEADER_NAME = /[^!#$%&'*+.^_`|~0-9A-Za-z-]/;
const REDACTED = "[REDACTED]";

function assertSafeStructure(value: unknown, key: string, depth: number): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe object key refused: ${key}`);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeStructure(item, "", depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
      assertSafeStructure(child, childKey, depth + 1);
    }
  }
}

/**
 * Refuse prototype-pollution keys and absurdly deep payloads before serializing.
 * Throws instead of silently dropping the hostile keys.
 */
export function assertSafePayload(value: unknown): void {
  assertSafeStructure(value, "", 0);
}

function redact(value: unknown, key: string, depth: number): unknown {
  if (depth > MAX_DEPTH) {
    return REDACTED;
  }
  if (SECRET_KEY.test(key)) {
    return REDACTED;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redact(item, key, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
      out[childKey] = redact(child, childKey, depth + 1);
    }
    return out;
  }
  return value;
}

/** Strip credentials from an error body so tokens never leak into messages or logs. */
export function redactBody(body: unknown): unknown {
  if (typeof body === "string") {
    return body.replace(/Bearer\s+[^\s"',}]+/gi, `Bearer ${REDACTED}`).slice(0, 512);
  }
  return redact(body, "", 0);
}

/** Validate a header name and value, refusing CRLF / NUL injection. */
export function assertSafeHeader(name: string, value: string): void {
  if (!name || UNSAFE_HEADER_NAME.test(name)) {
    throw new Error(`Unsafe header name refused: ${name.slice(0, 32)}`);
  }
  if (UNSAFE_HEADER_VALUE.test(value)) {
    throw new Error(`Unsafe header value refused for ${name}`);
  }
  if (/^authorization$/i.test(name) && !/^Bearer [^\s]+$/.test(value)) {
    throw new Error("Malformed Authorization header refused");
  }
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parse(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_PAYLOAD_CHARS) {
    throw new ApiError("Response payload too large", status, undefined);
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text.slice(0, 256));
    }
    return text;
  }
}

/**
 * Typed client for the Azure Storage management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const accounts = await client.listStorageAccounts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly v: string;
  private readonly k: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;
  private pending: Promise<string> | null = null;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.v = options.apiVersion ?? API_VERSION;
    this.k = options.accessToken;
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
    for (const [name, value] of Object.entries(this.h)) {
      assertSafeHeader(name, value);
    }
  }

  /** Resolve the bearer token once, sharing one in-flight refresh across concurrent calls. */
  private token(): Promise<string> {
    const source = this.k;
    if (typeof source !== "function") {
      return Promise.resolve(source ?? "");
    }
    if (this.pending === null) {
      this.pending = (async () => String(await source()))().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(path: string, params: object = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const values = params as Record<string, PathValue>;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = Object.hasOwn(values, key)
        ? values[key]
        : key === "subscriptionId"
          ? this.subscriptionId
          : undefined;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const raw = String(value);
      if (UNSAFE_PATH.test(raw)) {
        throw new Error(`Unsafe path parameter: ${key}`);
      }
      return encodeURIComponent(raw);
    });
    const root = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${root}${resolved.startsWith("/") ? "" : "/"}${resolved}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter refused: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Storage/operations` — list provider operations. */
  listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", `${PROVIDER}/operations`, o);
  }

  /** `POST .../checkNameAvailability` — check whether a storage account name is available. */
  checkNameAvailability(
    body: StorageAccountCheckNameAvailabilityParameters,
    o: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send<CheckNameAvailabilityResult>("POST", `${SUB}/checkNameAvailability`, o, {}, body);
  }

  /** `GET .../locations/{location}/usages` — usage count and limit for a location. */
  listUsages(location: string, o: RequestOptions = {}): Promise<UsageListResult> {
    return this.send<UsageListResult>("GET", `${SUB}/locations/{location}/usages`, o, { location });
  }

  /** `GET .../skus` — list the storage SKUs available to the subscription. */
  listSkus(o: RequestOptions = {}): Promise<StorageSkuListResult> {
    return this.send<StorageSkuListResult>("GET", `${SUB}/skus`, o);
  }

  /** `GET .../storageAccounts` — list every storage account in the subscription. */
  listStorageAccounts(o: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.send<StorageAccountListResult>("GET", `${SUB}/storageAccounts`, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageAccounts` — list accounts in a group. */
  listByResourceGroup(resourceGroupName: string, o: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.send<StorageAccountListResult>("GET", ACCOUNTS, o, { resourceGroupName });
  }

  /** `GET .../storageAccounts/{accountName}` — get one storage account. */
  getAccount(params: AccountParams, expand?: string, o: RequestOptions = {}): Promise<StorageAccount> {
    return this.send<StorageAccount>("GET", ACCOUNT, o, params, undefined, { $expand: expand });
  }

  /** `PUT .../storageAccounts/{accountName}` — create or update a storage account. */
  createAccount(
    params: AccountParams,
    body: StorageAccountCreateParameters,
    o: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.send<StorageAccount>("PUT", ACCOUNT, o, params, body);
  }

  /** `PATCH .../storageAccounts/{accountName}` — update a storage account. */
  updateAccount(
    params: AccountParams,
    body: StorageAccountUpdateParameters,
    o: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.send<StorageAccount>("PATCH", ACCOUNT, o, params, body);
  }

  /** `DELETE .../storageAccounts/{accountName}` — delete a storage account. */
  async deleteAccount(params: AccountParams, o: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", ACCOUNT, o, params);
  }

  /** `POST .../ListAccountSas` — list account SAS credentials. */
  listAccountSas(
    params: AccountParams,
    body: AccountSasParameters,
    o: RequestOptions = {}
  ): Promise<ListAccountSasResponse> {
    return this.send<ListAccountSasResponse>("POST", `${ACCOUNT}/ListAccountSas`, o, params, body);
  }

  /** `POST .../ListServiceSas` — list service SAS credentials. */
  listServiceSas(
    params: AccountParams,
    body: ServiceSasParameters,
    o: RequestOptions = {}
  ): Promise<ListServiceSasResponse> {
    return this.send<ListServiceSasResponse>("POST", `${ACCOUNT}/ListServiceSas`, o, params, body);
  }

  /** `POST .../failover` — trigger a failover for a storage account. */
  async failover(params: AccountParams, o: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${ACCOUNT}/failover`, o, params);
  }

  /** `POST .../listKeys` — list the access keys of a storage account. */
  listKeys(
    params: AccountParams,
    expand?: string,
    o: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.send<StorageAccountListKeysResult>("POST", `${ACCOUNT}/listKeys`, o, params, undefined, {
      $expand: expand,
    });
  }

  /** `POST .../regenerateKey` — regenerate one access key. */
  regenerateKey(
    params: AccountParams,
    body: StorageAccountRegenerateKeyParameters,
    o: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.send<StorageAccountListKeysResult>("POST", `${ACCOUNT}/regenerateKey`, o, params, body);
  }

  /** `GET .../managementPolicies/{managementPolicyName}` — get a management policy. */
  getManagementPolicy(params: ManagementPolicyParams, o: RequestOptions = {}): Promise<ManagementPolicy> {
    return this.send<ManagementPolicy>("GET", POLICY, o, params);
  }

  /** `PUT .../managementPolicies/{managementPolicyName}` — set a management policy. */
  createManagementPolicy(
    params: ManagementPolicyParams,
    body: ManagementPolicy,
    o: RequestOptions = {}
  ): Promise<ManagementPolicy> {
    return this.send<ManagementPolicy>("PUT", POLICY, o, params, body);
  }

  /** `DELETE .../managementPolicies/{managementPolicyName}` — delete a management policy. */
  async deleteManagementPolicy(params: ManagementPolicyParams, o: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", POLICY, o, params);
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  getPrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    o: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.send<PrivateEndpointConnection>("GET", CONNECTION, o, params);
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  putPrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    body: PrivateEndpointConnection,
    o: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.send<PrivateEndpointConnection>("PUT", CONNECTION, o, params, body);
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async deletePrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    o: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", CONNECTION, o, params);
  }

  /** `GET .../privateLinkResources` — private link resources of a storage account. */
  listPrivateLinkResources(
    params: AccountParams,
    o: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    return this.send<PrivateLinkResourceListResult>("GET", `${ACCOUNT}/privateLinkResources`, o, params);
  }

  /** `POST .../restoreBlobRanges` — restore blobs in the specified ranges. */
  restoreBlobRanges(
    params: AccountParams,
    body: BlobRestoreParameters,
    o: RequestOptions = {}
  ): Promise<BlobRestoreStatus> {
    return this.send<BlobRestoreStatus>("POST", `${ACCOUNT}/restoreBlobRanges`, o, params, body);
  }

  /** `POST .../revokeUserDelegationKeys` — revoke user delegation keys. */
  async revokeUserDelegationKeys(params: AccountParams, o: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${ACCOUNT}/revokeUserDelegationKeys`, o, params);
  }

  private async send<T>(
    method: string,
    path: string,
    options: RequestOptions,
    params: object = {},
    body?: unknown,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, params, { ...query, "api-version": options.apiVersion ?? this.v });
    if (body !== undefined) {
      assertSafePayload(body);
    }
    let payload: string | undefined;
    try {
      payload = body === undefined ? undefined : JSON.stringify(body);
    } catch {
      throw new Error("Request body could not be serialized");
    }
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.h)) {
          assertSafeHeader(name, value);
          headers.set(name, value);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.token();
        if (token) {
          assertSafeHeader("Authorization", `Bearer ${token}`);
          headers.set("Authorization", `Bearer ${token}`);
        }
        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parse(await response.text(), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.r) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await pause(after > 0 ? Math.min(after * 1000, 2_000) : this.d * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.r) {
          throw error;
        }
        await pause(this.d * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
