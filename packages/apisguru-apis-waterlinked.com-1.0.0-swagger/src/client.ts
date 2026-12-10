/**
 * Zero-dependency TypeScript SDK for The Water Linked Underwater GPS API
 * (`apisguru-apis-waterlinked.com-1.0.0-swagger`).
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
  { method: "GET", path: "/api/", operationId: "about#ApiVersion" },
  { method: "GET", path: "/api/v1/about", operationId: "about#Get" },
  { method: "POST", path: "/api/v1/about/factoryreset", operationId: "about#FactoryReset" },
  { method: "GET", path: "/api/v1/about/led", operationId: "about#LED" },
  { method: "GET", path: "/api/v1/about/status", operationId: "about#Status" },
  { method: "GET", path: "/api/v1/about/temperature", operationId: "about#Temperature" },
  { method: "GET", path: "/api/v1/config/antenna", operationId: "config#GetAntennaConfig" },
  { method: "PUT", path: "/api/v1/config/antenna", operationId: "config#ModifyAntennaConfig" },
  { method: "GET", path: "/api/v1/config/generic", operationId: "config#Get" },
  { method: "PUT", path: "/api/v1/config/generic", operationId: "config#Modify" },
  { method: "GET", path: "/api/v1/config/ip", operationId: "config#GetIP" },
  { method: "PUT", path: "/api/v1/config/ip", operationId: "config#ModifyIP" },
  { method: "GET", path: "/api/v1/config/receivers/", operationId: "config#ListReceiver" },
  { method: "GET", path: "/api/v1/config/receivers/{ID}", operationId: "config#ShowReceiver" },
  { method: "PUT", path: "/api/v1/config/receivers/{ID}", operationId: "config#ModifyReceiver" },
  { method: "GET", path: "/api/v1/config/wifi", operationId: "config#GetWIFI" },
  { method: "PUT", path: "/api/v1/config/wifi", operationId: "config#ModifyWIFI" },
  { method: "PUT", path: "/api/v1/external/depth", operationId: "external#SetDepth" },
  { method: "GET", path: "/api/v1/external/imu", operationId: "external#GetVehicleIMU" },
  { method: "PUT", path: "/api/v1/external/imu", operationId: "external#SetVehicleIMU" },
  { method: "PUT", path: "/api/v1/external/master", operationId: "external#SetMaster" },
  { method: "GET", path: "/api/v1/external/orientation", operationId: "external#GetOrientation" },
  { method: "PUT", path: "/api/v1/external/orientation", operationId: "external#SetOrientation" },
  { method: "GET", path: "/api/v1/imu/calibrate", operationId: "imu#Get" },
  { method: "POST", path: "/api/v1/imu/calibrate", operationId: "imu#Calibrate" },
  { method: "POST", path: "/api/v1/imu/resetgyros", operationId: "imu#ResetGyro" },
  { method: "POST", path: "/api/v1/imu/setnorth", operationId: "imu#SetNorth" },
  { method: "GET", path: "/api/v1/poi/", operationId: "poi#List" },
  { method: "POST", path: "/api/v1/poi/", operationId: "poi#Create" },
  { method: "DELETE", path: "/api/v1/poi/{ID}", operationId: "poi#Delete" },
  { method: "GET", path: "/api/v1/poi/{ID}", operationId: "poi#Show" },
  { method: "PATCH", path: "/api/v1/poi/{ID}", operationId: "poi#Update" },
  {
    method: "GET",
    path: "/api/v1/position/acoustic/filtered",
    operationId: "position#AcousticFiltered",
  },
  { method: "GET", path: "/api/v1/position/acoustic/raw", operationId: "position#AcousticRaw" },
  { method: "GET", path: "/api/v1/position/global", operationId: "position#Get" },
  { method: "GET", path: "/api/v1/position/master", operationId: "position#GetMaster" },
  { method: "GET", path: "/api/v1/status_report/", operationId: "status_report#Get" },
  { method: "GET", path: "/api/v1/warnings/", operationId: "warnings#Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supported API version listing returned by `GET /api/`. */
