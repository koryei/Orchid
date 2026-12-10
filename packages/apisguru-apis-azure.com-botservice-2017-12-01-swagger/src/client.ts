/**
 * Zero-dependency TypeScript SDK for Azure Bot Service management
 * (`apisguru-apis-azure.com-botservice-2017-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CHECK_NAME_PATH = "/providers/Microsoft.BotService/botServices/checkNameAvailability";
const OPERATIONS_PATH = "/providers/Microsoft.BotService/operations";
const BOTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/botServices";
const SERVICE_PROVIDERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders";
const BOT_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices";
const BOT_PATH = `${BOT_GROUP_PATH}/{resourceName}`;
const CONNECTION_PATH = `${BOT_PATH}/Connections/{connectionName}`;
const CONNECTION_SECRETS_PATH = `${CONNECTION_PATH}/listWithSecrets`;
const CHANNELS_PATH = `${BOT_PATH}/channels`;
const CHANNEL_PATH = `${CHANNELS_PATH}/{channelName}`;
const CHANNEL_KEYS_PATH = `${CHANNEL_PATH}/listChannelWithKeys`;
const CONNECTIONS_PATH = `${BOT_PATH}/connections`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CHECK_NAME_PATH, operationId: "Bots_GetCheckNameAvailability" },
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: BOTS_PATH, operationId: "Bots_List" },
  {
    method: "POST",
    path: SERVICE_PROVIDERS_PATH,
    operationId: "BotConnection_ListServiceProviders",
  },
  { method: "GET", path: BOT_GROUP_PATH, operationId: "Bots_ListByResourceGroup" },
  { method: "DELETE", path: BOT_PATH, operationId: "Bots_Delete" },
  { method: "GET", path: BOT_PATH, operationId: "Bots_Get" },
  { method: "PATCH", path: BOT_PATH, operationId: "Bots_Update" },
  { method: "PUT", path: BOT_PATH, operationId: "Bots_Create" },
  { method: "DELETE", path: CONNECTION_PATH, operationId: "BotConnection_Delete" },
  { method: "GET", path: CONNECTION_PATH, operationId: "BotConnection_Get" },
  { method: "PATCH", path: CONNECTION_PATH, operationId: "BotConnection_Update" },
  { method: "PUT", path: CONNECTION_PATH, operationId: "BotConnection_Create" },
  { method: "POST", path: CONNECTION_SECRETS_PATH, operationId: "BotConnection_ListWithSecrets" },
  { method: "GET", path: CHANNELS_PATH, operationId: "Channels_ListByResourceGroup" },
  { method: "DELETE", path: CHANNEL_PATH, operationId: "Channels_Delete" },
  { method: "GET", path: CHANNEL_PATH, operationId: "Channels_Get" },
  { method: "PATCH", path: CHANNEL_PATH, operationId: "Channels_Update" },
  { method: "PUT", path: CHANNEL_PATH, operationId: "Channels_Create" },
  { method: "POST", path: CHANNEL_KEYS_PATH, operationId: "Channels_ListWithKeys" },
  { method: "GET", path: CONNECTIONS_PATH, operationId: "BotConnection_ListByBotService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by every Bot Service resource. */
export interface Resource {
  etag?: string;
  id?: string;
  kind?: string;
  location?: string;
  name?: string;
  sku?: Sku;
  tags?: Record<string, string>;
  type?: string;
}

/** The SKU of the cognitive services account backing a bot. */
export interface Sku {
  name: "F0" | "S1";
  tier?: "Free" | "Standard";
}

/** The parameters that describe a bot. */
export interface BotProperties {
  configuredChannels?: string[];
  description?: string;
  developerAppInsightKey?: string;
  developerAppInsightsApiKey?: string;
  developerAppInsightsApplicationId?: string;
  displayName: string;
  enabledChannels?: string[];
  endpoint: string;
  endpointVersion?: string;
  iconUrl?: string;
  luisAppIds?: string[];
  luisKey?: string;
  msaAppId: string;
}

/** Bot resource definition. */
export interface Bot extends Resource {
  properties?: BotProperties;
}

/** Channel definition (discriminated by `channelName`). */
export interface Channel {
  channelName: string;
  properties?: Record<string, unknown>;
}

/** Bot channel resource definition. */
export interface BotChannel extends Resource {
  properties?: Channel;
}

/** Extra parameter of a connection setting. */
export interface ConnectionSettingParameter {
  key?: string;
  value?: string;
}

