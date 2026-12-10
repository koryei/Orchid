/**
 * Zero-dependency TypeScript SDK for the Microsoft Engagement Fabric resource
 * provider (`apisguru-apis-azure.com-engagementfabric-engagementfabric-2018-09-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the EngagementFabric OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.EngagementFabric/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/Accounts",
    operationId: "Accounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/skus",
    operationId: "SKUs_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels",
    operationId: "Channels_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels/{channelName}",
    operationId: "Channels_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels/{channelName}",
    operationId: "Channels_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels/{channelName}",
    operationId: "Channels_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/listChannelTypes",
    operationId: "Accounts_ListChannelTypes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/listKeys",
    operationId: "Accounts_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/regenerateKey",
    operationId: "Accounts_RegenerateKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/checkNameAvailability",
    operationId: "CheckNameAvailability",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values accepted by the URL builder. */
export type PathParams = Readonly<Record<string, string>>;

/** Display information of an EngagementFabric operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A single EngagementFabric operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** The list of EngagementFabric operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
}

/** The EngagementFabric SKU. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
}

/** Base model for an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Base model for a tracked Azure resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly sku: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The EngagementFabric account. */
export type Account = TrackedResource;

/** The list of EngagementFabric accounts. */
export interface AccountList {
  readonly value?: readonly Account[];
}

/** The patch of an EngagementFabric account. */
export interface AccountPatch {
  readonly tags?: Readonly<Record<string, string>>;
}

/** The EngagementFabric channel properties. */
export interface ChannelProperties {
  readonly channelFunctions?: readonly string[];
  readonly channelType: string;
  readonly credentials?: Readonly<Record<string, string>>;
}

/** The EngagementFabric channel. */
export interface Channel extends Resource {
  readonly properties?: ChannelProperties;
}

/** The list of EngagementFabric channels. */
export interface ChannelList {
  readonly value?: readonly Channel[];
}

/** EngagementFabric channel description. */
export interface ChannelTypeDescription {
  readonly channelDescription?: string;
  readonly channelFunctions?: readonly string[];
  readonly channelType?: string;
}

/** List of EngagementFabric channel descriptions. */
export interface ChannelTypeDescriptionList {
  readonly value?: readonly ChannelTypeDescription[];
}

/** The parameter for a name availability check. */
export interface CheckNameAvailabilityParameter {
  readonly name: string;
  readonly type: string;
}

/** The reason of a name availability result. */
export type CheckNameUnavailableReason = "Invalid" | "AlreadyExists";

/** The result of a name availability check. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: CheckNameUnavailableReason;
}

/** Content of the default error response. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** The default error response. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** The rank of an EngagementFabric account key. */
export type KeyRank = "PrimaryKey" | "SecondaryKey";

/** The description of an EngagementFabric account key. */
export interface KeyDescription {
  readonly name?: string;
  readonly rank?: KeyRank;
  readonly value?: string;
}

/** The list of EngagementFabric account keys. */
export interface KeyDescriptionList {
  readonly value?: readonly KeyDescription[];
}

/** The parameter to regenerate a single EngagementFabric account key. */
export interface RegenerateKeyParameter {
  readonly name: string;
  readonly rank: KeyRank;
}

/** Locations and zones info for a SKU. */
export interface SkuLocationInfoItem {
  readonly location?: string;
  readonly zones?: readonly string[];
}

