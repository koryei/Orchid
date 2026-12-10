/**
 * Zero-dependency TypeScript SDK for the Twilio Microvisor REST API (v1, 1.55.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-twilio.com-twilio_microvisor_v1-1.55.0-openapi.json`.
 */
import type {
  AccountConfig,
  AccountConfigList,
  AccountSecret,
  AccountSecretList,
  App,
  AppList,
  AppManifest,
  CreateAccountConfigForm,
  CreateAccountSecretForm,
  CreateDeviceConfigForm,
  CreateDeviceSecretForm,
  Device,
  DeviceConfig,
  DeviceConfigList,
  DeviceList,
  DeviceSecret,
  DeviceSecretList,
  PageQuery,
  UpdateAccountConfigForm,
  UpdateAccountSecretForm,
  UpdateDeviceConfigForm,
  UpdateDeviceForm,
  UpdateDeviceSecretForm,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Credentials used for HTTP Basic authentication. */
export interface BasicCredentials {
  username: string;
  password: string;
}

/** Configuration for {@link MicrovisorClient}. */
export interface MicrovisorClientOptions {
  /** API root, defaults to `https://microvisor.twilio.com`. */
  baseUrl?: string;
  /** Static credentials. Prefer {@link MicrovisorClientOptions.getCredentials} for rotating tokens. */
  credentials?: BasicCredentials;
  /** Async credential supplier, invoked before every request. */
  getCredentials?: () => Promise<BasicCredentials | undefined> | BasicCredentials | undefined;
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

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class MicrovisorApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MicrovisorApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://microvisor.twilio.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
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
  if (err instanceof MicrovisorApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodeForm(fields: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function pageQuery(query: PageQuery = {}): Record<string, string | number | undefined> {
  return { PageSize: query.PageSize, Page: query.Page, PageToken: query.PageToken };
}

/** Typed client for the Twilio Microvisor REST API. */
export class MicrovisorClient {
  readonly baseUrl: string;
  private readonly credentials?: BasicCredentials;
  private readonly getCredentials?: () => Promise<BasicCredentials | undefined> | BasicCredentials | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: MicrovisorClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.credentials = options.credentials;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof MicrovisorApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const creds = this.credentials ?? (this.getCredentials ? await this.getCredentials() : undefined);
    if (creds) {
      headers.set("Authorization", rejectHeaderInjection(`Basic ${base64(`${creds.username}:${creds.password}`)}`));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        payload = opts.body;
      } else {
        payload = opts.body as BodyInit;
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new MicrovisorApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- apps ---------------------------------------------------------------

  /** `GET /v1/Apps` - Retrieve a list of all Apps for an Account. */
  listApp(query?: PageQuery): Promise<AppList> {
    return this.request<AppList>("GET", "/v1/Apps", { query: pageQuery(query) });
  }

  /** `GET /v1/Apps/{AppSid}/Manifest` - Retrieve the Manifest for an App. */
  fetchAppManifest(appSid: string): Promise<AppManifest> {
    return this.request<AppManifest>("GET", "/v1/Apps/{AppSid}/Manifest", { pathParams: { AppSid: appSid } });
  }

  /** `DELETE /v1/Apps/{Sid}` - Delete a specific App. */
  async deleteApp(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Apps/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/Apps/{Sid}` - Fetch a specific App. */
  fetchApp(sid: string): Promise<App> {
    return this.request<App>("GET", "/v1/Apps/{Sid}", { pathParams: { Sid: sid } });
  }

  // ---- account configs ----------------------------------------------------

  /** `GET /v1/Configs` - Retrieve a list of all Configs for an Account. */
  listAccountConfig(query?: PageQuery): Promise<AccountConfigList> {
    return this.request<AccountConfigList>("GET", "/v1/Configs", { query: pageQuery(query) });
  }

  /** `POST /v1/Configs` - Create a config for an Account. */
  createAccountConfig(form: CreateAccountConfigForm): Promise<AccountConfig> {
    return this.request<AccountConfig>("POST", "/v1/Configs", { body: encodeForm({ Key: form.Key, Value: form.Value }) });
  }

  /** `DELETE /v1/Configs/{Key}` - Delete a config for an Account. */
  async deleteAccountConfig(key: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Configs/{Key}", { pathParams: { Key: key } });
  }

  /** `GET /v1/Configs/{Key}` - Retrieve a Config for an Account. */
  fetchAccountConfig(key: string): Promise<AccountConfig> {
    return this.request<AccountConfig>("GET", "/v1/Configs/{Key}", { pathParams: { Key: key } });
  }

  /** `POST /v1/Configs/{Key}` - Update a config for an Account. */
  updateAccountConfig(key: string, form: UpdateAccountConfigForm): Promise<AccountConfig> {
    return this.request<AccountConfig>("POST", "/v1/Configs/{Key}", {
      pathParams: { Key: key },
      body: encodeForm({ Value: form.Value }),
    });
  }

  // ---- devices ------------------------------------------------------------

  /** `GET /v1/Devices` - Retrieve a list of all Devices registered with the Account. */
  listDevice(query?: PageQuery): Promise<DeviceList> {
    return this.request<DeviceList>("GET", "/v1/Devices", { query: pageQuery(query) });
  }

  /** `GET /v1/Devices/{Sid}` - Fetch a specific Device. */
  fetchDevice(sid: string): Promise<Device> {
    return this.request<Device>("GET", "/v1/Devices/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v1/Devices/{Sid}` - Update a specific Device. */
  updateDevice(sid: string, form: UpdateDeviceForm = {}): Promise<Device> {
    return this.request<Device>("POST", "/v1/Devices/{Sid}", {
      pathParams: { Sid: sid },
      body: encodeForm({
        LoggingEnabled: form.LoggingEnabled,
        RestartApp: form.RestartApp,
        TargetApp: form.TargetApp,
        UniqueName: form.UniqueName,
      }),
    });
  }

  // ---- device configs -----------------------------------------------------

  /** `GET /v1/Devices/{DeviceSid}/Configs` - Retrieve a list of all Configs for a Device. */
  listDeviceConfig(deviceSid: string, query?: PageQuery): Promise<DeviceConfigList> {
    return this.request<DeviceConfigList>("GET", "/v1/Devices/{DeviceSid}/Configs", {
      pathParams: { DeviceSid: deviceSid },
      query: pageQuery(query),
    });
  }

  /** `POST /v1/Devices/{DeviceSid}/Configs` - Create a config for a Microvisor Device. */
  createDeviceConfig(deviceSid: string, form: CreateDeviceConfigForm): Promise<DeviceConfig> {
    return this.request<DeviceConfig>("POST", "/v1/Devices/{DeviceSid}/Configs", {
      pathParams: { DeviceSid: deviceSid },
      body: encodeForm({ Key: form.Key, Value: form.Value }),
    });
  }

  /** `DELETE /v1/Devices/{DeviceSid}/Configs/{Key}` - Delete a config for a Microvisor Device. */
  async deleteDeviceConfig(deviceSid: string, key: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Devices/{DeviceSid}/Configs/{Key}", {
      pathParams: { DeviceSid: deviceSid, Key: key },
    });
  }

  /** `GET /v1/Devices/{DeviceSid}/Configs/{Key}` - Retrieve a Config for a Device. */
  fetchDeviceConfig(deviceSid: string, key: string): Promise<DeviceConfig> {
    return this.request<DeviceConfig>("GET", "/v1/Devices/{DeviceSid}/Configs/{Key}", {
      pathParams: { DeviceSid: deviceSid, Key: key },
    });
  }

  /** `POST /v1/Devices/{DeviceSid}/Configs/{Key}` - Update a config for a Microvisor Device. */
  updateDeviceConfig(deviceSid: string, key: string, form: UpdateDeviceConfigForm): Promise<DeviceConfig> {
    return this.request<DeviceConfig>("POST", "/v1/Devices/{DeviceSid}/Configs/{Key}", {
      pathParams: { DeviceSid: deviceSid, Key: key },
      body: encodeForm({ Value: form.Value }),
    });
  }

  // ---- device secrets -----------------------------------------------------

  /** `GET /v1/Devices/{DeviceSid}/Secrets` - Retrieve a list of all Secrets for a Device. */
  listDeviceSecret(deviceSid: string, query?: PageQuery): Promise<DeviceSecretList> {
    return this.request<DeviceSecretList>("GET", "/v1/Devices/{DeviceSid}/Secrets", {
      pathParams: { DeviceSid: deviceSid },
      query: pageQuery(query),
    });
  }

  /** `POST /v1/Devices/{DeviceSid}/Secrets` - Create a secret for a Microvisor Device. */
  createDeviceSecret(deviceSid: string, form: CreateDeviceSecretForm): Promise<DeviceSecret> {
    return this.request<DeviceSecret>("POST", "/v1/Devices/{DeviceSid}/Secrets", {
      pathParams: { DeviceSid: deviceSid },
      body: encodeForm({ Key: form.Key, Value: form.Value }),
    });
  }

  /** `DELETE /v1/Devices/{DeviceSid}/Secrets/{Key}` - Delete a secret for a Microvisor Device. */
  async deleteDeviceSecret(deviceSid: string, key: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Devices/{DeviceSid}/Secrets/{Key}", {
      pathParams: { DeviceSid: deviceSid, Key: key },
    });
  }

  /** `GET /v1/Devices/{DeviceSid}/Secrets/{Key}` - Retrieve a Secret for a Device. */
  fetchDeviceSecret(deviceSid: string, key: string): Promise<DeviceSecret> {
    return this.request<DeviceSecret>("GET", "/v1/Devices/{DeviceSid}/Secrets/{Key}", {
      pathParams: { DeviceSid: deviceSid, Key: key },
    });
  }

  /** `POST /v1/Devices/{DeviceSid}/Secrets/{Key}` - Update a secret for a Microvisor Device. */
  updateDeviceSecret(deviceSid: string, key: string, form: UpdateDeviceSecretForm): Promise<DeviceSecret> {
    return this.request<DeviceSecret>("POST", "/v1/Devices/{DeviceSid}/Secrets/{Key}", {
      pathParams: { DeviceSid: deviceSid, Key: key },
      body: encodeForm({ Value: form.Value }),
    });
  }

  // ---- account secrets ----------------------------------------------------

  /** `GET /v1/Secrets` - Retrieve a list of all Secrets for an Account. */
  listAccountSecret(query?: PageQuery): Promise<AccountSecretList> {
    return this.request<AccountSecretList>("GET", "/v1/Secrets", { query: pageQuery(query) });
  }

  /** `POST /v1/Secrets` - Create a secret for an Account. */
  createAccountSecret(form: CreateAccountSecretForm): Promise<AccountSecret> {
    return this.request<AccountSecret>("POST", "/v1/Secrets", {
      body: encodeForm({ Key: form.Key, Value: form.Value }),
    });
  }

  /** `DELETE /v1/Secrets/{Key}` - Delete a secret for an Account. */
  async deleteAccountSecret(key: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Secrets/{Key}", { pathParams: { Key: key } });
  }

  /** `GET /v1/Secrets/{Key}` - Retrieve a Secret for an Account. */
  fetchAccountSecret(key: string): Promise<AccountSecret> {
    return this.request<AccountSecret>("GET", "/v1/Secrets/{Key}", { pathParams: { Key: key } });
  }

  /** `POST /v1/Secrets/{Key}` - Update a secret for an Account. */
  updateAccountSecret(key: string, form: UpdateAccountSecretForm): Promise<AccountSecret> {
    return this.request<AccountSecret>("POST", "/v1/Secrets/{Key}", {
      pathParams: { Key: key },
      body: encodeForm({ Value: form.Value }),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/Apps", operationId: "ListApp" },
  { method: "GET", path: "/v1/Apps/{AppSid}/Manifest", operationId: "FetchAppManifest" },
  { method: "DELETE", path: "/v1/Apps/{Sid}", operationId: "DeleteApp" },
  { method: "GET", path: "/v1/Apps/{Sid}", operationId: "FetchApp" },
  { method: "GET", path: "/v1/Configs", operationId: "ListAccountConfig" },
  { method: "POST", path: "/v1/Configs", operationId: "CreateAccountConfig" },
  { method: "DELETE", path: "/v1/Configs/{Key}", operationId: "DeleteAccountConfig" },
  { method: "GET", path: "/v1/Configs/{Key}", operationId: "FetchAccountConfig" },
  { method: "POST", path: "/v1/Configs/{Key}", operationId: "UpdateAccountConfig" },
  { method: "GET", path: "/v1/Devices", operationId: "ListDevice" },
  { method: "GET", path: "/v1/Devices/{DeviceSid}/Configs", operationId: "ListDeviceConfig" },
  { method: "POST", path: "/v1/Devices/{DeviceSid}/Configs", operationId: "CreateDeviceConfig" },
  { method: "DELETE", path: "/v1/Devices/{DeviceSid}/Configs/{Key}", operationId: "DeleteDeviceConfig" },
  { method: "GET", path: "/v1/Devices/{DeviceSid}/Configs/{Key}", operationId: "FetchDeviceConfig" },
  { method: "POST", path: "/v1/Devices/{DeviceSid}/Configs/{Key}", operationId: "UpdateDeviceConfig" },
  { method: "GET", path: "/v1/Devices/{DeviceSid}/Secrets", operationId: "ListDeviceSecret" },
  { method: "POST", path: "/v1/Devices/{DeviceSid}/Secrets", operationId: "CreateDeviceSecret" },
  { method: "DELETE", path: "/v1/Devices/{DeviceSid}/Secrets/{Key}", operationId: "DeleteDeviceSecret" },
  { method: "GET", path: "/v1/Devices/{DeviceSid}/Secrets/{Key}", operationId: "FetchDeviceSecret" },
  { method: "POST", path: "/v1/Devices/{DeviceSid}/Secrets/{Key}", operationId: "UpdateDeviceSecret" },
  { method: "GET", path: "/v1/Devices/{Sid}", operationId: "FetchDevice" },
  { method: "POST", path: "/v1/Devices/{Sid}", operationId: "UpdateDevice" },
  { method: "GET", path: "/v1/Secrets", operationId: "ListAccountSecret" },
  { method: "POST", path: "/v1/Secrets", operationId: "CreateAccountSecret" },
  { method: "DELETE", path: "/v1/Secrets/{Key}", operationId: "DeleteAccountSecret" },
  { method: "GET", path: "/v1/Secrets/{Key}", operationId: "FetchAccountSecret" },
  { method: "POST", path: "/v1/Secrets/{Key}", operationId: "UpdateAccountSecret" },
];