/** Properties of a connection setting. */
export interface ConnectionSettingProperties {
  clientId?: string;
  clientSecret?: string;
  parameters?: ConnectionSettingParameter[];
  scopes?: string;
  serviceProviderDisplayName?: string;
  serviceProviderId?: string;
  settingId?: string;
}

/** Bot connection setting resource definition. */
export interface ConnectionSetting extends Resource {
  properties?: ConnectionSettingProperties;
}

/** The list of bot service results. */
export interface BotResponseList {
  nextLink?: string;
  value?: Bot[];
}

/** The list of bot service channel results. */
export interface ChannelResponseList {
  nextLink?: string;
  value?: BotChannel[];
}

/** The list of bot service connection settings. */
export interface ConnectionSettingResponseList {
  nextLink?: string;
  value?: ConnectionSetting[];
}

/** Extra parameter specific to a service provider. */
export interface ServiceProviderParameter {
  default?: string;
  description?: string;
  displayName?: string;
  helpUrl?: string;
  name?: string;
  type?: string;
}

/** A service provider supported by Bot Service. */
export interface ServiceProvider {
  properties?: {
    devPortalUrl?: string;
    displayName?: string;
    iconUrl?: string;
    id?: string;
    parameters?: ServiceProviderParameter[];
    serviceProviderName?: string;
  };
}

/** The list of bot service providers. */
export interface ServiceProviderResponseList {
  nextLink?: string;
  value?: ServiceProvider[];
}

