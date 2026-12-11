/**
 * Zero-dependency TypeScript SDK for the smart-me REST API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is declared once in the compact {@link ROUTES} table and
 * exposed both as a typed method and through {@link SDK_ENDPOINTS}.
 */
import type {
  AccessTokenToPut,
  ActionInformation,
  ActionToPost,
  AdditionalDeviceInformation,
  CustomDeviceToPost,
  Device,
  DeviceInPast,
  DeviceToPost,
  FolderData,
  FolderMenuConfiguration,
  FolderMenuItem,
  FolderSettings,
  MBusData,
  MeterEnergyType,
  MeterFolderInformation,
  MeterFolderInformationToPost,
  MeterSubType,
  PicoChargingData,
  PicoChargingHistoryData,
  PicoLoadmanagementGroupDto,
  PicoSettingsDto,
  PlainObject,
  RegisterRealtimeApiData,
  SmartMeDeviceConfigurationContainer,
  SubUserData,
  User,
  VMeterToActivate,
  VMeterToDeactivate,
  ValuesData,
  VirtualTariffConsumptionData,
  VirtualTariffsOfFolder,
} from "./types";
import {
  assertSafePath,
  encodePathValue,
  normalizeBaseUrl,
  redactSecrets,
  redactText,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  serializeBody,
  toQueryEntries,
} from "./security";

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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional basic-auth username. */
  username?: string;
  /** Optional basic-auth password. */
  password?: string;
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

