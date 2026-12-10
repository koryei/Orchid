/**
 * Zero-dependency TypeScript SDK for the Azure IoT Central data plane
 * (`apisguru-apis-azure.com-iotcentral-preview-swagger`).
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
  { method: "GET", path: "/apiTokens", operationId: "ApiTokens_List" },
  { method: "DELETE", path: "/apiTokens/{token_id}", operationId: "ApiTokens_Remove" },
  { method: "GET", path: "/apiTokens/{token_id}", operationId: "ApiTokens_Get" },
  { method: "PUT", path: "/apiTokens/{token_id}", operationId: "ApiTokens_Set" },
  { method: "GET", path: "/continuousDataExports", operationId: "ContinuousDataExports_List" },
  { method: "DELETE", path: "/continuousDataExports/{export_id}", operationId: "ContinuousDataExports_Remove" },
  { method: "GET", path: "/continuousDataExports/{export_id}", operationId: "ContinuousDataExports_Get" },
  { method: "PUT", path: "/continuousDataExports/{export_id}", operationId: "ContinuousDataExports_Set" },
  { method: "GET", path: "/deviceTemplates", operationId: "DeviceTemplates_List" },
  { method: "DELETE", path: "/deviceTemplates/{device_template_id}", operationId: "DeviceTemplates_Remove" },
  { method: "GET", path: "/deviceTemplates/{device_template_id}", operationId: "DeviceTemplates_Get" },
  { method: "PUT", path: "/deviceTemplates/{device_template_id}", operationId: "DeviceTemplates_Set" },
  {
    method: "GET",
    path: "/deviceTemplates/{device_template_id}/devices",
    operationId: "DeviceTemplates_ListDevices",
  },
  {
    method: "GET",
    path: "/deviceTemplates/{device_template_id}/merged",
    operationId: "DeviceTemplates_GetMerged",
  },
  { method: "GET", path: "/devices", operationId: "Devices_List" },
  { method: "DELETE", path: "/devices/{device_id}", operationId: "Devices_Remove" },
  { method: "GET", path: "/devices/{device_id}", operationId: "Devices_Get" },
  { method: "PUT", path: "/devices/{device_id}", operationId: "Devices_Set" },
  { method: "GET", path: "/devices/{device_id}/cloudProperties", operationId: "Devices_GetCloudProperties" },
  {
    method: "PUT",
    path: "/devices/{device_id}/cloudProperties",
    operationId: "Devices_UpdateCloudProperties",
  },
  {
    method: "GET",
    path: "/devices/{device_id}/components/{component_name}/commands/{command_name}",
    operationId: "Devices_GetCommandHistory",
  },
  {
    method: "POST",
    path: "/devices/{device_id}/components/{component_name}/commands/{command_name}",
    operationId: "Devices_ExecuteCommand",
  },
  {
    method: "GET",
    path: "/devices/{device_id}/components/{component_name}/properties",
    operationId: "Devices_GetComponentProperties",
  },
  {
    method: "PUT",
    path: "/devices/{device_id}/components/{component_name}/properties",
    operationId: "Devices_UpdateComponentProperties",
  },
  {
    method: "GET",
    path: "/devices/{device_id}/components/{component_name}/telemetry/{telemetry_name}",
    operationId: "Devices_GetTelemetryValue",
  },
  { method: "GET", path: "/devices/{device_id}/credentials", operationId: "Devices_GetCredentials" },
  { method: "GET", path: "/devices/{device_id}/properties", operationId: "Devices_GetProperties" },
  { method: "PUT", path: "/devices/{device_id}/properties", operationId: "Devices_UpdateProperties" },
  { method: "GET", path: "/roles", operationId: "Roles_List" },
  { method: "GET", path: "/roles/{role_id}", operationId: "Roles_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object returned by the IoT Central data plane. */
export type JsonObject = Record<string, unknown>;

/** An API token granting a role to a caller. */
export interface ApiToken {
  readonly id?: string;
  readonly token?: string;
  readonly expiry?: string;
  readonly roles: readonly string[];
}

/** A page of API tokens. */
export interface ApiTokenCollection {
  readonly value: readonly ApiToken[];
}

/** Endpoint configuration of a continuous data export. */
export interface ExportEndpoint {
  readonly type: string;
  readonly connectionString: string;
  readonly name: string;
}