export interface ApiVersion {
  readonly versions: readonly string[];
}

/** About information returned by `GET /api/v1/about`. */
export interface About {
  readonly version: string;
  readonly version_short: string;
  readonly chipid: string;
  readonly product_name: string;
  readonly hardware_revision: number;
  readonly product_id: number;
  readonly variant: string;
}

/** Generic operation outcome returned by mutating operations. */
export interface OperationResponse {
  readonly success: boolean;
  readonly error?: string;
}

/** IMU and GPS status returned by `GET /api/v1/about/status`. */
export interface Status {
  readonly imu: number;
  readonly gps: number;
  readonly battery: number;
}

/** Board and water temperature returned by `GET /api/v1/about/temperature`. */
export interface Temperature {
  readonly board: number;
  readonly water: number;
}

/** Antenna geometry configuration. */
export interface AntennaConfig {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly antenna_rotation: number;
}

/** Provider settings shared by GPS and compass configuration. */
export type ProviderSetting = "onboard" | "static" | "external";

/** Locator hardware type. */
export type LocatorType = "d1" | "a1" | "s2" | "p2" | "u1";

/** Deprecated environment setting. */
export type EnvironmentSetting = "reflective" | "openwater";

/** Generic system configuration. */
export interface Configuration {
  readonly channel: number;
  readonly locator_type: LocatorType;
  readonly gps: ProviderSetting;
  readonly compass: ProviderSetting;
  readonly static_lat: number;
  readonly static_lon: number;
  readonly static_orientation: number;
  readonly antenna_enabled?: boolean;
  readonly environment?: EnvironmentSetting;
  readonly external_pps_enabled?: boolean;
  readonly imu_vehicle_enabled?: boolean;
  readonly range_max_x?: number;
  readonly range_max_y?: number;
  readonly range_max_z?: number;
  readonly range_min_x?: number;
  readonly range_min_y?: number;
  readonly search_direction?: number;
  readonly search_radius?: number;
  readonly search_sector?: number;
  readonly speed_of_sound?: number;
}

/** IP network configuration. */
export interface IpConfig {
  readonly address: string;
  readonly gateway: string;
  readonly prefix: number;
  readonly dns: string;
  readonly dhcp: boolean;
}

/** Receiver geometry configuration. */
export interface Receiver {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Collection of receivers returned by `GET /api/v1/config/receivers/`. */
export type ReceiverCollection = readonly Receiver[];

/** WiFi configuration. */
export interface WifiConfig {
  readonly ssid: string;
  readonly password: string;
  readonly mode: "ap" | "client";
}

/** IMU calibration state returned by `GET /api/v1/imu/calibrate`. */
export interface ImuState {
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;
  readonly state: number;
  readonly progress: number;
}

/** Point of interest. */
export interface Poi {
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly depth: number;
  readonly icon: string;
  readonly visible: boolean;
  readonly id?: number;
}

/** Collection of points of interest returned by `GET /api/v1/poi/`. */
export type PoiCollection = readonly Poi[];

/** Relative acoustic position with per-receiver telemetry. */
export interface AcousticPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly std: number;
  readonly position_valid: boolean;
  readonly receiver_distance: readonly number[];
  readonly receiver_rssi: readonly number[];
  readonly receiver_nsd: readonly number[];
  readonly receiver_valid: readonly number[];
}

/** GPS and IMU position. */
export interface SatellitePosition {
  readonly lat: number;
  readonly lon: number;
  readonly orientation: number;
  readonly cog: number;
  readonly sog: number;
  readonly hdop: number;
  readonly numsats: number;
  readonly fix_quality: number;
}

/** One status group entry. */
export interface StatusGroup {
  readonly status_group: string;
  readonly status_group_id: string;
  readonly status: "ok" | "warning" | "error";
  readonly message: string;
  readonly error_ids: readonly string[];
}

