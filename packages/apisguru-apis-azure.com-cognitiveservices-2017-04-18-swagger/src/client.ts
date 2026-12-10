/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services Management
 * API (`apisguru-apis-azure.com-cognitiveservices-2017-04-18-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.CognitiveServices/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts",
    operationId: "Accounts_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/checkDomainAvailability",
    operationId: "CheckDomainAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/locations/{location}/checkSkuAvailability",
    operationId: "CheckSkuAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/skus",
    operationId: "ResourceSkus_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "Accounts_GetProperties",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "Accounts_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys",
    operationId: "Accounts_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey",
    operationId: "Accounts_RegenerateKey",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus",
    operationId: "Accounts_ListSkus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/usages",
    operationId: "Accounts_GetUsages",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The kind of Cognitive Services account (e.g. `Face`, `Emotion`, `Bing.Search`). */
export type CognitiveServicesAccountKind = string;

/** The name of a Cognitive Services SKU (e.g. `F0`, `S0`, `P2`). */
export type SkuName = string;

/** The unit of a usage metric. */
export type UnitType =
  | "Count"
  | "Bytes"
  | "Seconds"
  | "Percent"
  | "CountPerSecond"
  | "BytesPerSecond"
  | "Milliseconds";

/** Cognitive Services account quota usage status. */
export type QuotaUsageStatus = "Included" | "Blocked" | "InOverage" | "Unknown";

/** The provisioning state of a Cognitive Services account. */
export type ProvisioningState = "Creating" | "ResolvingDNS" | "Moving" | "Deleting" | "Succeeded" | "Failed";

/** The default action of a network rule set when no rule matches. */
export type NetworkRuleAction = "Allow" | "Deny";

/** Display metadata of one Cognitive Services operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation supported by Cognitive Services. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** The paged list of Cognitive Services operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** A metric name reported by the usages endpoint. */
export interface MetricName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** The usage data for a usage request. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: MetricName;
  readonly nextResetTime?: string;
  readonly quotaPeriod?: string;
  readonly status?: QuotaUsageStatus;
  readonly unit?: UnitType;
}

/** The response to a list usage request. */
export interface UsagesResult {
  readonly value?: readonly Usage[];
}

/** An IP address rule governing network accessibility. */
export interface IpRule {
  readonly value: string;
}

/** A virtual network rule governing network accessibility. */
export interface VirtualNetworkRule {
  readonly id: string;
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly state?: string;
}

/** A set of rules governing network accessibility. */
export interface NetworkRuleSet {
  readonly defaultAction?: NetworkRuleAction;
  readonly ipRules?: readonly IpRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** The api properties for special APIs. */
export interface CognitiveServicesAccountApiProperties {
  readonly eventHubConnectionString?: string;
  readonly qnaRuntimeEndpoint?: string;
  readonly statisticsEnabled?: boolean;
  readonly storageAccountConnectionString?: string;
}

/** Properties of a Cognitive Services account. */
export interface CognitiveServicesAccountProperties {
  readonly apiProperties?: CognitiveServicesAccountApiProperties;
  readonly customSubDomainName?: string;
  readonly endpoint?: string;
  readonly internalId?: string;
  readonly networkAcls?: NetworkRuleSet;
  readonly provisioningState?: ProvisioningState;
}

/** The SKU tier, derived from the SKU name. */
export type SkuTier = "Free" | "Standard" | "Premium";

/** The SKU of a Cognitive Services account. */
export interface Sku {
  readonly name: SkuName;
  readonly tier?: SkuTier;
}

/** A Cognitive Services resource: account, type, location and SKU. */
export interface CognitiveServicesAccount {
  readonly etag?: string;
  readonly id?: string;
  readonly kind?: CognitiveServicesAccountKind;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: CognitiveServicesAccountProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The paged list of Cognitive Services accounts. */
export interface CognitiveServicesAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly CognitiveServicesAccount[];
}

/** A Cognitive Services resource type paired with a SKU. */
export interface CognitiveServicesResourceAndSku {
  readonly resourceType?: string;
  readonly sku?: Sku;
}

/** The list of SKUs available for an account. */
export interface CognitiveServicesAccountEnumerateSkusResult {
  readonly value?: readonly CognitiveServicesResourceAndSku[];
}

/** The access keys of a Cognitive Services account. */
export interface CognitiveServicesAccountKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Parameter body for `checkDomainAvailability`. */
export interface CheckDomainAvailabilityParameter {
  readonly subdomainName: string;
  readonly type: string;
}

/** Result of `checkDomainAvailability`. */
export interface CheckDomainAvailabilityResult {
  readonly isSubdomainAvailable?: boolean;
  readonly reason?: string;
  readonly subdomainName?: string;
  readonly type?: string;
}

/** Parameter body for `checkSkuAvailability`. */
export interface CheckSkuAvailabilityParameter {
  readonly kind: CognitiveServicesAccountKind;
  readonly skus: readonly SkuName[];
  readonly type: string;
}

/** One result of `checkSkuAvailability`. */
export interface CheckSkuAvailabilityResult {
  readonly kind?: CognitiveServicesAccountKind;
  readonly message?: string;
  readonly reason?: string;
  readonly skuAvailable?: boolean;
  readonly skuName?: SkuName;
  readonly type?: string;
}

/** The list returned by `checkSkuAvailability`. */
export interface CheckSkuAvailabilityResultList {
  readonly value?: readonly CheckSkuAvailabilityResult[];
}

/** Parameter body for `regenerateKey`. */
export interface RegenerateKeyParameters {
  readonly keyName: "Key1" | "Key2";
}

/** Restrictions that make a SKU unusable in some locations or zones. */
export interface ResourceSkuRestrictionInfo {
  readonly locations?: readonly string[];
  readonly zones?: readonly string[];
}

/** Describes restrictions of a SKU. */
export interface ResourceSkuRestrictions {
  readonly reasonCode?: "QuotaId" | "NotAvailableForSubscription";
  readonly restrictionInfo?: ResourceSkuRestrictionInfo;
  readonly type?: "Location" | "Zone";
  readonly values?: readonly string[];
}

/** Describes an available Cognitive Services SKU. */
export interface ResourceSku {
  readonly kind?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly ResourceSkuRestrictions[];
  readonly tier?: string;
}

/** The Get Skus operation response. */
export interface ResourceSkusResult {
  readonly nextLink?: string;
  readonly value: readonly ResourceSku[];
}

/** Cognitive Services error body. */
export interface ErrorBody {
  readonly code: string;
  readonly message: string;
}

/** Cognitive Services error object. */
export interface ErrorDefinition {
  readonly error?: ErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Options accepted by `Operations_List`. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped read operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `CheckSkuAvailability`. */
export interface CheckSkuAvailabilityParams {
  subscriptionId: string;
  location: string;
  body: CheckSkuAvailabilityParameter;
  apiVersion?: string;
}

/** Options accepted by `CheckDomainAvailability`. */
export interface CheckDomainAvailabilityParams {
  subscriptionId: string;
  body: CheckDomainAvailabilityParameter;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped collection operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by account-scoped operations. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Options accepted by `Accounts_Create` and `Accounts_Update`. */
export interface AccountBodyParams extends AccountParams {
  body: CognitiveServicesAccount;
}

/** Options accepted by `Accounts_RegenerateKey`. */
export interface RegenerateKeyParams extends AccountParams {
  body: RegenerateKeyParameters;
}

/** Options accepted by `Accounts_GetUsages`. */
export interface AccountUsagesParams extends AccountParams {
  filter?: string;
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
const DEFAULT_API_VERSION = "2017-04-18";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ACCOUNTS_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}";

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

function pathParams(params: {
  subscriptionId: string;
  resourceGroupName?: string;
  accountName?: string;
  location?: string;
}): string {
  let path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}`;
  if (params.resourceGroupName !== undefined) {
    path += `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}`;
  }
  path += "/providers/Microsoft.CognitiveServices";
  if (params.accountName !== undefined) {
    path += `/accounts/${encodeSegment(params.accountName, "accountName")}`;
  }
  if (params.location !== undefined) {
    path += `/locations/${encodeSegment(params.location, "location")}`;
  }
  return path;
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

/**
 * Typed client for the Azure Cognitive Services Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.accountsList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.CognitiveServices/operations` — list all available operations. */
  async operationsList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>(
      "GET",
      "/providers/Microsoft.CognitiveServices/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts` — accounts of a subscription. */
  async accountsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountListResult> {
    return this.request<CognitiveServicesAccountListResult>(
      "GET",
      `${pathParams(params)}/accounts`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../checkDomainAvailability` — check whether an account subdomain is available. */
  async checkDomainAvailability(
    params: CheckDomainAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckDomainAvailabilityResult> {
    return this.request<CheckDomainAvailabilityResult>(
      "POST",
      `${pathParams(params)}/checkDomainAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../locations/{location}/checkSkuAvailability` — check SKU availability in a location. */
  async checkSkuAvailability(
    params: CheckSkuAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckSkuAvailabilityResultList> {
    return this.request<CheckSkuAvailabilityResultList>(
      "POST",
      `${pathParams(params)}/checkSkuAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/skus` — SKUs for the subscription. */
  async resourceSkusList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ResourceSkusResult> {
    return this.request<ResourceSkusResult>(
      "GET",
      `${pathParams(params)}/skus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts` — accounts of a group. */
  async accountsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountListResult> {
    return this.request<CognitiveServicesAccountListResult>(
      "GET",
      `${pathParams(params)}/accounts`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}` — delete a Cognitive Services account. */
  async accountsDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}` — properties of one Cognitive Services account. */
  async accountsGetProperties(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccount> {
    return this.request<CognitiveServicesAccount>(
      "GET",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../accounts/{accountName}` — update a Cognitive Services account. */
  async accountsUpdate(
    params: AccountBodyParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccount> {
    return this.request<CognitiveServicesAccount>(
      "PATCH",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../accounts/{accountName}` — create a Cognitive Services account. */
  async accountsCreate(
    params: AccountBodyParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccount> {
    return this.request<CognitiveServicesAccount>(
      "PUT",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../accounts/{accountName}/listKeys` — list the account keys. */
  async accountsListKeys(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountKeys> {
    return this.request<CognitiveServicesAccountKeys>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../accounts/{accountName}/regenerateKey` — regenerate one account key. */
  async accountsRegenerateKey(
    params: RegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountKeys> {
    return this.request<CognitiveServicesAccountKeys>(
      "POST",
      `${this.accountPath(params)}/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../accounts/{accountName}/skus` — available SKUs for an account. */
  async accountsListSkus(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountEnumerateSkusResult> {
    return this.request<CognitiveServicesAccountEnumerateSkusResult>(
      "GET",
      `${this.accountPath(params)}/skus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}/usages` — quota usages for an account. */
  async accountsGetUsages(
    params: AccountUsagesParams,
    options: RequestOptions = {}
  ): Promise<UsagesResult> {
    return this.request<UsagesResult>(
      "GET",
      `${this.accountPath(params)}/usages`,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      undefined,
      options
    );
  }

  private accountPath(params: AccountParams): string {
    return ACCOUNTS_BASE.replace("{subscriptionId}", encodeSegment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", encodeSegment(params.resourceGroupName, "resourceGroupName"))
      .replace("{accountName}", encodeSegment(params.accountName, "accountName"));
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
