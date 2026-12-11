/**
 * Zero-dependency TypeScript SDK for the Azure Bot Service Resource Provider.
 *
 * Table-driven: every operation is one row of (method, path, operationId) and
 * the typed methods are generated from that table, so the runtime stays small.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type Row = readonly [method: string, path: string, operationId: string];

const BOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices";

const ENDPOINTS: readonly Row[] = [
  ["POST", "/providers/Microsoft.BotService/checkEnterpriseChannelNameAvailability", "EnterpriseChannels_CheckNameAvailability"],
  ["POST", "/providers/Microsoft.BotService/checkNameAvailability", "Bots_GetCheckNameAvailability"],
  ["GET", "/providers/Microsoft.BotService/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/botServices", "Bots_List"],
  ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders", "BotConnection_ListServiceProviders"],
  ["GET", BOT, "Bots_ListByResourceGroup"],
  ["DELETE", `${BOT}/{resourceName}`, "Bots_Delete"],
  ["GET", `${BOT}/{resourceName}`, "Bots_Get"],
  ["PATCH", `${BOT}/{resourceName}`, "Bots_Update"],
  ["PUT", `${BOT}/{resourceName}`, "Bots_Create"],
  ["DELETE", `${BOT}/{resourceName}/Connections/{connectionName}`, "BotConnection_Delete"],
  ["GET", `${BOT}/{resourceName}/Connections/{connectionName}`, "BotConnection_Get"],
  ["PATCH", `${BOT}/{resourceName}/Connections/{connectionName}`, "BotConnection_Update"],
  ["PUT", `${BOT}/{resourceName}/Connections/{connectionName}`, "BotConnection_Create"],
  ["POST", `${BOT}/{resourceName}/Connections/{connectionName}/listWithSecrets`, "BotConnection_ListWithSecrets"],
  ["GET", `${BOT}/{resourceName}/channels`, "Channels_ListByResourceGroup"],
  ["DELETE", `${BOT}/{resourceName}/channels/{channelName}`, "Channels_Delete"],
  ["GET", `${BOT}/{resourceName}/channels/{channelName}`, "Channels_Get"],
  ["PATCH", `${BOT}/{resourceName}/channels/{channelName}`, "Channels_Update"],
  ["PUT", `${BOT}/{resourceName}/channels/{channelName}`, "Channels_Create"],
  ["POST", `${BOT}/{resourceName}/channels/{channelName}/listChannelWithKeys`, "Channels_ListWithKeys"],
  ["GET", `${BOT}/{resourceName}/connections`, "BotConnection_ListByBotService"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels", "EnterpriseChannels_ListByResourceGroup"],
  ["DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels/{resourceName}", "EnterpriseChannels_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels/{resourceName}", "EnterpriseChannels_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels/{resourceName}", "EnterpriseChannels_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels/{resourceName}", "EnterpriseChannels_Create"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Channel discriminators understood by the Bot Service. */
export const CHANNEL_NAMES = [
  "FacebookChannel",
  "EmailChannel",
  "KikChannel",
  "TelegramChannel",
  "SlackChannel",
  "MsTeamsChannel",
  "SkypeChannel",
  "WebChatChannel",
  "DirectLineChannel",
  "SmsChannel",
] as const;

/** A Bot Service channel name. */
export type ChannelName = (typeof CHANNEL_NAMES)[number];

/** Indicates the type of bot service. */
export type Kind = "sdk" | "designer" | "bot" | "function";

/** The name of a SKU. */
export type SkuName = "F0" | "S1";

/** The SKU tier, derived from the SKU name. */
export type SkuTier = "Free" | "Standard";

/** The SKU of the cognitive services account. */
export interface Sku {
  readonly name: SkuName;
  readonly tier?: SkuTier;
}

/** Azure resource envelope shared by every Bot Service resource. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly kind?: Kind;
  readonly location?: string;
  readonly name?: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Bot Service error body. */
export interface ErrorBody {
  readonly code: string;
  readonly message: string;
}

/** Bot Service error object. */
export interface BotServiceError {
  readonly error?: ErrorBody;
}

/** The parameters used to configure a Bot. */
export interface BotProperties {
  readonly configuredChannels?: string[];
  readonly description?: string;
  readonly developerAppInsightKey?: string;
  readonly developerAppInsightsApiKey?: string;
  readonly developerAppInsightsApplicationId?: string;
  readonly displayName?: string;
  readonly enabledChannels?: string[];
  readonly endpoint?: string;
  readonly endpointVersion?: string;
  readonly iconUrl?: string;
  readonly luisAppIds?: string[];
  readonly luisKey?: string;
  readonly msaAppId?: string;
}