/** A continuous data export definition. */
export interface ContinuousDataExport {
  readonly id?: string;
  readonly displayName?: string;
  readonly enabled: boolean;
  readonly endpoint: ExportEndpoint;
  readonly etag?: string;
  readonly sources: readonly string[];
  readonly status?: string;
}

/** A page of continuous data exports. */
export interface ContinuousDataExportCollection {
  readonly value: readonly ContinuousDataExport[];
  readonly nextLink?: string;
}

/** A device registered in the application. */
export interface Device {
  readonly id?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly approved?: boolean;
  readonly etag?: string;
  readonly instanceOf: string;
  readonly provisioned?: boolean;
  readonly simulated?: boolean;
}

/** A page of devices. */
export interface DeviceCollection {
  readonly value: readonly Device[];
  readonly nextLink?: string;
}

/** A device template (capability model plus solution model). */
export interface DeviceTemplate {
  readonly id?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly types: readonly string[];
  readonly capabilityModel: JsonObject;
  readonly solutionModel?: JsonObject;
}

/** A page of device templates. */
export interface DeviceTemplateCollection {
  readonly value: readonly DeviceTemplate[];
  readonly nextLink?: string;
}

/** Command execution recorded for a device. */
export interface DeviceCommand {
  readonly id?: string;
  readonly request?: unknown;
  readonly response?: unknown;
  readonly responseCode?: number;
}

/** A page of device command executions. */
export interface DeviceCommandCollection {
  readonly value: readonly DeviceCommand[];
}

/** Cloud property values of a device. */
export type DeviceCloudProperties = Record<string, unknown>;

/** Property values of a device or component. */
export type DeviceProperties = Record<string, unknown>;

/** Symmetric key credential of a device. */
export interface SymmetricKey {
  readonly primaryKey: string;
  readonly secondaryKey: string;
}

/** Provisioning credentials of a device. */
export interface DeviceCredentials {
  readonly scopeId: string;
  readonly symmetricKey: SymmetricKey;
}

/** A single telemetry value. */
export interface Value {
  readonly value?: unknown;
}

/** A role available in the application. */
export interface Role {
  readonly id?: string;
  readonly displayName?: string;
}