/** Collection of status groups returned by `GET /api/v1/status_report/`. */
export type StatusGroupCollection = readonly StatusGroup[];

/** One warning message. */
export interface Warning {
  readonly id: string;
  readonly message: string;
  readonly severity: string;
}

/** Collection of warnings returned by `GET /api/v1/warnings/`. */
export type WarningCollection = readonly Warning[];

/** Locator compass heading. */
export interface LocatorOrientation {
  readonly orientation: number;
}

/** Vehicle rotation and acceleration. */
export interface VehicleImu {
  readonly pitch: number;
  readonly roll: number;
  readonly yaw: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** RFC 7807 style error payload (`application/vnd.goa.error`). */
export interface ApiErrorPayload {
  readonly code?: string;
  readonly detail?: string;
  readonly id?: string;
  readonly meta?: Record<string, unknown>;
  readonly status?: string;
}

/** IMU calibration action. */
export interface CalibrateImuPayload {
  readonly action: "start" | "abort";
}

/** Payload for `POST /api/v1/poi/`. */
export interface CreatePoiPayload {
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly depth: number;
  readonly icon: string;
  readonly visible: boolean;
  readonly id?: number;
}

/** Payload for `PATCH /api/v1/poi/{ID}`. */
export type UpdatePoiPayload = CreatePoiPayload;

/** Payload for `PUT /api/v1/config/antenna`. */
export type ModifyAntennaConfigPayload = AntennaConfig;

/** Payload for `PUT /api/v1/config/generic`. */
export type ModifyConfigPayload = Configuration;

/** Payload for `PUT /api/v1/config/ip`. */
export type ModifyIpConfigPayload = IpConfig;

/** Payload for `PUT /api/v1/config/receivers/{ID}`. */
export type ModifyReceiverConfigPayload = Receiver;

/** Payload for `PUT /api/v1/config/wifi`. */
export type ModifyWifiConfigPayload = WifiConfig;

/** Payload for `PUT /api/v1/external/depth`. */
export interface SetDepthExternalPayload {
  readonly depth: number;
  readonly temp: number;
}

/** Payload for `PUT /api/v1/external/master`. */
export interface SetMasterExternalPayload {
  readonly lat: number;
  readonly lon: number;
  readonly orientation: number;
  readonly cog?: number;
  readonly fix_quality?: number;
  readonly hdop?: number;
  readonly numsats?: number;
  readonly sog?: number;
}

/** Payload for `POST /api/v1/imu/setnorth`. */
export interface SetNorthImuPayload {
  readonly heading: number;
}

/** Payload for `PUT /api/v1/external/orientation`. */
export interface SetOrientationExternalPayload {
  readonly orientation: number;
}

/** Payload for `PUT /api/v1/external/imu`. */
export type SetVehicleImuExternalPayload = VehicleImu;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "http://demo.waterlinked.com";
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

function fillPath(template: string, id: number): string {
  if (!Number.isInteger(id) || id < 0) {
    throw new Error("Path identifier must be a non-negative integer");
  }
  return template.replace("{ID}", encodeURIComponent(String(id)));
}

/**
 * Typed client for The Water Linked Underwater GPS API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://192.168.1.10" });
 * const version = await client.getApiVersion();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /api/` — supported API versions. */
  getApiVersion(options: RequestOptions = {}): Promise<ApiVersion> {
    return this.request<ApiVersion>("GET", "/api/", options);
  }

  /** `GET /api/v1/about` — about information. */
  getAbout(options: RequestOptions = {}): Promise<About> {
    return this.request<About>("GET", "/api/v1/about", options);
  }

  /** `POST /api/v1/about/factoryreset` — reset all settings on master electronics. */
  factoryReset(options: RequestOptions = {}): Promise<OperationResponse> {
    return this.request<OperationResponse>("POST", "/api/v1/about/factoryreset", options);
  }

  /** `GET /api/v1/about/led` — flash LED1 on master electronics. */
  flashLed(options: RequestOptions = {}): Promise<void> {
    return this.request<void>("GET", "/api/v1/about/led", options);
  }