/** Display information of a Bot Service operation. */
export interface OperationDisplayInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** One operation supported by Bot Service management. */
export interface OperationEntity {
  display?: OperationDisplayInfo;
  name?: string;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** The list of Bot Service operations. */
export interface OperationEntityListResult {
  nextLink?: string;
  value?: OperationEntity[];
}

/** Request body of the name availability check. */
export interface CheckNameAvailabilityRequestBody {
  name?: string;
  type?: string;
}

/** Response body of the name availability check. */
export interface CheckNameAvailabilityResponseBody {
  message?: string;
  valid?: boolean;
}

/** Bot Service error body. */
export interface ErrorBody {
  code: string;
  message: string;
}

/** Bot Service error object. */
export interface ErrorResponse {
  error?: ErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-12-01`. */
  apiVersion?: string;
  /** Default Azure subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default resource group used when a call omits it. */
  resourceGroupName?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Scope selecting a subscription. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Scope selecting a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Scope selecting a bot resource. */
export interface BotParams extends ResourceGroupParams {
  resourceName: string;
}

/** Scope selecting a bot connection setting. */
export interface ConnectionParams extends BotParams {
  connectionName: string;
}

/** Scope selecting a bot channel registration. */
export interface ChannelParams extends BotParams {
  channelName: string;
}

/** Optional path values any operation may supply. */
interface PathScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly resourceName?: string;
  readonly connectionName?: string;
  readonly channelName?: string;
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
const DEFAULT_API_VERSION = "2017-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  path?: PathScope;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for Azure Bot Service management.
 *
 * @example
 * const client = new OrchidClient({ token, subscriptionId });
 * const bots = await client.botsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.BotService/botServices/checkNameAvailability` */
  botsGetCheckNameAvailability(
    body: CheckNameAvailabilityRequestBody,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResponseBody> {
    return this.send("GET", CHECK_NAME_PATH, { body, signal: options.signal });
  }

  /** `GET /providers/Microsoft.BotService/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.send("GET", OPERATIONS_PATH, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.BotService/botServices` */
  botsList(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<BotResponseList> {
    return this.send("GET", BOTS_PATH, { path: params, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders` */
  botConnectionListServiceProviders(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ServiceProviderResponseList> {
    return this.send("POST", SERVICE_PROVIDERS_PATH, { path: params, signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices` */
  botsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<BotResponseList> {
    return this.send("GET", BOT_GROUP_PATH, { path: params, signal: options.signal });
  }

  /** `DELETE .../botServices/{resourceName}` */
  botsDelete(params: BotParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", BOT_PATH, { path: params, signal: options.signal });
  }

  /** `GET .../botServices/{resourceName}` */
  botsGet(params: BotParams, options: RequestOptions = {}): Promise<Bot> {
    return this.send("GET", BOT_PATH, { path: params, signal: options.signal });
  }

  /** `PATCH .../botServices/{resourceName}` */
  botsUpdate(params: BotParams, body: Bot, options: RequestOptions = {}): Promise<Bot> {
    return this.send("PATCH", BOT_PATH, { path: params, body, signal: options.signal });
  }

  /** `PUT .../botServices/{resourceName}` */
  botsCreate(params: BotParams, body: Bot, options: RequestOptions = {}): Promise<Bot> {
    return this.send("PUT", BOT_PATH, { path: params, body, signal: options.signal });
  }

  /** `DELETE .../botServices/{resourceName}/Connections/{connectionName}` */
  botConnectionDelete(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", CONNECTION_PATH, { path: params, signal: options.signal });
  }

  /** `GET .../botServices/{resourceName}/Connections/{connectionName}` */
  botConnectionGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSetting> {
    return this.send("GET", CONNECTION_PATH, { path: params, signal: options.signal });
  }

  /** `PATCH .../botServices/{resourceName}/Connections/{connectionName}` */
  botConnectionUpdate(
    params: ConnectionParams,
    body: ConnectionSetting,
    options: RequestOptions = {}
  ): Promise<ConnectionSetting> {
    return this.send("PATCH", CONNECTION_PATH, { path: params, body, signal: options.signal });
  }

  /** `PUT .../botServices/{resourceName}/Connections/{connectionName}` */
  botConnectionCreate(
    params: ConnectionParams,
    body: ConnectionSetting,
    options: RequestOptions = {}
  ): Promise<ConnectionSetting> {
    return this.send("PUT", CONNECTION_PATH, { path: params, body, signal: options.signal });
  }

  /** `POST .../botServices/{resourceName}/Connections/{connectionName}/listWithSecrets` */
  botConnectionListWithSecrets(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSetting> {
    return this.send("POST", CONNECTION_SECRETS_PATH, { path: params, signal: options.signal });
  }

  /** `GET .../botServices/{resourceName}/channels` */
  channelsListByResourceGroup(
    params: BotParams,
    options: RequestOptions = {}
  ): Promise<ChannelResponseList> {
    return this.send("GET", CHANNELS_PATH, { path: params, signal: options.signal });
  }

  /** `DELETE .../botServices/{resourceName}/channels/{channelName}` */
  channelsDelete(params: ChannelParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", CHANNEL_PATH, { path: params, signal: options.signal });
  }

  /** `GET .../botServices/{resourceName}/channels/{channelName}` */
  channelsGet(params: ChannelParams, options: RequestOptions = {}): Promise<BotChannel> {
    return this.send("GET", CHANNEL_PATH, { path: params, signal: options.signal });
  }

  /** `PATCH .../botServices/{resourceName}/channels/{channelName}` */
  channelsUpdate(
    params: ChannelParams,
    body: BotChannel,
    options: RequestOptions = {}
  ): Promise<BotChannel> {
    return this.send("PATCH", CHANNEL_PATH, { path: params, body, signal: options.signal });
  }

  /** `PUT .../botServices/{resourceName}/channels/{channelName}` */
  channelsCreate(
    params: ChannelParams,
    body: BotChannel,
    options: RequestOptions = {}
  ): Promise<BotChannel> {
    return this.send("PUT", CHANNEL_PATH, { path: params, body, signal: options.signal });
  }

  /** `POST .../botServices/{resourceName}/channels/{channelName}/listChannelWithKeys` */
  channelsListWithKeys(params: ChannelParams, options: RequestOptions = {}): Promise<BotChannel> {
    return this.send("POST", CHANNEL_KEYS_PATH, { path: params, signal: options.signal });
  }

  /** `GET .../botServices/{resourceName}/connections` */
  botConnectionListByBotService(
    params: BotParams,
    options: RequestOptions = {}
  ): Promise<ConnectionSettingResponseList> {
    return this.send("GET", CONNECTIONS_PATH, { path: params, signal: options.signal });
  }

  private pathValues(path: PathScope | undefined): Record<string, string | undefined> {
    return {
      subscriptionId: path?.subscriptionId ?? this.subscriptionId,
      resourceGroupName: path?.resourceGroupName ?? this.resourceGroupName,
      resourceName: path?.resourceName,
      connectionName: path?.connectionName,
      channelName: path?.channelName,
    };
  }

  private async send<T>(method: string, template: string, params: CallParams): Promise<T> {
    const path = fillPath(template, this.pathValues(params.path));
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...params.query });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", headerValue(`Bearer ${this.token}`));
        }
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: params.body === undefined ? undefined : JSON.stringify(params.body),
          signal: controller.signal,
        });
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
          `HTTP ${response.status} for ${method} ${path}`,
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
        throw error;
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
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
