/**
 * Zero-dependency TypeScript SDK for the Netatmo API (v1.1.5).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface JsonObject {
  [key: string]: JsonValue;
}

/** Standard Netatmo response envelope. */
export interface NetatmoEnvelope<TBody = JsonValue> {
  status?: string;
  body?: TBody;
  time_exec?: number;
  time_server?: number;
}

export interface NaTimeTableItem {
  id?: number;
  m_offset?: number;
}

export interface NaZone {
  id?: number;
  name?: string;
  temp?: number;
  type?: number;
}

export interface NaThermProgram {
  name?: string;
  program_id?: string;
  selected?: boolean;
  timetable?: NaTimeTableItem[];
  zones?: NaZone[];
}

export interface NaPlace {
  altitude?: number;
  city?: string;
  country?: string;
  from_ip?: boolean;
  improveLocProposed?: boolean;
  location?: number[];
  timezone?: string;
  trust_location?: boolean;
}

export interface NaUser {
  _id?: string;
  mail?: string;
  devices?: string[];
  friend_devices?: string[];
  timeline_not_read?: number;
  timeline_size?: number;
}

export interface NaDashboardData {
  AbsolutePressure?: number;
  CO2?: number;
  Humidity?: number;
  Noise?: number;
  Pressure?: number;
  Rain?: number;
  Temperature?: number;
  WindAngle?: number;
  WindStrength?: number;
  GustAngle?: number;
  GustStrength?: number;
  time_utc?: number;
  min_temp?: number;
  max_temp?: number;
  date_min_temp?: number;
  date_max_temp?: number;
  pressure_trend?: string;
  temp_trend?: string;
  [key: string]: unknown;
}

export interface NaDevice {
  _id?: string;
  type?: string;
  module_name?: string;
  station_name?: string;
  firmware?: number;
  wifi_status?: number;
  place?: NaPlace;
  dashboard_data?: NaDashboardData;
  modules?: string[];
  data_type?: string[];
  [key: string]: unknown;
}

export interface NaMeasureResponseBodyElem {
  beg_time?: number;
  step_time?: number;
  value?: number[][];
}

export interface NaPublicStation {
  _id?: string;
  mark?: number;
  measures?: { [key: string]: JsonObject };
  module_types?: { [key: string]: string };
  modules?: string[];
  place?: NaPlace;
}

export type MeasureScale = "max" | "30min" | "1hour" | "3hours" | "1day" | "1week" | "1month";

export type MeasureType =
  | "Temperature"
  | "CO2"
  | "Humidity"
  | "Pressure"
  | "Noise"
  | "Rain"
  | "WindStrength"
  | "WindAngle"
  | "Guststrength"
  | "GustAngle"
  | "Sp_Temperature"
  | "BoilerOn"
  | "BoilerOff"
  | "min_temp"
  | "date_min_temp"
  | "max_temp"
  | "date_max_temp"
  | "min_hum"
  | "date_min_hum"
  | "max_hum"
  | "date_max_hum"
  | "min_pressure"
  | "date_min_pressure"
  | "max_pressure"
  | "date_max_pressure"
  | "min_noise"
  | "date_min_noise"
  | "max_noise"
  | "date_max_noise"
  | "date_min_co2"
  | "date_max_co2"
  | "date_max_gust"
  | "sum_rain"
  | "sum_boiler_on"
  | "sum_boiler_off";

export type PublicRequiredData = "temperature" | "humidity" | "pressure" | "wind" | "rain";

export type SetpointMode = "program" | "away" | "hg" | "manual" | "off" | "max";

export interface AddWebhookParams {
  /** Your webhook callback url. */
  url: string;
  /** Webhooks are only available for Welcome, enter app_camera. */
  appType: string;
}

export interface CreateNewScheduleParams {
  /** The relay id. */
  deviceId: string;
  /** The thermostat id. */
  moduleId: string;
  /** The thermostat program (zones and timetable). */
  program: NaThermProgram;
}