  /** `GET /api/v1/about/status` — current IMU and GPS status. */
  getStatus(options: RequestOptions = {}): Promise<Status> {
    return this.request<Status>("GET", "/api/v1/about/status", options);
  }

  /** `GET /api/v1/about/temperature` — board temperature. */
  getTemperature(options: RequestOptions = {}): Promise<Temperature> {
    return this.request<Temperature>("GET", "/api/v1/about/temperature", options);
  }

  /** `GET /api/v1/config/antenna` — antenna configuration. */
  getAntennaConfig(options: RequestOptions = {}): Promise<AntennaConfig> {
    return this.request<AntennaConfig>("GET", "/api/v1/config/antenna", options);
  }

  /** `PUT /api/v1/config/antenna` — modify antenna configuration. */
  modifyAntennaConfig(
    body: ModifyAntennaConfigPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/config/antenna", options, body);
  }

  /** `GET /api/v1/config/generic` — generic configuration. */
  getConfig(options: RequestOptions = {}): Promise<Configuration> {
    return this.request<Configuration>("GET", "/api/v1/config/generic", options);
  }

  /** `PUT /api/v1/config/generic` — modify generic configuration. */
  modifyConfig(
    body: ModifyConfigPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/config/generic", options, body);
  }

  /** `GET /api/v1/config/ip` — IP configuration. */
  getIpConfig(options: RequestOptions = {}): Promise<IpConfig> {
    return this.request<IpConfig>("GET", "/api/v1/config/ip", options);
  }

  /** `PUT /api/v1/config/ip` — modify IP configuration. */
  modifyIpConfig(
    body: ModifyIpConfigPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/config/ip", options, body);
  }

  /** `GET /api/v1/config/receivers/` — (re)load and return receiver settings. */
  listReceivers(options: RequestOptions = {}): Promise<ReceiverCollection> {
    return this.request<ReceiverCollection>("GET", "/api/v1/config/receivers/", options);
  }

  /** `GET /api/v1/config/receivers/{ID}` — receiver configuration by id. */
  showReceiver(id: number, options: RequestOptions = {}): Promise<Receiver> {
    return this.byId<Receiver>("GET", "/api/v1/config/receivers/{ID}", id, options);
  }

  /** `PUT /api/v1/config/receivers/{ID}` — modify receiver configuration. */
  modifyReceiver(
    id: number,
    body: ModifyReceiverConfigPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.byId<void>("PUT", "/api/v1/config/receivers/{ID}", id, options, body);
  }

  /** `GET /api/v1/config/wifi` — WiFi configuration. */
  getWifiConfig(options: RequestOptions = {}): Promise<WifiConfig> {
    return this.request<WifiConfig>("GET", "/api/v1/config/wifi", options);
  }

  /** `PUT /api/v1/config/wifi` — modify WiFi configuration. */
  modifyWifiConfig(
    body: ModifyWifiConfigPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/config/wifi", options, body);
  }

  /** `PUT /api/v1/external/depth` — set depth from an external source. */
  setDepth(
    body: SetDepthExternalPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/external/depth", options, body);
  }

  /** `GET /api/v1/external/imu` — vehicle IMU previously set (deprecated). */
  getVehicleImu(options: RequestOptions = {}): Promise<VehicleImu> {
    return this.request<VehicleImu>("GET", "/api/v1/external/imu", options);
  }

  /** `PUT /api/v1/external/imu` — set vehicle rotation and acceleration (deprecated). */
  setVehicleImu(
    body: SetVehicleImuExternalPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/external/imu", options, body);
  }

  /** `PUT /api/v1/external/master` — set global master position from an external source. */
  setMaster(
    body: SetMasterExternalPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/external/master", options, body);
  }

  /** `GET /api/v1/external/orientation` — orientation of vehicle/ROV/locator. */
  getOrientation(options: RequestOptions = {}): Promise<LocatorOrientation> {
    return this.request<LocatorOrientation>("GET", "/api/v1/external/orientation", options);
  }