/** Bot resource definition. */
export interface Bot extends Resource {
  readonly properties?: BotProperties;
}

/** Channel definition (base shape shared by every channel kind). */
export interface Channel {
  readonly channelName: string;
  readonly properties?: Record<string, unknown>;
}

/** Bot channel resource definition. */
export interface BotChannel extends Resource {
  readonly properties?: Channel;
}

/** Extra parameter of a connection setting. */
export interface ConnectionSettingParameter {
  readonly key?: string;
  readonly value?: string;
}

/** Properties of a connection setting item. */
export interface ConnectionSettingProperties {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly parameters?: ConnectionSettingParameter[];
  readonly scopes?: string;
  readonly serviceProviderDisplayName?: string;
  readonly serviceProviderId?: string;
  readonly settingId?: string;
}

/** Bot connection setting resource definition. */
export interface ConnectionSetting extends Resource {
  readonly properties?: ConnectionSettingProperties;
}

/** Lifecycle state of an Enterprise Channel node. */
export type EnterpriseChannelNodeState =
  | "Creating"
  | "CreateFailed"
  | "Started"
  | "Starting"
  | "StartFailed"
  | "Stopped"
  | "Stopping"
  | "StopFailed"
  | "Deleting"
  | "DeleteFailed";

/** Lifecycle state of an Enterprise Channel. */
export type EnterpriseChannelState = EnterpriseChannelNodeState;

/** Properties specific to an Enterprise Channel node. */
export interface EnterpriseChannelNode {
  readonly azureLocation: string;
  readonly azureSku: string;
  readonly id?: string;
  readonly name: string;
  readonly state?: EnterpriseChannelNodeState;
}

/** Parameters used to configure an Enterprise Channel. */
export interface EnterpriseChannelProperties {
  readonly nodes: EnterpriseChannelNode[];
  readonly state?: EnterpriseChannelState;
}

/** Enterprise Channel resource definition. */
export interface EnterpriseChannel extends Resource {
  readonly properties?: EnterpriseChannelProperties;
}

/** Request body used to check bot name availability. */
export interface CheckNameAvailabilityRequestBody {
  readonly name?: string;
  readonly type?: string;
}

/** Response body of a bot name availability check. */
export interface CheckNameAvailabilityResponseBody {
  readonly message?: string;
  readonly valid?: boolean;
}

/** Request body used to check Enterprise Channel name availability. */
export interface EnterpriseChannelCheckNameAvailabilityRequest {
  readonly name?: string;
}

/** Response body of an Enterprise Channel name availability check. */
export interface EnterpriseChannelCheckNameAvailabilityResponse {
  readonly message?: string;
  readonly valid?: boolean;
}

/** Display metadata of one Bot Service operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation supported by Bot Service Management. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged list of Bot Service operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: OperationEntity[];
}

/** Paged list of bot resources. */
export interface BotResponseList {
  readonly nextLink?: string;
  readonly value?: Bot[];
}

/** Paged list of bot channel resources. */
export interface BotChannelResponseList {
  readonly nextLink?: string;
  readonly value?: BotChannel[];
}

/** Paged list of connection settings. */
export interface ConnectionSettingResponseList {
  readonly nextLink?: string;
  readonly value?: ConnectionSetting[];
}

/** Paged list of Enterprise Channels. */
export interface EnterpriseChannelResponseList {
  readonly nextLink?: string;
  readonly value?: EnterpriseChannel[];
}

