/**
 * Zero-dependency TypeScript SDK for the Google Cloud IoT API v1
 * (`apisguru-apis-googleapis.com-cloudiot-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "cloudiot.projects.locations.registries.devices.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudiot.projects.locations.registries.devices.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "cloudiot.projects.locations.registries.devices.patch" },
  { method: "GET", path: "/v1/{name}/configVersions", operationId: "cloudiot.projects.locations.registries.devices.configVersions.list" },
  { method: "GET", path: "/v1/{name}/states", operationId: "cloudiot.projects.locations.registries.devices.states.list" },
  { method: "POST", path: "/v1/{name}:modifyCloudToDeviceConfig", operationId: "cloudiot.projects.locations.registries.devices.modifyCloudToDeviceConfig" },
  { method: "POST", path: "/v1/{name}:sendCommandToDevice", operationId: "cloudiot.projects.locations.registries.devices.sendCommandToDevice" },
  { method: "GET", path: "/v1/{parent}/devices", operationId: "cloudiot.projects.locations.registries.groups.devices.list" },
  { method: "POST", path: "/v1/{parent}/devices", operationId: "cloudiot.projects.locations.registries.devices.create" },
  { method: "GET", path: "/v1/{parent}/registries", operationId: "cloudiot.projects.locations.registries.list" },
  { method: "POST", path: "/v1/{parent}/registries", operationId: "cloudiot.projects.locations.registries.create" },
  { method: "POST", path: "/v1/{parent}:bindDeviceToGateway", operationId: "cloudiot.projects.locations.registries.bindDeviceToGateway" },
  { method: "POST", path: "/v1/{parent}:unbindDeviceFromGateway", operationId: "cloudiot.projects.locations.registries.unbindDeviceFromGateway" },
  { method: "POST", path: "/v1/{resource}:getIamPolicy", operationId: "cloudiot.projects.locations.registries.groups.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "cloudiot.projects.locations.registries.groups.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "cloudiot.projects.locations.registries.groups.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link CloudIotClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as the `access_token` query parameter. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://cloudiot.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Encodes a resource path parameter segment by segment so that the
 * hierarchical `/` separators of Google resource names survive while
 * reserved characters are escaped and traversal segments are rejected.
 */