  /** `PUT /api/v1/external/orientation` — set compass heading of vehicle/ROV/locator. */
  setOrientation(
    body: SetOrientationExternalPayload,
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.request<OperationResponse>("PUT", "/api/v1/external/orientation", options, body);
  }

  /** `GET /api/v1/imu/calibrate` — IMU status and orientation. */
  getImu(options: RequestOptions = {}): Promise<ImuState> {
    return this.request<ImuState>("GET", "/api/v1/imu/calibrate", options);
  }

  /** `POST /api/v1/imu/calibrate` — start or abort IMU calibration (deprecated). */
  calibrateImu(body: CalibrateImuPayload, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/v1/imu/calibrate", options, body);
  }

  /** `POST /api/v1/imu/resetgyros` — reset gyros. */
  resetGyros(options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/v1/imu/resetgyros", options);
  }

  /** `POST /api/v1/imu/setnorth` — set the north point. */
  setNorth(body: SetNorthImuPayload, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/v1/imu/setnorth", options, body);
  }

  /** `GET /api/v1/poi/` — list all points of interest. */
  listPoi(options: RequestOptions = {}): Promise<PoiCollection> {
    return this.request<PoiCollection>("GET", "/api/v1/poi/", options);
  }

  /** `POST /api/v1/poi/` — create a point of interest. */
  createPoi(body: CreatePoiPayload, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/api/v1/poi/", options, body);
  }

  /** `DELETE /api/v1/poi/{ID}` — delete a point of interest. */
  deletePoi(id: number, options: RequestOptions = {}): Promise<void> {
    return this.byId<void>("DELETE", "/api/v1/poi/{ID}", id, options);
  }

  /** `GET /api/v1/poi/{ID}` — get a point of interest. */
  showPoi(id: number, options: RequestOptions = {}): Promise<Poi> {
    return this.byId<Poi>("GET", "/api/v1/poi/{ID}", id, options);
  }

  /** `PATCH /api/v1/poi/{ID}` — update a point of interest. */
  updatePoi(id: number, body: UpdatePoiPayload, options: RequestOptions = {}): Promise<void> {
    return this.byId<void>("PATCH", "/api/v1/poi/{ID}", id, options, body);
  }

  /** `GET /api/v1/position/acoustic/filtered` — Kalman filtered acoustic position. */
  getAcousticFiltered(options: RequestOptions = {}): Promise<AcousticPosition> {
    return this.request<AcousticPosition>("GET", "/api/v1/position/acoustic/filtered", options);
  }

  /** `GET /api/v1/position/acoustic/raw` — unfiltered acoustic position. */
  getAcousticRaw(options: RequestOptions = {}): Promise<AcousticPosition> {
    return this.request<AcousticPosition>("GET", "/api/v1/position/acoustic/raw", options);
  }

  /** `GET /api/v1/position/global` — global locator position. */
  getPosition(options: RequestOptions = {}): Promise<SatellitePosition> {
    return this.request<SatellitePosition>("GET", "/api/v1/position/global", options);
  }

  /** `GET /api/v1/position/master` — global master electronics position. */
  getMasterPosition(options: RequestOptions = {}): Promise<SatellitePosition> {
    return this.request<SatellitePosition>("GET", "/api/v1/position/master", options);
  }

  /** `GET /api/v1/status_report/` — status reports from all status groups. */
  getStatusReport(options: RequestOptions = {}): Promise<StatusGroupCollection> {
    return this.request<StatusGroupCollection>("GET", "/api/v1/status_report/", options);
  }

  /** `GET /api/v1/warnings/` — current list of messages (deprecated). */
  getWarnings(options: RequestOptions = {}): Promise<WarningCollection> {
    return this.request<WarningCollection>("GET", "/api/v1/warnings/", options);
  }

  private async byId<T>(
    method: string,
    template: string,
    id: number,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    return this.request<T>(method, fillPath(template, id), options, body);
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("Accept", JSON_ACCEPT);
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