/** Per-request descriptor used by the generic {@link OrchidClient.request} helper. */
export interface RequestParams {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/** Parameters for `GET /api/Devices/{id}` and its siblings. */
export interface IdParams {
  id: string;
}

/** Parameters for `PUT /api/Devices/{id}`. */
export interface DeviceSwitchParams {
  id: string;
  switchState: boolean;
  switchNumber?: number;
}

/** Parameters for `GET /api/MeterValues/{id}`. */
export interface MeterValuesParams {
  id: string;
  date: string;
}

/** Parameters for `GET /api/ValuesInPastMultiple/{id}`. */
export interface ValuesInPastMultipleParams {
  id: string;
  startDate: string;
  endDate: string;
  interval: number;
}

/** Parameters for `GET /api/DevicesByEnergy`. */
export interface DevicesByEnergyParams {
  meterEnergyType: MeterEnergyType;
}

/** Parameters for `GET /api/DevicesBySubType`. */
export interface DevicesBySubTypeParams {
  meterSubType: MeterSubType;
}

/** Parameters for `GET /api/FolderMenu`. */
export interface FolderMenuParams {
  filter?: string;
}

/** Parameters for `GET /api/DeviceBySerial`. */
export interface DeviceBySerialParams {
  serial: number;
}

/** Parameters for `GET /api/VirtualMeterCalculateFormula`. */
export interface FormulaParams {
  formula: string;
}

/** Parameters for `GET /api/VirtualTariffConsumption`. */
export interface VirtualTariffConsumptionParams {
  folderId: string;
  startDate: string;
  endDate: string;
}

/** Parameters for `POST /api/folder/assign`. */
export interface FolderAssignParams {
  source: string;
  target: string;
}

/** Parameters for `DELETE /api/folder/user/assign`. */
export interface UserToFolderDeleteParams {
  source: string;
  target: string;
}

/** Parameters for `POST /api/folder/user/assign`. */
export interface UserToFolderPostParams {
  source: string;
  target: string;
  oldFolder: string;
}

/** Parameters for `GET /api/oauth/authorize`. */
export interface OAuthAuthorizeParams {
  client_id: string;
  redirect_uri: string;
  state: string;
  scope?: string;
  client_secret?: string;
}

/** Parameters for `POST /api/pico/loadmanagementgroup/current/{serial}`. */
export interface PicoDynamicCurrentParams {
  serial: number;
  current: number;
}

/**
 * Error thrown for non-2xx responses or malformed payloads.
 *
 * Both the message and the response body are redacted before they are stored,
 * so a credential echoed by an upstream API can never leak through an error.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactText(message).slice(0, 512));
    this.name = "ApiError";
    this.status = status;
    this.body = redactSecrets(body);
  }
}

/**
 * Compact route table: `[method name, HTTP verb, path template, flags]`.
 * Flags: `1` = JSON body argument, `2` = parameter object without a path parameter.
 */
const ROUTES = [
  ["accessTokenPut", "PUT", "/api/AccessToken", 1],
  ["accountLogin", "GET", "/api/Account/login", 0],
  ["accountLoginPost", "POST", "/api/Account/login", 0],
  ["actionsPost", "POST", "/api/Actions", 1],
  ["actionsGet", "GET", "/api/Actions/{id}", 0],
  ["additionalDeviceInformationGet", "GET", "/api/AdditionalDeviceInformation/{id}", 0],
  ["customDeviceGet", "GET", "/api/CustomDevice", 0],
  ["customDevicePost", "POST", "/api/CustomDevice", 1],
  ["customDeviceGetById", "GET", "/api/CustomDevice/{id}", 0],
  ["deviceBySerial", "GET", "/api/DeviceBySerial", 2],
  ["devicesGet", "GET", "/api/Devices", 0],
  ["devicesPost", "POST", "/api/Devices", 1],
  ["devicesGetById", "GET", "/api/Devices/{id}", 0],
  ["devicesPut", "PUT", "/api/Devices/{id}", 0],
  ["devicesByEnergy", "GET", "/api/DevicesByEnergy", 2],
  ["devicesBySubType", "GET", "/api/DevicesBySubType", 2],
  ["fastSendDeviceValuesGet", "GET", "/api/FastSendDeviceValues/{id}", 0],
  ["folderGet", "GET", "/api/Folder/{id}", 0],
  ["folderMenuGet", "GET", "/api/FolderMenu", 2],
  ["folderMenuPost", "POST", "/api/FolderMenu", 1],
  ["healthGet", "GET", "/api/Health", 0],
  ["mbusPost", "POST", "/api/MBus", 1],
  ["meterFolderInformationPost", "POST", "/api/MeterFolderInformation", 1],
  ["meterFolderInformationGet", "GET", "/api/MeterFolderInformation/{id}", 0],
  ["meterValuesGet", "GET", "/api/MeterValues/{id}", 0],
  ["registerForRealtimeApiGet", "GET", "/api/RegisterForRealtimeApi", 0],
  ["registerForRealtimeApiPost", "POST", "/api/RegisterForRealtimeApi", 1],
  ["registerForRealtimeApiDelete", "DELETE", "/api/RegisterForRealtimeApi/{id}", 0],
  ["smartMeDeviceConfigurationPost", "POST", "/api/SmartMeDeviceConfiguration", 1],
  ["smartMeDeviceConfigurationGet", "GET", "/api/SmartMeDeviceConfiguration/{id}", 0],
  ["subUserPost", "POST", "/api/SubUser", 1],
  ["subUserDelete", "DELETE", "/api/SubUser/{id}", 0],
  ["subUserGet", "GET", "/api/SubUser/{id}", 0],
  ["userDelete", "DELETE", "/api/User", 0],
  ["userGet", "GET", "/api/User", 0],
  ["valuesGet", "GET", "/api/Values/{id}", 0],
  ["valuesInPastGet", "GET", "/api/ValuesInPast/{id}", 0],
  ["valuesInPastMultipleGet", "GET", "/api/ValuesInPastMultiple/{id}", 0],
  ["virtualBillingMeterActiveGet", "GET", "/api/VirtualBillingMeterActive", 0],
  ["virtualBillingMeterActivePost", "POST", "/api/VirtualBillingMeterActive", 1],
  ["virtualBillingMeterDeactivatePost", "POST", "/api/VirtualBillingMeterDeactivate", 1],
  ["virtualBillingMetersGet", "GET", "/api/VirtualBillingMeters", 0],
  ["virtualMeterCalculateFormulaGet", "GET", "/api/VirtualMeterCalculateFormula", 2],
  ["virtualTariffGet", "GET", "/api/VirtualTariff", 0],
  ["virtualTariffGetById", "GET", "/api/VirtualTariff/{id}", 0],
  ["virtualTariffConsumptionGet", "GET", "/api/VirtualTariffConsumption", 2],
  ["virtualTariffsForPropertyGet", "GET", "/api/VirtualTariffsForProperty/{id}", 0],
  ["virtualTariffsStatusForPropertyGet", "GET", "/api/VirtualTariffsStatusForProperty/{id}", 0],
  ["folderAssignPost", "POST", "/api/folder/assign", 2],
  ["folderSettingsDelete", "DELETE", "/api/folder/settings/{id}", 0],
  ["folderSettingsGet", "GET", "/api/folder/settings/{id}", 0],
  ["folderSettingsPost", "POST", "/api/folder/settings/{id}", 1],
  ["userToFolderAssignDelete", "DELETE", "/api/folder/user/assign", 2],
  ["userToFolderAssignPost", "POST", "/api/folder/user/assign", 2],
  ["oauthAuthorize", "GET", "/api/oauth/authorize", 2],
  ["oauthAuthorizePost", "POST", "/api/oauth/authorize", 2],
  ["picoGet", "GET", "/api/pico", 0],
  ["picoChargingGet", "GET", "/api/pico/charging/{id}", 0],
  ["picoChargingHistoryGet", "GET", "/api/pico/history/{id}", 0],
  ["picoLoadmanagementGroupList", "GET", "/api/pico/loadmanagementgroup", 0],
  ["picoLoadmanagementSetDynamicCurrent", "POST", "/api/pico/loadmanagementgroup/current/{serial}", 0],
  ["picoLoadmanagementGroupGet", "GET", "/api/pico/loadmanagementgroup/{id}", 0],
  ["picoSettingsGet", "GET", "/api/pico/settings/{id}", 0],
  ["picoEnableFixCableLockPost", "POST", "/api/pico/tryenablecablelock/{id}", 0],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([name, method, path]) => ({
  method,
  path,
  operationId: name,
}));

/** Typed surface of the SDK, one method per OpenAPI operation. */
interface ApiMethods {
  accessTokenPut(body: AccessTokenToPut, options?: RequestOptions): Promise<string>;
  accountLogin(options?: RequestOptions): Promise<PlainObject>;
  accountLoginPost(options?: RequestOptions): Promise<PlainObject>;
  actionsPost(body: ActionToPost, options?: RequestOptions): Promise<void>;
  actionsGet(params: IdParams, options?: RequestOptions): Promise<ActionInformation[]>;
  additionalDeviceInformationGet(
    params: IdParams,
    options?: RequestOptions
  ): Promise<AdditionalDeviceInformation>;
  customDeviceGet(options?: RequestOptions): Promise<CustomDeviceToPost[]>;
  customDevicePost(body: CustomDeviceToPost, options?: RequestOptions): Promise<CustomDeviceToPost>;
  customDeviceGetById(params: IdParams, options?: RequestOptions): Promise<CustomDeviceToPost>;
  deviceBySerial(params: DeviceBySerialParams, options?: RequestOptions): Promise<Device>;
  devicesGet(options?: RequestOptions): Promise<Device[]>;
  devicesPost(body: DeviceToPost, options?: RequestOptions): Promise<DeviceToPost>;
  devicesGetById(params: IdParams, options?: RequestOptions): Promise<Device>;
  devicesPut(params: DeviceSwitchParams, options?: RequestOptions): Promise<PlainObject>;
  devicesByEnergy(params: DevicesByEnergyParams, options?: RequestOptions): Promise<Device[]>;
  devicesBySubType(params: DevicesBySubTypeParams, options?: RequestOptions): Promise<Device[]>;
  fastSendDeviceValuesGet(params: IdParams, options?: RequestOptions): Promise<void>;
  folderGet(params: IdParams, options?: RequestOptions): Promise<FolderData>;
  folderMenuGet(params?: FolderMenuParams, options?: RequestOptions): Promise<FolderMenuConfiguration>;
  folderMenuPost(body: FolderMenuConfiguration, options?: RequestOptions): Promise<void>;
  healthGet(options?: RequestOptions): Promise<PlainObject>;
  mbusPost(body: MBusData, options?: RequestOptions): Promise<PlainObject>;
  meterFolderInformationPost(
    body: MeterFolderInformationToPost,
    options?: RequestOptions
  ): Promise<void>;
  meterFolderInformationGet(
    params: IdParams,
    options?: RequestOptions
  ): Promise<MeterFolderInformation>;
  meterValuesGet(params: MeterValuesParams, options?: RequestOptions): Promise<DeviceInPast>;
  registerForRealtimeApiGet(options?: RequestOptions): Promise<RegisterRealtimeApiData[]>;
  registerForRealtimeApiPost(
    body: RegisterRealtimeApiData,
    options?: RequestOptions
  ): Promise<void>;
  registerForRealtimeApiDelete(params: IdParams, options?: RequestOptions): Promise<void>;
  smartMeDeviceConfigurationPost(
    body: SmartMeDeviceConfigurationContainer,
    options?: RequestOptions
  ): Promise<void>;
  smartMeDeviceConfigurationGet(
    params: IdParams,
    options?: RequestOptions
  ): Promise<SmartMeDeviceConfigurationContainer>;
  subUserPost(body: SubUserData, options?: RequestOptions): Promise<void>;
  subUserDelete(params: IdParams, options?: RequestOptions): Promise<void>;
  subUserGet(params: IdParams, options?: RequestOptions): Promise<SubUserData>;
  userDelete(options?: RequestOptions): Promise<PlainObject>;
  userGet(options?: RequestOptions): Promise<User>;
  valuesGet(params: IdParams, options?: RequestOptions): Promise<ValuesData>;
  valuesInPastGet(params: MeterValuesParams, options?: RequestOptions): Promise<ValuesData>;
  valuesInPastMultipleGet(
    params: ValuesInPastMultipleParams,
    options?: RequestOptions
  ): Promise<ValuesData[]>;
  virtualBillingMeterActiveGet(options?: RequestOptions): Promise<Device[]>;
  virtualBillingMeterActivePost(
    body: VMeterToActivate,
    options?: RequestOptions
  ): Promise<Device>;
  virtualBillingMeterDeactivatePost(
    body: VMeterToDeactivate,
    options?: RequestOptions
  ): Promise<PlainObject>;
  virtualBillingMetersGet(options?: RequestOptions): Promise<Device[]>;
  virtualMeterCalculateFormulaGet(
    params: FormulaParams,
    options?: RequestOptions
  ): Promise<Device>;
  virtualTariffGet(options?: RequestOptions): Promise<VirtualTariffsOfFolder[]>;
  virtualTariffGetById(
    params: IdParams,
    options?: RequestOptions
  ): Promise<VirtualTariffsOfFolder>;
  virtualTariffConsumptionGet(
    params: VirtualTariffConsumptionParams,
    options?: RequestOptions
  ): Promise<VirtualTariffConsumptionData[]>;
  virtualTariffsForPropertyGet(
    params: IdParams,
    options?: RequestOptions
  ): Promise<VirtualTariffsOfFolder[]>;
  virtualTariffsStatusForPropertyGet(params: IdParams, options?: RequestOptions): Promise<string>;
  folderAssignPost(params: FolderAssignParams, options?: RequestOptions): Promise<void>;
  folderSettingsDelete(params: IdParams, options?: RequestOptions): Promise<void>;
  folderSettingsGet(params: IdParams, options?: RequestOptions): Promise<FolderSettings>;
  folderSettingsPost(
    params: IdParams,
    body: FolderSettings,
    options?: RequestOptions
  ): Promise<FolderMenuItem>;
  userToFolderAssignDelete(
    params: UserToFolderDeleteParams,
    options?: RequestOptions
  ): Promise<void>;
  userToFolderAssignPost(params: UserToFolderPostParams, options?: RequestOptions): Promise<void>;
  oauthAuthorize(params: OAuthAuthorizeParams, options?: RequestOptions): Promise<PlainObject>;
  oauthAuthorizePost(
    params: OAuthAuthorizeParams,
    options?: RequestOptions
  ): Promise<PlainObject>;
  picoGet(options?: RequestOptions): Promise<Device[]>;
  picoChargingGet(params: IdParams, options?: RequestOptions): Promise<PicoChargingData>;
  picoChargingHistoryGet(
    params: IdParams,
    options?: RequestOptions
  ): Promise<PicoChargingHistoryData[]>;
  picoLoadmanagementGroupList(
    options?: RequestOptions
  ): Promise<PicoLoadmanagementGroupDto[]>;
  picoLoadmanagementSetDynamicCurrent(
    params: PicoDynamicCurrentParams,
    options?: RequestOptions
  ): Promise<PlainObject>;
  picoLoadmanagementGroupGet(
    params: IdParams,
    options?: RequestOptions
  ): Promise<PicoLoadmanagementGroupDto>;
  picoSettingsGet(params: IdParams, options?: RequestOptions): Promise<PicoSettingsDto>;
  picoEnableFixCableLockPost(params: IdParams, options?: RequestOptions): Promise<PlainObject>;
}

const DEFAULT_BASE_URL = "https://smart-me.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_ACCEPT = "application/json";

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

function encodeBasicAuth(username: string, password: string): string {
  const raw = `${username}:${password}`;
  if (typeof btoa === "function") {
    return `Basic ${btoa(raw)}`;
  }
  return `Basic ${Buffer.from(raw, "utf8").toString("base64")}`;
}

function fillPath(template: string, values: Record<string, string | number> | undefined): string {
  assertSafePath(template);
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathValue(name, value);
  });
}