/** A page of roles. */
export interface RoleCollection {
  readonly value: readonly Role[];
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

const DEFAULT_BASE_URL = "https://azure.local/api/preview";
const DEFAULT_API_VERSION = "preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_CACHED_URLS = 256;
const SLASH = 47;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/** Constructor options for {@link IotCentralClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters addressing a single API token. */
export interface ApiTokenParams extends CommonParams {
  /** Unique ID for the API token. */
  tokenId: string;
}

/** Parameters writing a single API token. */
export interface SetApiTokenParams extends ApiTokenParams {
  /** API token payload. */
  body: ApiToken;
}

/** Parameters addressing a single continuous data export. */
export interface ContinuousDataExportParams extends CommonParams {
  /** Unique ID for the continuous data export. */
  exportId: string;
}

/** Parameters writing a single continuous data export. */
export interface SetContinuousDataExportParams extends ContinuousDataExportParams {
  /** Export payload. */
  body: ContinuousDataExport;
}

/** Parameters addressing a single device template. */
export interface DeviceTemplateParams extends CommonParams {
  /** Unique ID of the device template. */
  deviceTemplateId: string;
}

/** Parameters writing a single device template. */
export interface SetDeviceTemplateParams extends DeviceTemplateParams {
  /** Device template payload. */
  body: DeviceTemplate;
}

/** Parameters addressing a single device. */
export interface DeviceParams extends CommonParams {
  /** Unique ID of the device. */
  deviceId: string;
}

/** Parameters writing a single device. */
export interface SetDeviceParams extends DeviceParams {
  /** Device payload. */
  body: Device;
}

/** Parameters updating device cloud properties. */
export interface UpdateCloudPropertiesParams extends DeviceParams {
  /** Cloud property values. */
  body: DeviceCloudProperties;
}

/** Parameters updating device properties. */
export interface UpdatePropertiesParams extends DeviceParams {
  /** Property values. */
  body: DeviceProperties;
}

/** Parameters addressing a component of a device. */
export interface DeviceComponentParams extends CommonParams {
  /** Unique ID of the device. */
  deviceId: string;
  /** Name of the device component. */
  componentName: string;
  /** Properties payload for `PUT`. */
  body?: DeviceProperties;
}

/** Parameters addressing a command of a device component. */
export interface DeviceCommandParams extends CommonParams {
  /** Unique ID of the device. */
  deviceId: string;
  /** Name of the device component. */
  componentName: string;
  /** Name of the device command. */
  commandName: string;
  /** Command payload for `POST`. */
  body?: DeviceCommand;
}

/** Parameters addressing telemetry of a device component. */
export interface DeviceTelemetryParams extends CommonParams {
  /** Unique ID of the device. */
  deviceId: string;
  /** Name of the device component. */
  componentName: string;
  /** Name of the device telemetry. */
  telemetryName: string;
}

/** Parameters addressing a role. */
export interface RoleParams extends CommonParams {
  /** Unique ID for the role. */
  roleId: string;
}

/** Immutable snapshot of a query object paired with its resolved URL. */
interface UrlCacheEntry {
  readonly keys: readonly string[];
  readonly values: readonly QueryValue[];
  readonly url: URL;
}

/** Allocation-free structural comparison of a query object against a snapshot. */
function sameQuery(
  keys: readonly string[],
  values: readonly QueryValue[],
  query: Record<string, QueryValue> | undefined
): boolean {
  if (query === undefined) {
    return keys.length === 0;
  }
  let index = 0;
  for (const name in query) {
    if (!Object.hasOwn(query, name)) {
      continue;
    }
    if (index >= keys.length || keys[index] !== name || values[index] !== query[name]) {
      return false;
    }
    index += 1;
  }
  return index === keys.length;
}

/**
 * Typed client for the Azure IoT Central data plane.
 *
 * @example
 * const client = new IotCentralClient({ accessToken: token });
 * const devices = await client.listDevices();
 */
export class IotCentralClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly base: string;
  private readonly urlCache: Map<string, UrlCacheEntry>;
  private baseOrigin: string | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    this.urlCache = new Map<string, UrlCacheEntry>();
    this.baseOrigin = null;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Repeated `(path, query)` pairs return a cached `URL` instance. The
   * returned object is shared and must be treated as read-only.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const cached = this.urlCache.get(path);
    if (cached !== undefined && sameQuery(cached.keys, cached.values, query)) {
      return cached.url;
    }
    const relative = path.charCodeAt(0) === SLASH ? path : `/${path}`;
    const url = new URL(`${this.base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (this.baseOrigin === null) {
      this.baseOrigin = new URL(this.base).origin;
    }
    if (url.origin !== this.baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const keys: string[] = [];
    const values: QueryValue[] = [];
    if (query !== undefined) {
      for (const name in query) {
        if (!Object.hasOwn(query, name)) {
          continue;
        }
        const value = query[name];
        keys.push(name);
        values.push(value);
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(name, String(value));
        }
      }
    }
    if (this.urlCache.size >= MAX_CACHED_URLS) {
      this.urlCache.clear();
    }
    this.urlCache.set(path, { keys, values, url });
    return url;
  }

  /** `GET /apiTokens` — get the list of API tokens in an application. */
  async listApiTokens(params: CommonParams = {}): Promise<ApiTokenCollection> {
    return this.json<ApiTokenCollection>("GET", "/apiTokens", params);
  }

  /** `DELETE /apiTokens/{token_id}` — delete an API token. */
  async removeApiToken(params: ApiTokenParams): Promise<void> {
    await this.send("DELETE", `/apiTokens/${segment(params.tokenId, "token_id")}`, params, undefined);
  }

  /** `GET /apiTokens/{token_id}` — get an API token by ID. */
  async getApiToken(params: ApiTokenParams): Promise<ApiToken> {
    return this.json<ApiToken>("GET", `/apiTokens/${segment(params.tokenId, "token_id")}`, params);
  }

  /** `PUT /apiTokens/{token_id}` — create a new API token. */
  async setApiToken(params: SetApiTokenParams): Promise<ApiToken> {
    return this.json<ApiToken>(
      "PUT",
      `/apiTokens/${segment(params.tokenId, "token_id")}`,
      params,
      params.body
    );
  }

  /** `GET /continuousDataExports` — list continuous data exports. */
  async listContinuousDataExports(
    params: CommonParams = {}
  ): Promise<ContinuousDataExportCollection> {
    return this.json<ContinuousDataExportCollection>("GET", "/continuousDataExports", params);
  }

  /** `DELETE /continuousDataExports/{export_id}` — delete a continuous data export. */
  async removeContinuousDataExport(params: ContinuousDataExportParams): Promise<void> {
    await this.send(
      "DELETE",
      `/continuousDataExports/${segment(params.exportId, "export_id")}`,
      params,
      undefined
    );
  }

  /** `GET /continuousDataExports/{export_id}` — get a continuous data export. */
  async getContinuousDataExport(params: ContinuousDataExportParams): Promise<ContinuousDataExport> {
    return this.json<ContinuousDataExport>(
      "GET",
      `/continuousDataExports/${segment(params.exportId, "export_id")}`,
      params
    );
  }

  /** `PUT /continuousDataExports/{export_id}` — create or update an export. */
  async setContinuousDataExport(
    params: SetContinuousDataExportParams
  ): Promise<ContinuousDataExport> {
    return this.json<ContinuousDataExport>(
      "PUT",
      `/continuousDataExports/${segment(params.exportId, "export_id")}`,
      params,
      params.body
    );
  }

  /** `GET /deviceTemplates` — list device templates. */
  async listDeviceTemplates(params: CommonParams = {}): Promise<DeviceTemplateCollection> {
    return this.json<DeviceTemplateCollection>("GET", "/deviceTemplates", params);
  }

  /** `DELETE /deviceTemplates/{device_template_id}` — delete a device template. */
  async removeDeviceTemplate(params: DeviceTemplateParams): Promise<void> {
    await this.send(
      "DELETE",
      `/deviceTemplates/${segment(params.deviceTemplateId, "device_template_id")}`,
      params,
      undefined
    );
  }

  /** `GET /deviceTemplates/{device_template_id}` — get a device template. */
  async getDeviceTemplate(params: DeviceTemplateParams): Promise<DeviceTemplate> {
    return this.json<DeviceTemplate>(
      "GET",
      `/deviceTemplates/${segment(params.deviceTemplateId, "device_template_id")}`,
      params
    );
  }

  /** `PUT /deviceTemplates/{device_template_id}` — create or update a template. */
  async setDeviceTemplate(params: SetDeviceTemplateParams): Promise<DeviceTemplate> {
    return this.json<DeviceTemplate>(
      "PUT",
      `/deviceTemplates/${segment(params.deviceTemplateId, "device_template_id")}`,
      params,
      params.body
    );
  }

  /** `GET /deviceTemplates/{device_template_id}/devices` — list template devices. */
  async listDeviceTemplateDevices(params: DeviceTemplateParams): Promise<DeviceCollection> {
    return this.json<DeviceCollection>(
      "GET",
      `/deviceTemplates/${segment(params.deviceTemplateId, "device_template_id")}/devices`,
      params
    );
  }

  /** `GET /deviceTemplates/{device_template_id}/merged` — get a merged template. */
  async getMergedDeviceTemplate(params: DeviceTemplateParams): Promise<DeviceTemplate> {
    return this.json<DeviceTemplate>(
      "GET",
      `/deviceTemplates/${segment(params.deviceTemplateId, "device_template_id")}/merged`,
      params
    );
  }

  /** `GET /devices` — list devices. */
  async listDevices(params: CommonParams = {}): Promise<DeviceCollection> {
    return this.json<DeviceCollection>("GET", "/devices", params);
  }

  /** `DELETE /devices/{device_id}` — delete a device. */
  async removeDevice(params: DeviceParams): Promise<void> {
    await this.send("DELETE", `/devices/${segment(params.deviceId, "device_id")}`, params, undefined);
  }

  /** `GET /devices/{device_id}` — get a device by ID. */
  async getDevice(params: DeviceParams): Promise<Device> {
    return this.json<Device>("GET", `/devices/${segment(params.deviceId, "device_id")}`, params);
  }

  /** `PUT /devices/{device_id}` — create or update a device. */
  async setDevice(params: SetDeviceParams): Promise<Device> {
    return this.json<Device>(
      "PUT",
      `/devices/${segment(params.deviceId, "device_id")}`,
      params,
      params.body
    );
  }

  /** `GET /devices/{device_id}/cloudProperties` — get cloud properties. */
  async getDeviceCloudProperties(params: DeviceParams): Promise<DeviceCloudProperties> {
    return this.json<DeviceCloudProperties>(
      "GET",
      `/devices/${segment(params.deviceId, "device_id")}/cloudProperties`,
      params
    );
  }

  /** `PUT /devices/{device_id}/cloudProperties` — update cloud properties. */
  async updateDeviceCloudProperties(
    params: UpdateCloudPropertiesParams
  ): Promise<DeviceCloudProperties> {
    return this.json<DeviceCloudProperties>(
      "PUT",
      `/devices/${segment(params.deviceId, "device_id")}/cloudProperties`,
      params,
      params.body
    );
  }

  /** `GET /devices/{device_id}/components/{component_name}/commands/{command_name}`. */
  async getDeviceCommandHistory(params: DeviceCommandParams): Promise<DeviceCommandCollection> {
    return this.json<DeviceCommandCollection>("GET", this.commandPath(params), params);
  }

  /** `POST /devices/{device_id}/components/{component_name}/commands/{command_name}`. */
  async executeDeviceCommand(params: DeviceCommandParams): Promise<DeviceCommand> {
    return this.json<DeviceCommand>("POST", this.commandPath(params), params, params.body);
  }

  /** `GET /devices/{device_id}/components/{component_name}/properties`. */
  async getDeviceComponentProperties(params: DeviceComponentParams): Promise<DeviceProperties> {
    return this.json<DeviceProperties>("GET", `${this.componentBase(params)}/properties`, params);
  }

  /** `PUT /devices/{device_id}/components/{component_name}/properties`. */
  async updateDeviceComponentProperties(params: DeviceComponentParams): Promise<DeviceProperties> {
    return this.json<DeviceProperties>(
      "PUT",
      `${this.componentBase(params)}/properties`,
      params,
      params.body
    );
  }

  /** `GET /devices/{device_id}/components/{component_name}/telemetry/{telemetry_name}`. */
  async getDeviceTelemetryValue(params: DeviceTelemetryParams): Promise<Value> {
    const path = `${this.componentBase(params)}/telemetry/${segment(params.telemetryName, "telemetry_name")}`;
    return this.json<Value>("GET", path, params);
  }

  /** `GET /devices/{device_id}/credentials` — get device credentials. */
  async getDeviceCredentials(params: DeviceParams): Promise<DeviceCredentials> {
    return this.json<DeviceCredentials>(
      "GET",
      `/devices/${segment(params.deviceId, "device_id")}/credentials`,
      params
    );
  }

  /** `GET /devices/{device_id}/properties` — get device properties. */
  async getDeviceProperties(params: DeviceParams): Promise<DeviceProperties> {
    return this.json<DeviceProperties>(
      "GET",
      `/devices/${segment(params.deviceId, "device_id")}/properties`,
      params
    );
  }

  /** `PUT /devices/{device_id}/properties` — update device properties. */
  async updateDeviceProperties(params: UpdatePropertiesParams): Promise<DeviceProperties> {
    return this.json<DeviceProperties>(
      "PUT",
      `/devices/${segment(params.deviceId, "device_id")}/properties`,
      params,
      params.body
    );
  }

  /** `GET /roles` — list roles. */
  async listRoles(params: CommonParams = {}): Promise<RoleCollection> {
    return this.json<RoleCollection>("GET", "/roles", params);
  }

  /** `GET /roles/{role_id}` — get a role by ID. */
  async getRole(params: RoleParams): Promise<Role> {
    return this.json<Role>("GET", `/roles/${segment(params.roleId, "role_id")}`, params);
  }

  private commandPath(params: DeviceCommandParams): string {
    return `${this.componentBase(params)}/commands/${segment(params.commandName, "command_name")}`;
  }

  private componentBase(params: { deviceId: string; componentName: string }): string {
    const device = segment(params.deviceId, "device_id");
    const component = segment(params.componentName, "component_name");
    return `/devices/${device}/components/${component}`;
  }

  private async json<T>(
    method: string,
    path: string,
    params: CommonParams,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, params, body);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    params: CommonParams,
    body: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new IotCentralClient(options)`. */
export function createClient(options: ClientOptions = {}): IotCentralClient {
  return new IotCentralClient(options);
}