export interface DeviceListParams {
  /** app_thermostat or app_station. */
  appType?: "app_thermostat" | "app_station";
  deviceId?: string;
  /** Return the user's favourite devices (Weather Stations only). */
  getFavorites?: boolean;
}

export interface DropWebhookParams {
  /** For Welcome, use app_camera. */
  appType: string;
}

export interface GetCameraPictureParams {
  /** Id of the image. */
  imageId: string;
  /** Security key to access snapshots. */
  key: string;
}

export interface GetEventsUntilParams {
  /** ID of the Home you're interested in. */
  homeId: string;
  /** Retrieve all events until this one. */
  eventId: string;
}

export interface GetHomeCoachDataParams {
  deviceId?: string;
}

export interface GetHomeDataParams {
  homeId?: string;
  /** Number of events to retrieve. Default is 30. */
  size?: number;
}

export interface GetLastEventOfParams {
  homeId: string;
  personId: string;
  offset?: number;
}

export interface GetMeasureParams {
  deviceId: string;
  moduleId?: string;
  scale: MeasureScale;
  type: MeasureType[];
  dateBegin?: number;
  dateEnd?: number | "last";
  limit?: number;
  optimize?: boolean;
  realTime?: boolean;
}

export interface GetNextEventsParams {
  homeId: string;
  eventId: string;
  size?: number;
}

export interface GetPublicDataParams {
  latNe: number;
  lonNe: number;
  latSw: number;
  lonSw: number;
  requiredData?: PublicRequiredData[];
  filter?: boolean;
}

export interface GetStationsDataParams {
  deviceId?: string;
  getFavorites?: boolean;
}

export interface GetThermostatsDataParams {
  deviceId?: string;
}

export interface GetThermStateParams {
  deviceId: string;
  moduleId: string;
}

export interface SetPersonsAwayParams {
  homeId: string;
  personId?: string;
}

export interface SetPersonsHomeParams {
  homeId: string;
  /** Comma separated list of person ids. */
  personIds: string;
}

export interface SetThermPointParams {
  deviceId: string;
  moduleId: string;
  setpointMode: SetpointMode;
  setpointEndtime?: number;
  setpointTemp?: number;
}

export interface SwitchScheduleParams {
  deviceId: string;
  moduleId: string;
  scheduleId: string;
}

export interface SyncScheduleParams {
  deviceId: string;
  moduleId: string;
  program: NaThermProgram;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/addwebhook", operationId: "addwebhook" },
  { method: "POST", path: "/createnewschedule", operationId: "createnewschedule" },
  { method: "GET", path: "/devicelist", operationId: "devicelist" },
  { method: "GET", path: "/dropwebhook", operationId: "dropwebhook" },
  { method: "GET", path: "/getcamerapicture", operationId: "getcamerapicture" },
  { method: "GET", path: "/geteventsuntil", operationId: "geteventsuntil" },
  { method: "GET", path: "/gethomecoachsdata", operationId: "gethomecoachsdata" },
  { method: "GET", path: "/gethomedata", operationId: "gethomedata" },
  { method: "GET", path: "/getlasteventof", operationId: "getlasteventof" },
  { method: "GET", path: "/getmeasure", operationId: "getmeasure" },
  { method: "GET", path: "/getnextevents", operationId: "getnextevents" },
  { method: "GET", path: "/getpublicdata", operationId: "getpublicdata" },
  { method: "GET", path: "/getstationsdata", operationId: "getstationsdata" },
  { method: "GET", path: "/getthermostatsdata", operationId: "getthermostatsdata" },
  { method: "GET", path: "/getthermstate", operationId: "getthermstate" },
  { method: "GET", path: "/getuser", operationId: "getuser" },
  { method: "GET", path: "/partnerdevices", operationId: "partnerdevices" },
  { method: "POST", path: "/setpersonsaway", operationId: "setpersonsaway" },
  { method: "POST", path: "/setpersonshome", operationId: "setpersonshome" },
  { method: "POST", path: "/setthermpoint", operationId: "setthermpoint" },
  { method: "POST", path: "/switchschedule", operationId: "switchschedule" },
  { method: "POST", path: "/syncschedule", operationId: "syncschedule" },
];