/** Parameter exposed by an auth service provider. */
export interface ServiceProviderParameter {
  readonly default?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly helpUrl?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of an auth service provider. */
export interface ServiceProviderProperties {
  readonly devPortalUrl?: string;
  readonly displayName?: string;
  readonly iconUrl?: string;
  readonly id?: string;
  readonly parameters?: ServiceProviderParameter[];
  readonly serviceProviderName?: string;
}

/** Service provider definition. */
export interface ServiceProvider {
  readonly properties?: ServiceProviderProperties;
}

/** Paged list of service providers. */
export interface ServiceProviderResponseList {
  readonly nextLink?: string;
  readonly value?: ServiceProvider[];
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
  /** Upper bound for a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters shared by every resource-group-scoped operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying a Bot Service resource. */
export interface BotResourceParams extends ResourceGroupParams {
  resourceName: string;
}

/** Parameters identifying a connection setting. */
export interface ConnectionParams extends BotResourceParams {
  connectionName: string;
}

/** Parameters identifying a channel registration. */
export interface ChannelParams extends BotResourceParams {
  channelName: string;
}

/** Parameters for operations that only carry an `api-version`. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters of `botsCreate` / `botsUpdate`. */
export type BotBodyParams = BotResourceParams & { body: Bot };

/** Parameters of `botsGetCheckNameAvailability`. */
export type CheckNameAvailabilityParams = ApiVersionParams & {
  body: CheckNameAvailabilityRequestBody;
};

/** Parameters of `enterpriseChannelsCheckNameAvailability`. */
export type EnterpriseChannelCheckNameAvailabilityParams = ApiVersionParams & {
  body: EnterpriseChannelCheckNameAvailabilityRequest;
};

/** Parameters of `channelsCreate` / `channelsUpdate`. */
export type ChannelBodyParams = BotResourceParams & { channelName: string; body: BotChannel };

/** Parameters of `botConnectionCreate` / `botConnectionUpdate`. */
export type ConnectionBodyParams = ConnectionParams & { body: ConnectionSetting };

/** Parameters of `enterpriseChannelsCreate` / `enterpriseChannelsUpdate`. */
export type EnterpriseChannelBodyParams = ResourceGroupParams & {
  resourceName: string;
  body: EnterpriseChannel;
};

/** Every operation exposed by {@link OrchidClient}. */
export interface BotApi {
  enterpriseChannelsCheckNameAvailability(params: EnterpriseChannelCheckNameAvailabilityParams, options?: RequestOptions): Promise<EnterpriseChannelCheckNameAvailabilityResponse>;
  botsGetCheckNameAvailability(params: CheckNameAvailabilityParams, options?: RequestOptions): Promise<CheckNameAvailabilityResponseBody>;
  operationsList(params?: ApiVersionParams, options?: RequestOptions): Promise<OperationEntityListResult>;
  botsList(params: SubscriptionParams, options?: RequestOptions): Promise<BotResponseList>;
  botConnectionListServiceProviders(params: SubscriptionParams, options?: RequestOptions): Promise<ServiceProviderResponseList>;
  botsListByResourceGroup(params: ResourceGroupParams, options?: RequestOptions): Promise<BotResponseList>;
  botsDelete(params: BotResourceParams, options?: RequestOptions): Promise<void>;
  botsGet(params: BotResourceParams, options?: RequestOptions): Promise<Bot>;
  botsUpdate(params: BotBodyParams, options?: RequestOptions): Promise<Bot>;
  botsCreate(params: BotBodyParams, options?: RequestOptions): Promise<Bot>;
  botConnectionDelete(params: ConnectionParams, options?: RequestOptions): Promise<void>;
  botConnectionGet(params: ConnectionParams, options?: RequestOptions): Promise<ConnectionSetting>;
  botConnectionUpdate(params: ConnectionBodyParams, options?: RequestOptions): Promise<ConnectionSetting>;
  botConnectionCreate(params: ConnectionBodyParams, options?: RequestOptions): Promise<ConnectionSetting>;
  botConnectionListWithSecrets(params: ConnectionParams, options?: RequestOptions): Promise<ConnectionSetting>;
  channelsListByResourceGroup(params: BotResourceParams, options?: RequestOptions): Promise<BotChannelResponseList>;
  channelsDelete(params: ChannelParams, options?: RequestOptions): Promise<void>;
  channelsGet(params: ChannelParams, options?: RequestOptions): Promise<BotChannel>;
  channelsUpdate(params: ChannelBodyParams, options?: RequestOptions): Promise<BotChannel>;
  channelsCreate(params: ChannelBodyParams, options?: RequestOptions): Promise<BotChannel>;
  channelsListWithKeys(params: ChannelParams, options?: RequestOptions): Promise<BotChannel>;
  botConnectionListByBotService(params: BotResourceParams, options?: RequestOptions): Promise<ConnectionSettingResponseList>;
  enterpriseChannelsListByResourceGroup(params: ResourceGroupParams, options?: RequestOptions): Promise<EnterpriseChannelResponseList>;
  enterpriseChannelsDelete(params: BotResourceParams, options?: RequestOptions): Promise<void>;
  enterpriseChannelsGet(params: BotResourceParams, options?: RequestOptions): Promise<EnterpriseChannel>;
  enterpriseChannelsUpdate(params: EnterpriseChannelBodyParams, options?: RequestOptions): Promise<EnterpriseChannel>;
  enterpriseChannelsCreate(params: EnterpriseChannelBodyParams, options?: RequestOptions): Promise<EnterpriseChannel>;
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
const DEFAULT_API_VERSION = "2018-07-12";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DELAY_MS = 2_147_483_647;
const MAX_CLONE_DEPTH = 32;

/** Keys that would rewrite an object's prototype when copied. */
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Reports whether a signal has been aborted (never narrows the caller). */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Rejects CRLF and every other control character so a value can never inject
 * a header line or a NUL-terminated value.
 */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length === 0) {
    throw new Error("Invalid header value: empty");
  }
  return value;
}

/** True when a raw path contains a literal dot segment that URL parsing resolves away. */
export function hasDotSegment(path: string): boolean {
  return path.split(/[/\\]/).some((segment) => segment === "." || segment === "..");
}

/** Encodes one path parameter exactly once, rejecting control characters. */
function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid path parameter ${label}: control characters are not allowed`);
  }
  return encodeURIComponent(value);
}

/** Clamps a delay into the timer-safe range. */
function clampDelay(ms: number): number {
  if (!Number.isFinite(ms) || ms < 0) {
    return 0;
  }
  return Math.min(Math.floor(ms), MAX_DELAY_MS);
}

function abortError(signal: AbortSignal | undefined): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Sleeps for `ms`, rejecting immediately when the caller aborts. */
function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(abortError(signal));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parses `Retry-After` (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (value === null || value.trim().length === 0) {
    return null;
  }
  const trimmed = value.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return clampDelay(seconds * 1000);
  }
  const date = Date.parse(trimmed);
  if (!Number.isNaN(date)) {
    return clampDelay(Math.max(date - now, 0));
  }
  return null;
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

/** Clones JSON-ish data, dropping `__proto__`/`constructor`/`prototype` keys. */
function safeClone(value: unknown, depth = 0): unknown {
  if (depth > MAX_CLONE_DEPTH || value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => safeClone(entry, depth + 1));
  }
  if (value instanceof Date) {
    return new Date(value.getTime());
  }
  const source = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    copy[key] = safeClone(source[key], depth + 1);
  }
  return copy;
}

/** Serializes a request body without ever copying a polluting prototype key. */
export function serializeBody(body: unknown): string {
  return JSON.stringify(safeClone(body));
}

/** Removes bearer tokens from anything that may be surfaced to a caller. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let output = text.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      output = output.split(secret).join("[redacted]");
    }
  }
  return output;
}

/** Runtime shape every operation receives. */
interface CallParams {
  apiVersion?: string;
  body?: unknown;
}

/** `EnterpriseChannels_CheckNameAvailability` -> `enterpriseChannelsCheckNameAvailability`. */
function methodName(operationId: string): string {
  const [head, ...rest] = operationId.split("_");
  const first = (head ?? "").charAt(0).toLowerCase() + (head ?? "").slice(1);
  return rest.reduce((name, part) => name + part.charAt(0).toUpperCase() + part.slice(1), first);
}

/** Substitutes `{name}` placeholders with single-encoded path parameters. */
function fillPath(template: string, params: CallParams): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    return encodeSegment(typeof value === "string" ? value : "", key);
  });
}

/**
 * Typed client for the Azure Bot Service Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const bots = await client.botsListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = clampDelay(options.timeoutMs ?? 15_000);
    this.maxRetries = Math.max(0, Math.floor(options.maxRetries ?? 2));
    this.baseDelayMs = clampDelay(options.baseDelayMs ?? 50);
    this.maxDelayMs = clampDelay(options.maxDelayMs ?? 2_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, unknown>;
    for (const [method, template, operationId] of ENDPOINTS) {
      self[methodName(operationId)] = async (params: CallParams = {}, options: RequestOptions = {}) =>
        this.request(
          method,
          fillPath(template, params),
          { "api-version": params.apiVersion ?? this.apiVersion },
          params.body,
          options
        );
    }
  }

  /**
   * Builds a same-origin URL for a known endpoint path.
   *
   * Rejects unsupported protocols, credentialed base URLs, literal dot
   * segments, and any resolution that would leave the configured origin, so
   * caller-controlled input can never redirect a request elsewhere (SSRF).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials are not allowed in the base URL");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (hasDotSegment(relative)) {
      throw new Error("Path traversal is not allowed in request paths");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials are not allowed in request URLs");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const callerSignal = options.signal;
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = serializeBody(body);
    }
    if (isAborted(callerSignal)) {
      throw abortError(callerSignal);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort(callerSignal?.reason);
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), callerSignal);
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, [this.accessToken]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw abortError(callerSignal);
        }
        if (attempt >= this.maxRetries) {
          if (error instanceof Error) {
            const safe = new Error(redactSecrets(error.message, [this.accessToken]));
            safe.name = error.name;
            throw safe;
          }
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1), callerSignal);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"), Date.now());
    if (retryAfter !== null && retryAfter > 0) {
      return Math.min(retryAfter, this.maxDelayMs);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), this.maxDelayMs);
  }
}

/** The generated operation methods are typed through this declaration merge. */
export interface OrchidClient extends BotApi {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