/** EngagementFabric SKU description of a given resource type. */
export interface SkuDescription {
  readonly locationInfo?: readonly SkuLocationInfoItem[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly Readonly<Record<string, unknown>>[];
  readonly tier?: string;
}

/** The list of EngagementFabric SKU descriptions. */
export interface SkuDescriptionList {
  readonly value?: readonly SkuDescription[];
}

/** Constructor options for {@link EngagementFabricClient}. */
export interface ClientOptions {
  /** API root. Defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter. Defaults to the document version. */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds. Defaults to 15000. */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures. Defaults to 2. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. Defaults to 50. */
  baseDelayMs?: number;
  /** Injectable fetch implementation. Defaults to `globalThis.fetch`. */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options accepted by operations that only take a subscription id. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Options accepted by operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Options accepted by operations scoped to an account. */
export interface AccountParams extends ResourceGroupParams {
  readonly accountName: string;
}

/** Options accepted by operations scoped to a channel. */
export interface ChannelParams extends AccountParams {
  readonly channelName: string;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  readonly apiVersion?: string;
}

/** Options accepted by `Accounts_ListByResourceGroup`. */
export interface AccountsListByResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Options accepted by `Accounts_Update`. */
export interface AccountsUpdateParams extends AccountParams {
  readonly body: AccountPatch;
}

/** Options accepted by `Accounts_CreateOrUpdate`. */
export interface AccountsCreateOrUpdateParams extends AccountParams {
  readonly body: Account;
}

/** Options accepted by `Channels_CreateOrUpdate`. */
export interface ChannelsCreateOrUpdateParams extends ChannelParams {
  readonly body: Channel;
}

/** Options accepted by `Accounts_RegenerateKey`. */
export interface AccountsRegenerateKeyParams extends AccountParams {
  readonly body: RegenerateKeyParameter;
}

/** Options accepted by `CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends ResourceGroupParams {
  readonly body: CheckNameAvailabilityParameter;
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
const DEFAULT_API_VERSION = "2018-09-01-preview";
const API_VERSION_QUERY = "api-version";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}";
const CHANNEL_PATH = `${ACCOUNT_PATH}/Channels/{channelName}`;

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
  if (/[\\/]|\.\./.test(value)) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value, key);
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

interface CallSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams: PathParams;
  readonly apiVersion: string | undefined;
  readonly body: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure EngagementFabric resource provider.
 *
 * @example
 * const client = new EngagementFabricClient({ accessToken: token });
 * const accounts = await client.accountsList({ subscriptionId });
 */
export class EngagementFabricClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.EngagementFabric/operations` — list EngagementFabric operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationList> {
    return this.call<OperationList>({
      method: "GET",
      path: "/providers/Microsoft.EngagementFabric/operations",
      pathParams: {},
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/Accounts` — list accounts in a subscription. */
  async accountsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<AccountList> {
    return this.call<AccountList>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/Accounts",
      pathParams: { subscriptionId: params.subscriptionId },
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/skus` — list available SKUs. */
  async skusList(params: SubscriptionParams, options: RequestOptions = {}): Promise<SkuDescriptionList> {
    return this.call<SkuDescriptionList>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/skus",
      pathParams: { subscriptionId: params.subscriptionId },
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts` — list accounts in a resource group. */
  async accountsListByResourceGroup(
    params: AccountsListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AccountList> {
    return this.call<AccountList>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts",
      pathParams: { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `DELETE .../Accounts/{accountName}` — delete an EngagementFabric account. */
  async accountsDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>({
      method: "DELETE",
      path: ACCOUNT_PATH,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `GET .../Accounts/{accountName}` — get an EngagementFabric account. */
  async accountsGet(params: AccountParams, options: RequestOptions = {}): Promise<Account> {
    return this.call<Account>({
      method: "GET",
      path: ACCOUNT_PATH,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `PATCH .../Accounts/{accountName}` — update an EngagementFabric account. */
  async accountsUpdate(params: AccountsUpdateParams, options: RequestOptions = {}): Promise<Account> {
    return this.call<Account>({
      method: "PATCH",
      path: ACCOUNT_PATH,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: params.body,
      options,
    });
  }

  /** `PUT .../Accounts/{accountName}` — create or update an EngagementFabric account. */
  async accountsCreateOrUpdate(
    params: AccountsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.call<Account>({
      method: "PUT",
      path: ACCOUNT_PATH,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: params.body,
      options,
    });
  }

  /** `GET .../Accounts/{accountName}/Channels` — list the channels of an account. */
  async channelsListByAccount(params: AccountParams, options: RequestOptions = {}): Promise<ChannelList> {
    return this.call<ChannelList>({
      method: "GET",
      path: `${ACCOUNT_PATH}/Channels`,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `DELETE .../Channels/{channelName}` — delete a channel. */
  async channelsDelete(params: ChannelParams, options: RequestOptions = {}): Promise<void> {
    await this.call<unknown>({
      method: "DELETE",
      path: CHANNEL_PATH,
      pathParams: this.channelPathParams(params),
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `GET .../Channels/{channelName}` — get a channel. */
  async channelsGet(params: ChannelParams, options: RequestOptions = {}): Promise<Channel> {
    return this.call<Channel>({
      method: "GET",
      path: CHANNEL_PATH,
      pathParams: this.channelPathParams(params),
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `PUT .../Channels/{channelName}` — create or update a channel. */
  async channelsCreateOrUpdate(
    params: ChannelsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Channel> {
    return this.call<Channel>({
      method: "PUT",
      path: CHANNEL_PATH,
      pathParams: this.channelPathParams(params),
      apiVersion: params.apiVersion,
      body: params.body,
      options,
    });
  }

  /** `POST .../Accounts/{accountName}/listChannelTypes` — list available channel types and functions. */
  async accountsListChannelTypes(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<ChannelTypeDescriptionList> {
    return this.call<ChannelTypeDescriptionList>({
      method: "POST",
      path: `${ACCOUNT_PATH}/listChannelTypes`,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `POST .../Accounts/{accountName}/listKeys` — list the keys of an account. */
  async accountsListKeys(params: AccountParams, options: RequestOptions = {}): Promise<KeyDescriptionList> {
    return this.call<KeyDescriptionList>({
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: undefined,
      options,
    });
  }

  /** `POST .../Accounts/{accountName}/regenerateKey` — regenerate an account key. */
  async accountsRegenerateKey(
    params: AccountsRegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<KeyDescription> {
    return this.call<KeyDescription>({
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKey`,
      pathParams: this.accountPathParams(params),
      apiVersion: params.apiVersion,
      body: params.body,
      options,
    });
  }

  /** `POST .../checkNameAvailability` — check the availability of an EngagementFabric resource name. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.call<CheckNameAvailabilityResult>({
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/checkNameAvailability",
      pathParams: { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      apiVersion: params.apiVersion,
      body: params.body,
      options,
    });
  }

  private accountPathParams(params: AccountParams): PathParams {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    };
  }

  private channelPathParams(params: ChannelParams): PathParams {
    return { ...this.accountPathParams(params), channelName: params.channelName };
  }

  private async call<T>(spec: CallSpec): Promise<T> {
    const url = this.buildUrl(fillPath(spec.path, spec.pathParams), {
      [API_VERSION_QUERY]: spec.apiVersion ?? this.apiVersion,
    });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new EngagementFabricClient(options)`. */
export function createClient(options: ClientOptions = {}): EngagementFabricClient {
  return new EngagementFabricClient(options);
}