/** Runtime core shared by every generated operation method. */
class OrchidClientBase {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The resolved origin must equal the configured origin, so a hostile path or
   * query value can never redirect the request to another host (SSRF).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.username = "";
    url.password = "";
    for (const [key, value] of toQueryEntries(query)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Execute an arbitrary operation from {@link SDK_ENDPOINTS}. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const path = fillPath(pathTemplate, params.pathParams);
    const url = this.buildUrl(path, params.query);

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", JSON_ACCEPT);
    if (this.username !== undefined && this.password !== undefined) {
      const auth = encodeBasicAuth(this.username, this.password);
      headers.set("Authorization", sanitizeHeaderValue(auth));
    }

    let payload: string | undefined;
    if (params.body !== undefined) {
      payload = serializeBody(params.body);
      headers.set("Content-Type", "application/json");
    }
    const encodedUrl = url.toString();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const options = params.options ?? {};
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(encodedUrl, init);
        const parsed = parseBody(await response.text(), response.ok);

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

    throw new Error(`Request failed: ${method} ${redactText(path)}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Public instance surface: the runtime core plus every generated operation. */
export interface OrchidClient extends OrchidClientBase, ApiMethods {}

type OperationMethod = (this: OrchidClientBase, ...args: unknown[]) => Promise<unknown>;

const operations: Record<string, OperationMethod> = {};

for (const [name, method, path, flags] of ROUTES) {
  const pathKeys = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  const takesParams = pathKeys.length > 0 || (flags & 2) !== 0;
  const takesBody = (flags & 1) !== 0;
  const paramsIndex = takesParams ? 1 : 0;
  const bodyIndex = takesBody ? 1 : 0;
  operations[name] = function (this: OrchidClientBase, ...args: unknown[]): Promise<unknown> {
    const source = takesParams ? (args[0] as Record<string, QueryValue> | undefined) : undefined;
    const pathParams: Record<string, string | number> = {};
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(source ?? {})) {
      if (pathKeys.includes(key)) {
        pathParams[key] = value as string | number;
      } else {
        query[key] = value;
      }
    }
    return this.request(method, path, {
      pathParams,
      query,
      body: takesBody ? args[paramsIndex] : undefined,
      options: args[paramsIndex + bodyIndex] as RequestOptions | undefined,
    });
  };
}

Object.assign(OrchidClientBase.prototype, operations);

/** Constructor type of the SDK client. */
export interface OrchidClientConstructor {
  new (options?: ClientOptions): OrchidClient;
}

/** Typed client for the smart-me REST API. */
export const OrchidClient: OrchidClientConstructor =
  OrchidClientBase as unknown as OrchidClientConstructor;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
