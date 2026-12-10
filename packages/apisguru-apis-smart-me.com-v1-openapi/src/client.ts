/**
 * Zero-dependency TypeScript SDK for the smart-me REST API
 * (`apisguru-apis-smart-me.com-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

export type {
  AccessTokenToPut,
  ActionInformation,
  ActionToPost,
  ActionToPostItem,
  AdditionalDeviceInformation,
  AutoExportSettings,
  CustomDeviceToPost,
  CustomDeviceValues,
  Device,
  DeviceInPast,
  DeviceToPost,
  FolderData,
  FolderMenuConfiguration,
  FolderMenuItem,
  FolderSettings,
  InputConfigurationContainer,
  InputInformation,
  MBusData,
  MeterEnergyType,
  MeterFolderInformation,
  MeterFolderInformationToPost,
  MeterSubType,
  OutputConfigurationContainer,
  OutputInformation,
  PicoChargingData,
  PicoChargingHistoryData,
  PicoLoadmanagementGroupDto,
  PicoSettingsDto,
  PlainObject,
  RegisterRealtimeApiData,
  SmartMeDeviceConfigurationContainer,
  SubUserData,
  SwitchConfigurationContainer,
  User,
  VMeterToActivate,
  VMeterToDeactivate,
  ValueData,
  ValuesData,
  VirtualTariff,
  VirtualTariffConsumptionData,
  VirtualTariffsOfFolder,
} from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PUT", path: "/api/AccessToken", operationId: "AccessToken_Put" },
  { method: "GET", path: "/api/Account/login", operationId: "Account_Login" },
  { method: "POST", path: "/api/Account/login", operationId: "POST_api_Account_login" },
  { method: "POST", path: "/api/Actions", operationId: "Actions_Post" },
  { method: "GET", path: "/api/Actions/{id}", operationId: "Actions_Get" },
  { method: "GET", path: "/api/AdditionalDeviceInformation/{id}", operationId: "AdditionalDeviceInformation_Get" },
  { method: "GET", path: "/api/CustomDevice", operationId: "CustomDevice_Get" },
  { method: "POST", path: "/api/CustomDevice", operationId: "CustomDevice_Post" },
  { method: "GET", path: "/api/CustomDevice/{id}", operationId: "GET_api_CustomDevice_id" },
  { method: "GET", path: "/api/DeviceBySerial", operationId: "DeviceBySerial_Get" },
  { method: "GET", path: "/api/Devices", operationId: "Devices_Get" },
  { method: "POST", path: "/api/Devices", operationId: "Devices_Post" },
  { method: "GET", path: "/api/Devices/{id}", operationId: "GET_api_Devices_id" },
  { method: "PUT", path: "/api/Devices/{id}", operationId: "Devices_Put" },
  { method: "GET", path: "/api/DevicesByEnergy", operationId: "DevicesByEnergy_Get" },
  { method: "GET", path: "/api/DevicesBySubType", operationId: "DevicesBySubType_Get" },
  { method: "GET", path: "/api/FastSendDeviceValues/{id}", operationId: "FastSendDeviceValues_Get" },
  { method: "GET", path: "/api/Folder/{id}", operationId: "Folder_Get" },
  { method: "GET", path: "/api/FolderMenu", operationId: "FolderMenu_Get" },
  { method: "POST", path: "/api/FolderMenu", operationId: "FolderMenu_Post" },
  { method: "GET", path: "/api/Health", operationId: "Health_Get" },
  { method: "POST", path: "/api/MBus", operationId: "MBus_Post" },
  { method: "POST", path: "/api/MeterFolderInformation", operationId: "MeterFolderInformation_Post" },
  { method: "GET", path: "/api/MeterFolderInformation/{id}", operationId: "MeterFolderInformation_Get" },
  { method: "GET", path: "/api/MeterValues/{id}", operationId: "MeterValues_Get" },
  { method: "GET", path: "/api/RegisterForRealtimeApi", operationId: "RegisterForRealtimeApi_Get" },
  { method: "POST", path: "/api/RegisterForRealtimeApi", operationId: "RegisterForRealtimeApi_Post" },
  { method: "DELETE", path: "/api/RegisterForRealtimeApi/{id}", operationId: "RegisterForRealtimeApi_Delete" },
  { method: "POST", path: "/api/SmartMeDeviceConfiguration", operationId: "SmartMeDeviceConfiguration_Post" },
  {
    method: "GET",
    path: "/api/SmartMeDeviceConfiguration/{id}",
    operationId: "SmartMeDeviceConfiguration_Get",
  },
  { method: "POST", path: "/api/SubUser", operationId: "SubUser_Post" },
  { method: "DELETE", path: "/api/SubUser/{id}", operationId: "SubUser_Delete" },
  { method: "GET", path: "/api/SubUser/{id}", operationId: "SubUser_Get" },
  { method: "DELETE", path: "/api/User", operationId: "User_Delete" },
  { method: "GET", path: "/api/User", operationId: "User_Get" },
  { method: "GET", path: "/api/Values/{id}", operationId: "Values_Get" },
  { method: "GET", path: "/api/ValuesInPast/{id}", operationId: "ValuesInPast_Get" },
  { method: "GET", path: "/api/ValuesInPastMultiple/{id}", operationId: "ValuesInPastMultiple_Get" },
  { method: "GET", path: "/api/VirtualBillingMeterActive", operationId: "VirtualBillingMeterActive_Get" },
  { method: "POST", path: "/api/VirtualBillingMeterActive", operationId: "VirtualBillingMeterActive_Post" },
  {
    method: "POST",
    path: "/api/VirtualBillingMeterDeactivate",
    operationId: "VirtualBillingMeterDeactivate_Post",
  },
  { method: "GET", path: "/api/VirtualBillingMeters", operationId: "VirtualBillingMeters_Get" },
  {
    method: "GET",
    path: "/api/VirtualMeterCalculateFormula",
    operationId: "VirtualMeterCalculateFormula_Get",
  },
  { method: "GET", path: "/api/VirtualTariff", operationId: "VirtualTariff_Get" },
  { method: "GET", path: "/api/VirtualTariff/{id}", operationId: "GET_api_VirtualTariff_id" },
  { method: "GET", path: "/api/VirtualTariffConsumption", operationId: "VirtualTariffConsumption_Get" },
  {
    method: "GET",
    path: "/api/VirtualTariffsForProperty/{id}",
    operationId: "VirtualTariffsForProperty_Get",
  },
  {
    method: "GET",
    path: "/api/VirtualTariffsStatusForProperty/{id}",
    operationId: "VirtualTariffsStatusForProperty_Get",
  },
  { method: "POST", path: "/api/folder/assign", operationId: "FolderAssign_Post" },
  { method: "DELETE", path: "/api/folder/settings/{id}", operationId: "FolderSettings_Delete" },
  { method: "GET", path: "/api/folder/settings/{id}", operationId: "FolderSettings_Get" },
  { method: "POST", path: "/api/folder/settings/{id}", operationId: "FolderSettings_Post" },
  { method: "DELETE", path: "/api/folder/user/assign", operationId: "UserToFolderAssign_Delete" },
  { method: "POST", path: "/api/folder/user/assign", operationId: "UserToFolderAssign_Post" },
  { method: "GET", path: "/api/oauth/authorize", operationId: "OAuth_Authorize" },
  { method: "POST", path: "/api/oauth/authorize", operationId: "POST_api_oauth_authorize" },
  { method: "GET", path: "/api/pico", operationId: "Pico_Get" },
  { method: "GET", path: "/api/pico/charging/{id}", operationId: "PicoCharging_Get" },
  { method: "GET", path: "/api/pico/history/{id}", operationId: "PicoChargingHistory_Get" },
  { method: "GET", path: "/api/pico/loadmanagementgroup", operationId: "GET_api_pico_loadmanagementgroup" },
  {
    method: "POST",
    path: "/api/pico/loadmanagementgroup/current/{serial}",
    operationId: "PicoLoadmanagementSetDynamicCurrent_Post",
  },
  {
    method: "GET",
    path: "/api/pico/loadmanagementgroup/{id}",
    operationId: "PicoLoadmanagementGroup_Get",
  },
  { method: "GET", path: "/api/pico/settings/{id}", operationId: "PicoSettings_Get" },
  { method: "POST", path: "/api/pico/tryenablecablelock/{id}", operationId: "PicoEnableFixCableLock_Post" },
];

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

const DEFAULT_BASE_URL = "https://smart-me.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_ACCEPT = "application/json";

function sanitizeHeaderValue(value: string): string {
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
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the smart-me REST API.
 *
 * @example
 * const client = new OrchidClient({ username: "user", password: "secret" });
 * const devices = await client.devicesGet();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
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
    const origin = new URL(base).origin;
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

  /** Execute an arbitrary operation from {@link SDK_ENDPOINTS}. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const path = fillPath(pathTemplate, params.pathParams);
    const url = this.buildUrl(path, params.query);

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", JSON_ACCEPT);
    if (this.username !== undefined && this.password !== undefined) {
      headers.set("Authorization", encodeBasicAuth(this.username, this.password));
    }

    let payload: string | undefined;
    if (params.body !== undefined) {
      payload = JSON.stringify(params.body);
      headers.set("Content-Type", "application/json");
    }

    let lastError: unknown = null;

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

  /** `PUT /api/AccessToken` — creates an access token to write on a card (e.g. NFC). */
  accessTokenPut(body: AccessTokenToPut, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("PUT", "/api/AccessToken", { body, options });
  }

  /** `GET /api/Account/login` */
  accountLogin(options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("GET", "/api/Account/login", { options });
  }

  /** `POST /api/Account/login` */
  accountLoginPost(options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("POST", "/api/Account/login", { options });
  }

  /** `POST /api/Actions` — set an action for the specified device. */
  actionsPost(body: ActionToPost, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/Actions", { body, options });
  }

  /** `GET /api/Actions/{id}` — all available actions of a device. */
  actionsGet(params: IdParams, options: RequestOptions = {}): Promise<ActionInformation[]> {
    return this.request<ActionInformation[]>("GET", "/api/Actions/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/AdditionalDeviceInformation/{id}` */
  additionalDeviceInformationGet(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<AdditionalDeviceInformation> {
    return this.request<AdditionalDeviceInformation>("GET", "/api/AdditionalDeviceInformation/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/CustomDevice` */
  customDeviceGet(options: RequestOptions = {}): Promise<CustomDeviceToPost[]> {
    return this.request<CustomDeviceToPost[]>("GET", "/api/CustomDevice", { options });
  }

  /** `POST /api/CustomDevice` */
  customDevicePost(body: CustomDeviceToPost, options: RequestOptions = {}): Promise<CustomDeviceToPost> {
    return this.request<CustomDeviceToPost>("POST", "/api/CustomDevice", { body, options });
  }

  /** `GET /api/CustomDevice/{id}` */
  customDeviceGetById(params: IdParams, options: RequestOptions = {}): Promise<CustomDeviceToPost> {
    return this.request<CustomDeviceToPost>("GET", "/api/CustomDevice/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/DeviceBySerial` */
  deviceBySerial(params: DeviceBySerialParams, options: RequestOptions = {}): Promise<Device> {
    return this.request<Device>("GET", "/api/DeviceBySerial", {
      query: { serial: params.serial },
      options,
    });
  }

  /** `GET /api/Devices` */
  devicesGet(options: RequestOptions = {}): Promise<Device[]> {
    return this.request<Device[]>("GET", "/api/Devices", { options });
  }

  /** `POST /api/Devices` */
  devicesPost(body: DeviceToPost, options: RequestOptions = {}): Promise<DeviceToPost> {
    return this.request<DeviceToPost>("POST", "/api/Devices", { body, options });
  }

  /** `GET /api/Devices/{id}` */
  devicesGetById(params: IdParams, options: RequestOptions = {}): Promise<Device> {
    return this.request<Device>("GET", "/api/Devices/{id}", { pathParams: { id: params.id }, options });
  }

  /** `PUT /api/Devices/{id}` — updates the on/off switch on a device. */
  devicesPut(params: DeviceSwitchParams, options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("PUT", "/api/Devices/{id}", {
      pathParams: { id: params.id },
      query: { switchState: params.switchState, switchNumber: params.switchNumber },
      options,
    });
  }

  /** `GET /api/DevicesByEnergy` */
  devicesByEnergy(params: DevicesByEnergyParams, options: RequestOptions = {}): Promise<Device[]> {
    return this.request<Device[]>("GET", "/api/DevicesByEnergy", {
      query: { meterEnergyType: params.meterEnergyType },
      options,
    });
  }

  /** `GET /api/DevicesBySubType` */
  devicesBySubType(params: DevicesBySubTypeParams, options: RequestOptions = {}): Promise<Device[]> {
    return this.request<Device[]>("GET", "/api/DevicesBySubType", {
      query: { meterSubType: params.meterSubType },
      options,
    });
  }

  /** `GET /api/FastSendDeviceValues/{id}` */
  fastSendDeviceValuesGet(params: IdParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("GET", "/api/FastSendDeviceValues/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/Folder/{id}` */
  folderGet(params: IdParams, options: RequestOptions = {}): Promise<FolderData> {
    return this.request<FolderData>("GET", "/api/Folder/{id}", { pathParams: { id: params.id }, options });
  }

  /** `GET /api/FolderMenu` */
  folderMenuGet(params: FolderMenuParams = {}, options: RequestOptions = {}): Promise<FolderMenuConfiguration> {
    return this.request<FolderMenuConfiguration>("GET", "/api/FolderMenu", {
      query: { filter: params.filter },
      options,
    });
  }

  /** `POST /api/FolderMenu` */
  folderMenuPost(body: FolderMenuConfiguration, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/FolderMenu", { body, options });
  }

  /** `GET /api/Health` */
  healthGet(options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("GET", "/api/Health", { options });
  }

  /** `POST /api/MBus` */
  mbusPost(body: MBusData, options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("POST", "/api/MBus", { body, options });
  }

  /** `POST /api/MeterFolderInformation` */
  meterFolderInformationPost(body: MeterFolderInformationToPost, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/MeterFolderInformation", { body, options });
  }

  /** `GET /api/MeterFolderInformation/{id}` */
  meterFolderInformationGet(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<MeterFolderInformation> {
    return this.request<MeterFolderInformation>("GET", "/api/MeterFolderInformation/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/MeterValues/{id}` */
  meterValuesGet(params: MeterValuesParams, options: RequestOptions = {}): Promise<DeviceInPast> {
    return this.request<DeviceInPast>("GET", "/api/MeterValues/{id}", {
      pathParams: { id: params.id },
      query: { date: params.date },
      options,
    });
  }

  /** `GET /api/RegisterForRealtimeApi` */
  registerForRealtimeApiGet(options: RequestOptions = {}): Promise<RegisterRealtimeApiData[]> {
    return this.request<RegisterRealtimeApiData[]>("GET", "/api/RegisterForRealtimeApi", { options });
  }

  /** `POST /api/RegisterForRealtimeApi` */
  registerForRealtimeApiPost(body: RegisterRealtimeApiData, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/RegisterForRealtimeApi", { body, options });
  }

  /** `DELETE /api/RegisterForRealtimeApi/{id}` */
  registerForRealtimeApiDelete(params: IdParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/RegisterForRealtimeApi/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `POST /api/SmartMeDeviceConfiguration` */
  smartMeDeviceConfigurationPost(
    body: SmartMeDeviceConfigurationContainer,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", "/api/SmartMeDeviceConfiguration", { body, options });
  }

  /** `GET /api/SmartMeDeviceConfiguration/{id}` */
  smartMeDeviceConfigurationGet(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<SmartMeDeviceConfigurationContainer> {
    return this.request<SmartMeDeviceConfigurationContainer>("GET", "/api/SmartMeDeviceConfiguration/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `POST /api/SubUser` */
  subUserPost(body: SubUserData, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/SubUser", { body, options });
  }

  /** `DELETE /api/SubUser/{id}` */
  subUserDelete(params: IdParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/SubUser/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/SubUser/{id}` */
  subUserGet(params: IdParams, options: RequestOptions = {}): Promise<SubUserData> {
    return this.request<SubUserData>("GET", "/api/SubUser/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `DELETE /api/User` */
  userDelete(options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("DELETE", "/api/User", { options });
  }

  /** `GET /api/User` */
  userGet(options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/api/User", { options });
  }

  /** `GET /api/Values/{id}` */
  valuesGet(params: IdParams, options: RequestOptions = {}): Promise<ValuesData> {
    return this.request<ValuesData>("GET", "/api/Values/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/ValuesInPast/{id}` */
  valuesInPastGet(params: MeterValuesParams, options: RequestOptions = {}): Promise<ValuesData> {
    return this.request<ValuesData>("GET", "/api/ValuesInPast/{id}", {
      pathParams: { id: params.id },
      query: { date: params.date },
      options,
    });
  }

  /** `GET /api/ValuesInPastMultiple/{id}` */
  valuesInPastMultipleGet(
    params: ValuesInPastMultipleParams,
    options: RequestOptions = {}
  ): Promise<ValuesData[]> {
    return this.request<ValuesData[]>("GET", "/api/ValuesInPastMultiple/{id}", {
      pathParams: { id: params.id },
      query: { startDate: params.startDate, endDate: params.endDate, interval: params.interval },
      options,
    });
  }

  /** `GET /api/VirtualBillingMeterActive` */
  virtualBillingMeterActiveGet(options: RequestOptions = {}): Promise<Device[]> {
    return this.request<Device[]>("GET", "/api/VirtualBillingMeterActive", { options });
  }

  /** `POST /api/VirtualBillingMeterActive` */
  virtualBillingMeterActivePost(body: VMeterToActivate, options: RequestOptions = {}): Promise<Device> {
    return this.request<Device>("POST", "/api/VirtualBillingMeterActive", { body, options });
  }

  /** `POST /api/VirtualBillingMeterDeactivate` */
  virtualBillingMeterDeactivatePost(
    body: VMeterToDeactivate,
    options: RequestOptions = {}
  ): Promise<PlainObject> {
    return this.request<PlainObject>("POST", "/api/VirtualBillingMeterDeactivate", { body, options });
  }

  /** `GET /api/VirtualBillingMeters` */
  virtualBillingMetersGet(options: RequestOptions = {}): Promise<Device[]> {
    return this.request<Device[]>("GET", "/api/VirtualBillingMeters", { options });
  }

  /** `GET /api/VirtualMeterCalculateFormula` */
  virtualMeterCalculateFormulaGet(params: FormulaParams, options: RequestOptions = {}): Promise<Device> {
    return this.request<Device>("GET", "/api/VirtualMeterCalculateFormula", {
      query: { formula: params.formula },
      options,
    });
  }

  /** `GET /api/VirtualTariff` */
  virtualTariffGet(options: RequestOptions = {}): Promise<VirtualTariffsOfFolder[]> {
    return this.request<VirtualTariffsOfFolder[]>("GET", "/api/VirtualTariff", { options });
  }

  /** `GET /api/VirtualTariff/{id}` */
  virtualTariffGetById(params: IdParams, options: RequestOptions = {}): Promise<VirtualTariffsOfFolder> {
    return this.request<VirtualTariffsOfFolder>("GET", "/api/VirtualTariff/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/VirtualTariffConsumption` */
  virtualTariffConsumptionGet(
    params: VirtualTariffConsumptionParams,
    options: RequestOptions = {}
  ): Promise<VirtualTariffConsumptionData[]> {
    return this.request<VirtualTariffConsumptionData[]>("GET", "/api/VirtualTariffConsumption", {
      query: { folderId: params.folderId, startDate: params.startDate, endDate: params.endDate },
      options,
    });
  }

  /** `GET /api/VirtualTariffsForProperty/{id}` */
  virtualTariffsForPropertyGet(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<VirtualTariffsOfFolder[]> {
    return this.request<VirtualTariffsOfFolder[]>("GET", "/api/VirtualTariffsForProperty/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/VirtualTariffsStatusForProperty/{id}` */
  virtualTariffsStatusForPropertyGet(params: IdParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/api/VirtualTariffsStatusForProperty/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `POST /api/folder/assign` */
  folderAssignPost(params: FolderAssignParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/folder/assign", {
      query: { source: params.source, target: params.target },
      options,
    });
  }

  /** `DELETE /api/folder/settings/{id}` */
  folderSettingsDelete(params: IdParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/folder/settings/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/folder/settings/{id}` */
  folderSettingsGet(params: IdParams, options: RequestOptions = {}): Promise<FolderSettings> {
    return this.request<FolderSettings>("GET", "/api/folder/settings/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `POST /api/folder/settings/{id}` */
  folderSettingsPost(
    params: IdParams,
    body: FolderSettings,
    options: RequestOptions = {}
  ): Promise<FolderMenuItem> {
    return this.request<FolderMenuItem>("POST", "/api/folder/settings/{id}", {
      pathParams: { id: params.id },
      body,
      options,
    });
  }

  /** `DELETE /api/folder/user/assign` */
  userToFolderAssignDelete(params: UserToFolderDeleteParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/folder/user/assign", {
      query: { source: params.source, target: params.target },
      options,
    });
  }

  /** `POST /api/folder/user/assign` */
  userToFolderAssignPost(params: UserToFolderPostParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/folder/user/assign", {
      query: { source: params.source, target: params.target, oldFolder: params.oldFolder },
      options,
    });
  }

  /** `GET /api/oauth/authorize` */
  oauthAuthorize(params: OAuthAuthorizeParams, options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("GET", "/api/oauth/authorize", {
      query: {
        client_id: params.client_id,
        redirect_uri: params.redirect_uri,
        state: params.state,
        scope: params.scope,
        client_secret: params.client_secret,
      },
      options,
    });
  }

  /** `POST /api/oauth/authorize` */
  oauthAuthorizePost(params: OAuthAuthorizeParams, options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("POST", "/api/oauth/authorize", {
      query: {
        client_id: params.client_id,
        redirect_uri: params.redirect_uri,
        state: params.state,
        scope: params.scope,
        client_secret: params.client_secret,
      },
      options,
    });
  }

  /** `GET /api/pico` */
  picoGet(options: RequestOptions = {}): Promise<Device[]> {
    return this.request<Device[]>("GET", "/api/pico", { options });
  }

  /** `GET /api/pico/charging/{id}` */
  picoChargingGet(params: IdParams, options: RequestOptions = {}): Promise<PicoChargingData> {
    return this.request<PicoChargingData>("GET", "/api/pico/charging/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/pico/history/{id}` */
  picoChargingHistoryGet(params: IdParams, options: RequestOptions = {}): Promise<PicoChargingHistoryData[]> {
    return this.request<PicoChargingHistoryData[]>("GET", "/api/pico/history/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/pico/loadmanagementgroup` */
  picoLoadmanagementGroupList(options: RequestOptions = {}): Promise<PicoLoadmanagementGroupDto[]> {
    return this.request<PicoLoadmanagementGroupDto[]>("GET", "/api/pico/loadmanagementgroup", { options });
  }

  /** `POST /api/pico/loadmanagementgroup/current/{serial}` */
  picoLoadmanagementSetDynamicCurrent(
    params: PicoDynamicCurrentParams,
    options: RequestOptions = {}
  ): Promise<PlainObject> {
    return this.request<PlainObject>("POST", "/api/pico/loadmanagementgroup/current/{serial}", {
      pathParams: { serial: params.serial },
      query: { current: params.current },
      options,
    });
  }

  /** `GET /api/pico/loadmanagementgroup/{id}` */
  picoLoadmanagementGroupGet(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<PicoLoadmanagementGroupDto> {
    return this.request<PicoLoadmanagementGroupDto>("GET", "/api/pico/loadmanagementgroup/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `GET /api/pico/settings/{id}` */
  picoSettingsGet(params: IdParams, options: RequestOptions = {}): Promise<PicoSettingsDto> {
    return this.request<PicoSettingsDto>("GET", "/api/pico/settings/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `POST /api/pico/tryenablecablelock/{id}` */
  picoEnableFixCableLockPost(params: IdParams, options: RequestOptions = {}): Promise<PlainObject> {
    return this.request<PlainObject>("POST", "/api/pico/tryenablecablelock/{id}", {
      pathParams: { id: params.id },
      options,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
