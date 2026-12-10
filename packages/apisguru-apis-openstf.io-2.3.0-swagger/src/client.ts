/**
 * Zero-dependency TypeScript SDK for the Smartphone Test Farm (STF) API
 * (`apisguru-apis-openstf.io-2.3.0-swagger`).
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
  { method: "GET", path: "/devices", operationId: "getDevices" },
  { method: "GET", path: "/devices/{serial}", operationId: "getDeviceBySerial" },
  { method: "GET", path: "/user", operationId: "getUser" },
  { method: "GET", path: "/user/accessTokens", operationId: "getUserAccessTokens" },
  { method: "GET", path: "/user/devices", operationId: "getUserDevices" },
  { method: "POST", path: "/user/devices", operationId: "addUserDevice" },
  { method: "DELETE", path: "/user/devices/{serial}", operationId: "deleteUserDeviceBySerial" },
  { method: "GET", path: "/user/devices/{serial}", operationId: "getUserDeviceBySerial" },
  {
    method: "DELETE",
    path: "/user/devices/{serial}/remoteConnect",
    operationId: "remoteDisconnectUserDeviceBySerial",
  },
  {
    method: "POST",
    path: "/user/devices/{serial}/remoteConnect",
    operationId: "remoteConnectUserDeviceBySerial",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Payload accepted by `POST /user/devices`. */
export interface AddUserDevicePayload {
  /** Device serial. */
  serial: string;
  /** Device timeout in ms; idle devices are disconnected after this period. */
  timeout?: number;
}

/** Response of `POST /user/devices/{serial}/remoteConnect`. */
export interface RemoteConnectUserDeviceResponse {
  remoteConnectUrl: string;
  serial: string;
}

/** Response of `GET /user/accessTokens`. */
export interface AccessTokensResponse {
  tokens: string[];
}

/** Response of `GET /devices` and `GET /user/devices`. */
export interface DeviceListResponse {
  devices: Record<string, unknown>[];
}

/** Response of `GET /devices/{serial}` and `GET /user/devices/{serial}`. */
export interface DeviceResponse {
  device: Record<string, unknown>;
}

/** Response of `GET /user`. */
export interface UserResponse {
  user: Record<string, unknown>;
}

/** Response of any `default` (unexpected error) branch. */
export interface ErrorResponse {
  message: string;
}

/** Common `fields` query parameter shared by the device listing operations. */
export interface FieldsParams {
  /** Comma separated list of fields to return. */
  fields?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token sent in the `authorization` header. */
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

const DEFAULT_BASE_URL = "http://openstf.local/api/v1";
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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the STF API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.STF_TOKEN });
 * const devices = await client.getDevices({ fields: "serial,present" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET /devices` — list all devices including disconnected and offline ones. */
  async getDevices(params: FieldsParams = {}, options: RequestOptions = {}): Promise<DeviceListResponse> {
    return this.request<DeviceListResponse>("GET", "/devices", { fields: params.fields }, undefined, options);
  }

  /** `GET /devices/{serial}` — information about a single device. */
  async getDeviceBySerial(
    serial: string,
    params: FieldsParams = {},
    options: RequestOptions = {}
  ): Promise<DeviceResponse> {
    return this.request<DeviceResponse>(
      "GET",
      `/devices/${encodeSegment(serial)}`,
      { fields: params.fields },
      undefined,
      options
    );
  }

  /** `GET /user` — profile of the current authorized user. */
  async getUser(options: RequestOptions = {}): Promise<UserResponse> {
    return this.request<UserResponse>("GET", "/user", {}, undefined, options);
  }

  /** `GET /user/accessTokens` — titles of all valid access tokens. */
  async getUserAccessTokens(options: RequestOptions = {}): Promise<AccessTokensResponse> {
    return this.request<AccessTokensResponse>("GET", "/user/accessTokens", {}, undefined, options);
  }

  /** `GET /user/devices` — devices owned by the current authorized user. */
  async getUserDevices(
    params: FieldsParams = {},
    options: RequestOptions = {}
  ): Promise<DeviceListResponse> {
    return this.request<DeviceListResponse>("GET", "/user/devices", { fields: params.fields }, undefined, options);
  }

  /** `POST /user/devices` — request a device for the current user. */
  async addUserDevice(
    payload: AddUserDevicePayload,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("POST", "/user/devices", {}, payload, options);
  }

  /** `DELETE /user/devices/{serial}` — release a device held by the current user. */
  async deleteUserDeviceBySerial(serial: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", `/user/devices/${encodeSegment(serial)}`, {}, undefined, options);
  }

  /** `GET /user/devices/{serial}` — information about a device owned by the user. */
  async getUserDeviceBySerial(
    serial: string,
    params: FieldsParams = {},
    options: RequestOptions = {}
  ): Promise<DeviceResponse> {
    return this.request<DeviceResponse>(
      "GET",
      `/user/devices/${encodeSegment(serial)}`,
      { fields: params.fields },
      undefined,
      options
    );
  }

  /** `DELETE /user/devices/{serial}/remoteConnect` — disconnect a remote session. */
  async remoteDisconnectUserDeviceBySerial(serial: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      `/user/devices/${encodeSegment(serial)}/remoteConnect`,
      {},
      undefined,
      options
    );
  }

  /** `POST /user/devices/{serial}/remoteConnect` — connect a device remotely. */
  async remoteConnectUserDeviceBySerial(
    serial: string,
    options: RequestOptions = {}
  ): Promise<RemoteConnectUserDeviceResponse> {
    return this.request<RemoteConnectUserDeviceResponse>(
      "POST",
      `/user/devices/${encodeSegment(serial)}/remoteConnect`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("authorization", sanitizeHeaderValue(this.accessToken));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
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