function encodePathParam(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return value
    .split("/")
    .map((segment): string => {
      if (segment === "..") {
        throw new Error("Path traversal blocked in path parameter");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/** Parameters shared by every Google API request. */
export interface StandardParams {
  /** V1 error format ("1" or "2"). */
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Parameters accepted by `GET /v1/{name}` (device get). */
export interface DeviceGetParams extends StandardParams {
  name: string;
  fieldMask?: string;
}

/** Parameters accepted by `DELETE /v1/{name}` (device delete). */
export interface DeviceDeleteParams extends StandardParams {
  name: string;
}

/** Parameters accepted by `PATCH /v1/{name}` (device patch). */
export interface DevicePatchParams extends StandardParams {
  name: string;
  updateMask?: string;
  body?: JsonObject;
}

/** Parameters accepted by `GET /v1/{name}/configVersions`. */
export interface ConfigVersionsListParams extends StandardParams {
  name: string;
  numVersions?: number;
}

/** Parameters accepted by `GET /v1/{name}/states`. */
export interface StatesListParams extends StandardParams {
  name: string;
  numStates?: number;
}

/** Parameters accepted by `POST /v1/{name}:modifyCloudToDeviceConfig`. */
export interface ModifyCloudToDeviceConfigParams extends StandardParams {
  name: string;
  body?: JsonObject;
}

/** Parameters accepted by `POST /v1/{name}:sendCommandToDevice`. */
export interface SendCommandToDeviceParams extends StandardParams {
  name: string;
  body?: JsonObject;
}

/** Parameters accepted by `GET /v1/{parent}/devices` (list devices). */
export interface DevicesListParams extends StandardParams {
  parent: string;
  deviceIds?: readonly string[];
  deviceNumIds?: readonly string[];
  fieldMask?: string;
  associationsDeviceId?: string;
  associationsGatewayId?: string;
  gatewayType?: "GATEWAY_TYPE_UNSPECIFIED" | "GATEWAY" | "NON_GATEWAY";
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `POST /v1/{parent}/devices` (create device). */
export interface DeviceCreateParams extends StandardParams {
  parent: string;
  body?: JsonObject;
}

/** Parameters accepted by `GET /v1/{parent}/registries`. */
export interface RegistriesListParams extends StandardParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `POST /v1/{parent}/registries`. */
export interface RegistryCreateParams extends StandardParams {
  parent: string;
  body?: JsonObject;
}

/** Parameters accepted by the gateway binding endpoints. */
export interface GatewayBindingParams extends StandardParams {
  parent: string;
  body?: JsonObject;
}

/** Parameters accepted by the IAM endpoints. */
export interface IamParams extends StandardParams {
  resource: string;
  body?: JsonObject;
}

/**
 * Typed client for the Google Cloud IoT API v1.
 *
 * @example
 * const client = new CloudIotClient({ accessToken: process.env.TOKEN });
 * const device = await client.devicesGet({ name: "projects/p/locations/l/registries/r/devices/d" });
 */
export class CloudIotClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** `DELETE /v1/{name}` — deletes a device. */
  async devicesDelete(params: DeviceDeleteParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name: params.name }, this.standardQuery(params), undefined, options);
  }

  /** `GET /v1/{name}` — gets details about a device. */
  async devicesGet(params: DeviceGetParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}",
      { name: params.name },
      { ...this.standardQuery(params), fieldMask: params.fieldMask },
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — updates a device. */
  async devicesPatch(params: DevicePatchParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/v1/{name}",
      { name: params.name },
      { ...this.standardQuery(params), updateMask: params.updateMask },
      params.body,
      options
    );
  }

  /** `GET /v1/{name}/configVersions` — lists the last few device config versions. */
  async configVersionsList(params: ConfigVersionsListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}/configVersions",
      { name: params.name },
      { ...this.standardQuery(params), numVersions: params.numVersions },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/states` — lists the last few device states. */
  async statesList(params: StatesListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{name}/states",
      { name: params.name },
      { ...this.standardQuery(params), numStates: params.numStates },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:modifyCloudToDeviceConfig` — updates the device configuration. */
  async modifyCloudToDeviceConfig(
    params: ModifyCloudToDeviceConfigParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{name}:modifyCloudToDeviceConfig",
      { name: params.name },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:sendCommandToDevice` — sends a command to a device. */
  async sendCommandToDevice(params: SendCommandToDeviceParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{name}:sendCommandToDevice",
      { name: params.name },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/devices` — lists devices in a device registry. */
  async devicesList(params: DevicesListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/devices",
      { parent: params.parent },
      {
        ...this.standardQuery(params),
        deviceIds: params.deviceIds,
        deviceNumIds: params.deviceNumIds,
        fieldMask: params.fieldMask,
        "gatewayListOptions.associationsDeviceId": params.associationsDeviceId,
        "gatewayListOptions.associationsGatewayId": params.associationsGatewayId,
        "gatewayListOptions.gatewayType": params.gatewayType,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/devices` — creates a device in a device registry. */
  async devicesCreate(params: DeviceCreateParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/devices",
      { parent: params.parent },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/registries` — lists device registries. */
  async registriesList(params: RegistriesListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/registries",
      { parent: params.parent },
      { ...this.standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/registries` — creates a device registry. */
  async registriesCreate(params: RegistryCreateParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/registries",
      { parent: params.parent },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}:bindDeviceToGateway` — associates a device with a gateway. */
  async bindDeviceToGateway(params: GatewayBindingParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}:bindDeviceToGateway",
      { parent: params.parent },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}:unbindDeviceFromGateway` — removes a device/gateway association. */
  async unbindDeviceFromGateway(params: GatewayBindingParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}:unbindDeviceFromGateway",
      { parent: params.parent },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{resource}:getIamPolicy` — gets the IAM policy of a resource. */
  async getIamPolicy(params: IamParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{resource}:getIamPolicy",
      { resource: params.resource },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — replaces the IAM policy of a resource. */
  async setIamPolicy(params: IamParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource: params.resource },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns the caller's permissions on a resource. */
  async testIamPermissions(params: IamParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource: params.resource },
      this.standardQuery(params),
      params.body,
      options
    );
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(template: string, pathParams: Record<string, string>, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${fillPath(template, pathParams)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  private standardQuery(params: StandardParams): Record<string, QueryValue> {
    return {
      "$.xgafv": params.dollarXgafv,
      access_token: params.accessToken ?? this.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      upload_protocol: params.uploadProtocol,
      uploadType: params.uploadType,
    };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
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
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CloudIotClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudIotClient {
  return new CloudIotClient(options);
}
