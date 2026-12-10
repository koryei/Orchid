/**
 * Zero-dependency TypeScript SDK for the Google Home Local API (2.0).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `AbortController`.
 * There are no runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-google.home-2.0-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Arbitrary JSON document returned by endpoints without a fixed schema. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object shape used for loosely typed responses. */
export type JsonObject = { [key: string]: JsonValue };

/** Configuration for {@link GoogleHomeClient}. */
export interface GoogleHomeClientOptions {
  /** API root, defaults to `https://home.local:8443/setup`. */
  baseUrl?: string;
  /** Local authorization token sent as `cast-local-authorization-token`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class GoogleHomeApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GoogleHomeApiError";
    this.status = status;
    this.body = body;
  }
}

/** Accessibility sound toggles. */
export interface AccessibilityState {
  hotword_enabled: boolean;
  endpoint_enabled: boolean;
}

/** Body of `/assistant/a11y_mode`; an empty body reads the current values. */
export interface AccessibilityRequest {
  hotword_enabled?: boolean;
  endpoint_enabled?: boolean;
}

/** Calendar portion of an alarm. */
export interface DatePattern {
  day: number;
  month: number;
  year: number;
}

/** Clock portion of an alarm. */
export interface TimePattern {
  hour: number;
  minute: number;
  second: number;
}

/** A single active alarm. */
export interface Alarm {
  date_pattern: DatePattern;
  time_pattern: TimePattern;
  fire_time: number;
  id: string;
  status: number;
}

/** A single active timer. */
export interface Timer {
  fire_time: number;
  id: string;
  original_duration: number;
  status: number;
}

/** Response of `/assistant/alarms`. */
export interface AlarmsAndTimers {
  alarm: Alarm[];
  timer: Timer[];
}

/** Response of `/assistant/alarms/delete`. */
export interface SuccessResult {
  success: boolean;
}

/** Response of `/assistant/alarms/volume`. */
export interface VolumeState {
  volume: number;
}

/** Body of `/assistant/alarms/volume`. */
export interface AlarmVolumeRequest {
  volume?: number;
}

/** Body of `/assistant/check_ready_status`. */
export interface CheckReadyStatusRequest {
  play_ready_message: boolean;
  user_id: string;
}

/** Response of `/assistant/check_ready_status`. */
export interface ReadyStatus {
  can_enroll: boolean;
  enrollment_state: number;
  error_code: number;
  ready: boolean;
  retryable: boolean;
}

/** Body of `/assistant/notifications`. */
export interface DoNotDisturbRequest {
  notifications_enabled?: boolean;
}

/** Response of `/assistant/notifications`. */
export interface NotificationState {
  notifications_enabled: boolean;
}

/** A night mode time window. */
export interface NightModeWindow {
  days: number[];
  length_hours: number;
  start_hour: number;
}

/** Body of `/assistant/set_night_mode_params`. */
export interface NightModeSettingsRequest {
  enabled?: boolean;
  do_not_disturb?: boolean;
  led_brightness?: number;
  volume?: number;
  demo_to_user?: boolean;
  windows?: NightModeWindow[];
}

/** Response of `/assistant/set_night_mode_params`. */
export interface NightModeState {
  do_not_disturb: boolean;
  enabled: boolean;
  led_brightness: number;
  volume: number;
  windows: NightModeWindow[];
}

/** Body of `/bluetooth/bond`. */
export interface BluetoothBondRequest {
  mac_address: string;
  bond: boolean;
}

/** Body of `/bluetooth/connect`. */
export interface BluetoothConnectRequest {
  mac_address: string;
  connect: boolean;
  profile: number;
}

/** Body of `/bluetooth/discovery`. */
export interface BluetoothDiscoveryRequest {
  enable_discovery: boolean;
}

/** Body of `/bluetooth/scan`. */
export interface BluetoothScanRequest {
  enable: boolean;
  clear_results: boolean;
  timeout: number;
}

/** A paired or nearby bluetooth device. */
export interface BluetoothDevice {
  bond_date: number;
  device_class: number;
  device_type: number;
  last_connect_date: number;
  mac_address: string;
  name: string;
  rssi: number;
  service_uuids: string[];
}

/** A bluetooth scan hit. */
export interface BluetoothScanResult {
  device_class: number;
  device_type: number;
  expected_profiles: number;
  mac_address: string;
  name: string;
  rssi: number;
}

/** A connected bluetooth device with its enabled profiles. */
export interface ConnectedDevice {
  device: BluetoothDevice;
  enabled_profiles: number;
}

/** Response of `/bluetooth/status`. */
export interface BluetoothStatus {
  audio_mode: number;
  connected_devices: ConnectedDevice[];
  connecting_devices: string[];
  discovery_enabled: boolean;
  remote_sink?: BluetoothDevice;
  scanning_enabled: boolean;
}

/** A saved Wi-Fi network. */
export interface SavedNetwork {
  ssid: string;
  wpa_auth: number;
  wpa_cipher: number;
  wpa_id: number;
}

/** A Wi-Fi access point returned by a scan. */
export interface WifiScanResult {
  bssid: string;
  signal_level: number;
  ssid: string;
  wpa_auth: number;
  wpa_cipher: number;
  wpa_id: number;
}

/** Body of `/connect_wifi`. */
export interface WifiConnectRequest {
  bssid: string;
  signal_level: number;
  ssid: string;
  wpa_auth: number;
  wpa_cipher: number;
  enc_passwd: string;
}

/** Query of `/eureka_info`. */
export interface EurekaInfoQuery {
  params: string;
  options: string;
  nonce: number;
}

/** Body of `/forget_wifi`. */
export interface ForgetWifiRequest {
  wpa_id: number;
}

/** Body of `/get_app_device_id`. */
export interface AppDeviceIdRequest {
  app_id: string;
}

/** Response of `/get_app_device_id`. */
export interface AppDeviceId {
  app_device_id: string;
  certificate: string;
  signed_data: string;
}

/** Response of `/offer`. */
export interface OfferToken {
  token: string;
}

/** Body of `/reboot`. */
export interface RebootRequest {
  params: string;
}

/** A supported locale. */
export interface LocaleInfo {
  display_string: string;
  locale: string;
}

/** A supported timezone. */
export interface TimezoneInfo {
  display_string: string;
  offset: number;
  timezone: string;
}

/** Body of `/test_internet_download_speed`. */
export interface SpeedTestRequest {
  url: string;
}

/** Response of `/test_internet_download_speed`. */
export interface SpeedTestResult {
  bytes_received: number;
  response_code: number;
  time_for_data_fetch: number;
  time_for_http_response: number;
}

/** Nested settings accepted by `/set_eureka_info`. */
export interface EurekaInfoSettings {
  control_notifications?: number;
}

/** Nested opt-in flags accepted by `/set_eureka_info`. */
export interface EurekaInfoOptIn {
  opencast?: boolean;
  preview_channel?: boolean;
  remote_ducking?: boolean;
  stats?: boolean;
}

/** Body of `/set_eureka_info`. */
export interface SetEurekaInfoRequest {
  name?: string;
  settings?: EurekaInfoSettings;
  opt_in?: EurekaInfoOptIn;
}

/** A single equalizer shelf. */
export interface EqualizerShelf {
  gain_db: number;
}

/** Body of `/user_eq/set_equalizer`. */
export interface EqualizerRequest {
  low_shelf?: EqualizerShelf;
  high_shelf?: EqualizerShelf;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://home.local:8443/setup";
const AUTH_HEADER = "cast-local-authorization-token";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Joins the configured base URL with an API path, rejecting anything that
 * could escape the configured origin (SSRF / protocol smuggling).
 */
export function buildUrl(baseUrl: string, path: string, query?: Record<string, string | number>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/")) {
    throw new Error(`API path must start with "/": ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof GoogleHomeApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Options accepted by {@link GoogleHomeClient.request}. */
export interface RequestOptions {
  query?: Record<string, string | number>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Typed client for the Google Home Local API. */
export class GoogleHomeClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: GoogleHomeClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, options);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof GoogleHomeApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, options: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (this.token !== undefined) {
      headers.set(AUTH_HEADER, rejectHeaderInjection(this.token));
    }
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new GoogleHomeApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private get<T>(path: string, query?: Record<string, string | number>): Promise<T> {
    return this.request<T>("GET", path, query ? { query } : {});
  }

  private post<T>(path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    return this.request<T>("POST", path, { body, headers });
  }

  // ---- static files ------------------------------------------------------

  /** All licenses of programs used by Home. */
  legalNotice(): Promise<string> {
    return this.get<string>("/NOTICE.html.gz");
  }

  /** Chromecast device icon; a redirect to a static image. */
  getChromecastIcon(): Promise<void> {
    return this.get<void>("/icon.png");
  }

  // ---- assistant ---------------------------------------------------------

  /** Controls Accessibility sounds. */
  accessibility(body: AccessibilityRequest = {}): Promise<AccessibilityState> {
    return this.post<AccessibilityState>("/assistant/a11y_mode", body);
  }

  /** Lists all active alarms and timers. */
  getAlarmsAndTimers(): Promise<AlarmsAndTimers> {
    return this.get<AlarmsAndTimers>("/assistant/alarms");
  }

  /** Deletes alarms and timers by id. */
  deleteAlarmsAndTimers(body: { ids: string[] }): Promise<SuccessResult> {
    return this.post<SuccessResult>("/assistant/alarms/delete", body);
  }

  /** Gets or sets the alarms and timers volume. */
  alarmVolume(body: AlarmVolumeRequest = {}): Promise<VolumeState> {
    return this.post<VolumeState>("/assistant/alarms/volume", body);
  }

  /** Checks the device ready status and optionally plays a welcome message. */
  checkReadyStatus(body: CheckReadyStatusRequest): Promise<ReadyStatus> {
    return this.post<ReadyStatus>("/assistant/check_ready_status", body);
  }

  /** Gets or sets the Do Not Disturb flag. */
  doNotDisturb(body: DoNotDisturbRequest = {}): Promise<NotificationState> {
    return this.post<NotificationState>("/assistant/notifications", body, { "Content-Type": "application/json" });
  }

  /** Gets or sets night mode options. */
  setNightModeParams(body: NightModeSettingsRequest = {}): Promise<NightModeState> {
    return this.post<NightModeState>("/assistant/set_night_mode_params", body);
  }

  // ---- bluetooth ---------------------------------------------------------

  /** Forgets a paired bluetooth device by MAC address. */
  forgetPairedDevice(body: BluetoothBondRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/bluetooth/bond", body);
  }

  /** Pairs with a bluetooth speaker by MAC address. */
  pairWithSpeaker(body: BluetoothConnectRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/bluetooth/connect", body);
  }

  /** Enables or disables bluetooth discoverability. */
  changeDiscoverability(body: BluetoothDiscoveryRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/bluetooth/discovery", body);
  }

  /** Lists all paired (bonded) bluetooth devices. */
  getPairedDevices(): Promise<BluetoothDevice[]> {
    return this.get<BluetoothDevice[]>("/bluetooth/get_bonded");
  }

  /** Starts scanning for nearby bluetooth devices. */
  scanForDevices(body: BluetoothScanRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/bluetooth/scan", body);
  }

  /** Returns the results of the last bluetooth scan. */
  getBluetoothScanResults(): Promise<BluetoothScanResult[]> {
    return this.get<BluetoothScanResult[]>("/bluetooth/scan_results");
  }

  /** Returns the bluetooth subsystem status. */
  getBluetoothStatus(): Promise<BluetoothStatus> {
    return this.get<BluetoothStatus>("/bluetooth/status");
  }

  // ---- wifi --------------------------------------------------------------

  /** Lists all saved Wi-Fi networks. */
  getConfiguredNetworks(): Promise<SavedNetwork[]> {
    return this.get<SavedNetwork[]>("/configured_networks");
  }

  /** Connects to a Wi-Fi network. */
  connectToWifiNetwork(body: WifiConnectRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/connect_wifi", body);
  }

  /** Forgets a saved Wi-Fi network by `wpa_id`. */
  forgetWifiNetwork(body: ForgetWifiRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/forget_wifi", body);
  }

  /** Returns the results of the last Wi-Fi scan. */
  getWifiScanResults(): Promise<WifiScanResult[]> {
    return this.get<WifiScanResult[]>("/scan_results");
  }

  /** Triggers a Wi-Fi scan. */
  scanForNetworks(): Promise<JsonObject> {
    return this.post<JsonObject>("/scan_wifi");
  }

  // ---- device info -------------------------------------------------------

  /** Returns most of the device information, filtered by `params`. */
  getEurekaInfo(query: EurekaInfoQuery): Promise<JsonObject> {
    return this.get<JsonObject>("/eureka_info", {
      params: query.params,
      options: query.options,
      nonce: query.nonce,
    });
  }

  /** Returns app device id, certificate and signed data. */
  getAppDeviceId(body: AppDeviceIdRequest): Promise<AppDeviceId> {
    return this.post<AppDeviceId>("/get_app_device_id", body);
  }

  /** Returns a fresh token used by the Home app to fetch offers. */
  getOffer(): Promise<OfferToken> {
    return this.get<OfferToken>("/offer");
  }

  /** Lists all supported locales. */
  getSupportedLocales(): Promise<LocaleInfo[]> {
    return this.get<LocaleInfo[]>("/supported_locales");
  }

  /** Lists all supported timezones. */
  getSupportedTimezones(): Promise<TimezoneInfo[]> {
    return this.get<TimezoneInfo[]>("/supported_timezones");
  }

  /** Measures internet download speed against a sample file URL. */
  testInternetDownloadSpeed(body: SpeedTestRequest): Promise<SpeedTestResult> {
    return this.post<SpeedTestResult>("/test_internet_download_speed", body);
  }

  // ---- device settings ---------------------------------------------------

  /** Reboots the device or triggers a factory reset. */
  reboot(body: RebootRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/reboot", body);
  }

  /** Sets custom values on a subset of eureka info fields. */
  setEurekaInfo(body: SetEurekaInfoRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/set_eureka_info", body);
  }

  /** Sets the equalizer shelf gains (bass and treble). */
  setEqualizerValues(body: EqualizerRequest): Promise<JsonObject> {
    return this.post<JsonObject>("/user_eq/set_equalizer", body);
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/NOTICE.html.gz", operationId: "LegalNotice" },
  { method: "POST", path: "/assistant/a11y_mode", operationId: "Accessibility" },
  { method: "GET", path: "/assistant/alarms", operationId: "GetAlarmsandTimers" },
  { method: "POST", path: "/assistant/alarms/delete", operationId: "DeleteAlarmsandTimers" },
  { method: "POST", path: "/assistant/alarms/volume", operationId: "AlarmVolume" },
  { method: "POST", path: "/assistant/check_ready_status", operationId: "CheckReadyStatus" },
  { method: "POST", path: "/assistant/notifications", operationId: "DoNotDisturb" },
  { method: "POST", path: "/assistant/set_night_mode_params", operationId: "NightModesettings" },
  { method: "POST", path: "/bluetooth/bond", operationId: "Forgetpaireddevice" },
  { method: "POST", path: "/bluetooth/connect", operationId: "PairwithSpeaker" },
  { method: "POST", path: "/bluetooth/discovery", operationId: "ChangeDiscoverability" },
  { method: "GET", path: "/bluetooth/get_bonded", operationId: "GetPairedDevices" },
  { method: "POST", path: "/bluetooth/scan", operationId: "Scanfordevices" },
  { method: "GET", path: "/bluetooth/scan_results", operationId: "GetScanResults" },
  { method: "GET", path: "/bluetooth/status", operationId: "Status" },
  { method: "GET", path: "/configured_networks", operationId: "GetSavedNetworks" },
  { method: "POST", path: "/connect_wifi", operationId: "ConnecttoWi-FiNetwork" },
  { method: "GET", path: "/eureka_info", operationId: "EurekaInfo" },
  { method: "POST", path: "/forget_wifi", operationId: "ForgetWi-FiNetwork" },
  { method: "POST", path: "/get_app_device_id", operationId: "AppDeviceID" },
  { method: "GET", path: "/icon.png", operationId: "ChromecastIcon" },
  { method: "GET", path: "/offer", operationId: "Offer" },
  { method: "POST", path: "/reboot", operationId: "RebootandFactoryReset" },
  { method: "GET", path: "/scan_results", operationId: "GetWi-FiScanResults" },
  { method: "POST", path: "/scan_wifi", operationId: "ScanforNetworks" },
  { method: "POST", path: "/set_eureka_info", operationId: "SetEurekaInfo" },
  { method: "GET", path: "/supported_locales", operationId: "Locales" },
  { method: "GET", path: "/supported_timezones", operationId: "Timezones" },
  { method: "POST", path: "/test_internet_download_speed", operationId: "TestInternetDownloadSpeed" },
  { method: "POST", path: "/user_eq/set_equalizer", operationId: "SetEqualizerValues" },
];