const DEFAULT_BASE_URL = "https://api.netatmo.net/api";

type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function toQueryValue(value: QueryValue): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "object") {
    return value.length > 0 ? value.join(",") : undefined;
  }
  return String(value);
}

function buildQuery(entries: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(entries)) {
    const encoded = toQueryValue(entries[key]);
    if (encoded !== undefined) out[key] = encoded;
  }
  return out;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NetatmoClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, buildQuery(query));
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const hasBody = body !== undefined;
      if (hasBody) headers.set("Content-Type", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: hasBody ? JSON.stringify(body) : undefined,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Links a callback url to a user (GET /addwebhook). */
  addwebhook(params: AddWebhookParams): Promise<NetatmoEnvelope> {
    return this.request("GET", "/addwebhook", { url: params.url, app_type: params.appType });
  }

  /** Creates a new thermostat schedule stored in the backup list (POST /createnewschedule). */
  createnewschedule(params: CreateNewScheduleParams): Promise<NetatmoEnvelope<{ schedule_id?: string }>> {
    return this.request(
      "POST",
      "/createnewschedule",
      { device_id: params.deviceId, module_id: params.moduleId },
      params.program
    );
  }

  /** Lists the devices owned by the user and their modules (GET /devicelist). */
  devicelist(params: DeviceListParams = {}): Promise<NetatmoEnvelope<{ devices?: NaDevice[]; modules?: NaDevice[] }>> {
    return this.request("GET", "/devicelist", {
      app_type: params.appType,
      device_id: params.deviceId,
      get_favorites: params.getFavorites,
    });
  }

  /** Dissociates a webhook from a user (GET /dropwebhook). */
  dropwebhook(params: DropWebhookParams): Promise<NetatmoEnvelope> {
    return this.request("GET", "/dropwebhook", { app_type: params.appType });
  }

  /** Returns the snapshot associated to an event (GET /getcamerapicture). */
  getcamerapicture(params: GetCameraPictureParams): Promise<string> {
    return this.request("GET", "/getcamerapicture", { image_id: params.imageId, key: params.key });
  }

  /** Returns the events until a given event (GET /geteventsuntil). */
  geteventsuntil(params: GetEventsUntilParams): Promise<NetatmoEnvelope<{ events_list?: JsonObject[] }>> {
    return this.request("GET", "/geteventsuntil", { home_id: params.homeId, event_id: params.eventId });
  }

  /** Returns Healthy Home Coach data (GET /gethomecoachsdata). */
  gethomecoachsdata(params: GetHomeCoachDataParams = {}): Promise<NetatmoEnvelope<{ devices?: NaDevice[]; user?: NaUser }>> {
    return this.request("GET", "/gethomecoachsdata", { device_id: params.deviceId });
  }

  /** Returns information about the user's homes and cameras (GET /gethomedata). */
  gethomedata(params: GetHomeDataParams = {}): Promise<NetatmoEnvelope<JsonObject>> {
    return this.request("GET", "/gethomedata", { home_id: params.homeId, size: params.size });
  }

  /** Returns the most recent events for a home and person (GET /getlasteventof). */
  getlasteventof(params: GetLastEventOfParams): Promise<NetatmoEnvelope<{ events_list?: JsonObject[] }>> {
    return this.request("GET", "/getlasteventof", {
      home_id: params.homeId,
      person_id: params.personId,
      offset: params.offset,
    });
  }

  /** Returns the measurements of a device or module (GET /getmeasure). */
  getmeasure(params: GetMeasureParams): Promise<NetatmoEnvelope<NaMeasureResponseBodyElem[]>> {
    return this.request("GET", "/getmeasure", {
      device_id: params.deviceId,
      module_id: params.moduleId,
      scale: params.scale,
      type: params.type,
      date_begin: params.dateBegin,
      date_end: params.dateEnd,
      limit: params.limit,
      optimize: params.optimize,
      real_time: params.realTime,
    });
  }

  /** Returns previous events (GET /getnextevents). */
  getnextevents(params: GetNextEventsParams): Promise<NetatmoEnvelope<{ events_list?: JsonObject[] }>> {
    return this.request("GET", "/getnextevents", {
      home_id: params.homeId,
      event_id: params.eventId,
      size: params.size,
    });
  }

  /** Retrieves publicly shared weather data from outdoor modules (GET /getpublicdata). */
  getpublicdata(params: GetPublicDataParams): Promise<NetatmoEnvelope<NaPublicStation[]>> {
    return this.request("GET", "/getpublicdata", {
      lat_ne: params.latNe,
      lon_ne: params.lonNe,
      lat_sw: params.latSw,
      lon_sw: params.lonSw,
      required_data: params.requiredData,
      filter: params.filter,
    });
  }

  /** Returns data from the user's Weather Stations (GET /getstationsdata). */
  getstationsdata(params: GetStationsDataParams = {}): Promise<NetatmoEnvelope<{ devices?: NaDevice[]; user?: NaUser }>> {
    return this.request("GET", "/getstationsdata", {
      device_id: params.deviceId,
      get_favorites: params.getFavorites,
    });
  }

  /** Returns information about the user's thermostats (GET /getthermostatsdata). */
  getthermostatsdata(params: GetThermostatsDataParams = {}): Promise<NetatmoEnvelope<{ devices?: NaDevice[]; user?: NaUser }>> {
    return this.request("GET", "/getthermostatsdata", { device_id: params.deviceId });
  }

  /** Returns the last thermostat measurements and schedules (GET /getthermstate). */
  getthermstate(params: GetThermStateParams): Promise<NetatmoEnvelope<JsonObject>> {
    return this.request("GET", "/getthermstate", { device_id: params.deviceId, module_id: params.moduleId });
  }

  /** Returns information about the user (GET /getuser). */
  getuser(): Promise<NetatmoEnvelope<NaUser>> {
    return this.request("GET", "/getuser", {});
  }

  /** Returns the device ids your partner application can access (GET /partnerdevices). */
  partnerdevices(): Promise<NetatmoEnvelope<string[]>> {
    return this.request("GET", "/partnerdevices", {});
  }

  /** Sets a person as away or the home as empty (POST /setpersonsaway). */
  setpersonsaway(params: SetPersonsAwayParams): Promise<NetatmoEnvelope> {
    return this.request("POST", "/setpersonsaway", { home_id: params.homeId, person_id: params.personId });
  }

  /** Sets persons as at home (POST /setpersonshome). */
  setpersonshome(params: SetPersonsHomeParams): Promise<NetatmoEnvelope> {
    return this.request("POST", "/setpersonshome", { home_id: params.homeId, person_ids: params.personIds });
  }

  /** Changes the thermostat manual temperature setpoint (POST /setthermpoint). */
  setthermpoint(params: SetThermPointParams): Promise<NetatmoEnvelope<string>> {
    return this.request("POST", "/setthermpoint", {
      device_id: params.deviceId,
      module_id: params.moduleId,
      setpoint_mode: params.setpointMode,
      setpoint_endtime: params.setpointEndtime,
      setpoint_temp: params.setpointTemp,
    });
  }

  /** Switches the thermostat schedule (POST /switchschedule). */
  switchschedule(params: SwitchScheduleParams): Promise<NetatmoEnvelope<string>> {
    return this.request("POST", "/switchschedule", {
      device_id: params.deviceId,
      module_id: params.moduleId,
      schedule_id: params.scheduleId,
    });
  }

  /** Changes the thermostat weekly schedule (POST /syncschedule). */
  syncschedule(params: SyncScheduleParams): Promise<NetatmoEnvelope<string>> {
    return this.request(
      "POST",
      "/syncschedule",
      { device_id: params.deviceId, module_id: params.moduleId },
      params.program
    );
  }
}

export function createClient(options: ClientOptions = {}): NetatmoClient {
  return new NetatmoClient(options);
}
