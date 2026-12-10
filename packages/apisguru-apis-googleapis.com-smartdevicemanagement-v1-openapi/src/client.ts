/**
 * Zero-dependency TypeScript SDK for the Google Smart Device Management API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-smartdevicemanagement-v1-openapi.json`.
 */
import type {
  Device,
  ExecuteDeviceCommandRequest,
  ExecuteDeviceCommandResponse,
  GoogleSystemParameters,
  ListDevicesResponse,
  ListRoomsResponse,
  ListStructuresResponse,
  Room,
  Structure,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link SmartDeviceManagementClient}. */
export interface SmartDeviceManagementClientOptions {
  /** API root, defaults to `https://smartdevicemanagement.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. Prefer {@link SmartDeviceManagementClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
export class SmartDeviceManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SmartDeviceManagementApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://smartdevicemanagement.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name such as
 * `enterprises/XYZ/structures/ABC/rooms/123`.
 *
 * Slashes are the resource hierarchy separator and stay literal, but every
 * segment is validated so traversal sequences, backslashes, encoded slashes and
 * CR/LF can never escape the configured origin or inject headers.
 */
function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\") || raw.includes("%") || raw.includes("?") || raw.includes("#")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0) {
      throw new Error(`Path parameter has an empty segment: ${raw}`);
    }
    if (segment === "." || segment === "..") {
      throw new Error(`Path parameter contains a traversal segment: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
    return encodeResourceName(String(value));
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

/** Flattens the typed Google system parameters into raw query names. */
export function toQuery(params?: GoogleSystemParameters): Record<string, string | number | boolean | undefined> {
  if (!params) {
    return {};
  }
  return {
    "$.xgafv": params.xgafv,
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.upload_protocol,
    uploadType: params.uploadType,
  };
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
  if (err instanceof SmartDeviceManagementApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Smart Device Management API v1. */
export class SmartDeviceManagementClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: SmartDeviceManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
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
          err instanceof SmartDeviceManagementApiError && err.retryAfterMs !== undefined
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
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof URLSearchParams || opts.body instanceof FormData) {
        payload = opts.body;
      } else if (opts.body instanceof ArrayBuffer || ArrayBuffer.isView(opts.body)) {
        payload = opts.body as BodyInit;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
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
      const error = new SmartDeviceManagementApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- enterprises --------------------------------------------------------

  /**
   * `GET /v1/{name}` - Gets a room managed by the enterprise.
   *
   * `name` is a full resource name such as
   * `enterprises/XYZ/structures/ABC/rooms/123`.
   */
  getRoom(name: string, params?: GoogleSystemParameters): Promise<Room> {
    return this.request<Room>("GET", "/v1/{name}", {
      pathParams: { name },
      query: toQuery(params),
    });
  }

  /** `POST /v1/{name}:executeCommand` - Executes a command on a managed device. */
  executeCommand(
    name: string,
    body: ExecuteDeviceCommandRequest,
    params?: GoogleSystemParameters
  ): Promise<ExecuteDeviceCommandResponse> {
    return this.request<ExecuteDeviceCommandResponse>("POST", "/v1/{name}:executeCommand", {
      pathParams: { name },
      query: toQuery(params),
      body,
    });
  }

  /** `GET /v1/{parent}/devices` - Lists devices managed by the enterprise. */
  listDevices(parent: string, filter?: string, params?: GoogleSystemParameters): Promise<ListDevicesResponse> {
    return this.request<ListDevicesResponse>("GET", "/v1/{parent}/devices", {
      pathParams: { parent },
      query: { filter, ...toQuery(params) },
    });
  }

  /** `GET /v1/{parent}/rooms` - Lists rooms managed by the enterprise. */
  listRooms(parent: string, params?: GoogleSystemParameters): Promise<ListRoomsResponse> {
    return this.request<ListRoomsResponse>("GET", "/v1/{parent}/rooms", {
      pathParams: { parent },
      query: toQuery(params),
    });
  }

  /** `GET /v1/{parent}/structures` - Lists structures managed by the enterprise. */
  listStructures(parent: string, filter?: string, params?: GoogleSystemParameters): Promise<ListStructuresResponse> {
    return this.request<ListStructuresResponse>("GET", "/v1/{parent}/structures", {
      pathParams: { parent },
      query: { filter, ...toQuery(params) },
    });
  }
}

/** Convenience alias for the devices returned by {@link SmartDeviceManagementClient.listDevices}. */
export type ListedDevice = Device;
/** Convenience alias for the structures returned by {@link SmartDeviceManagementClient.listStructures}. */
export type ListedStructure = Structure;

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/{name}", operationId: "smartdevicemanagement.enterprises.structures.rooms.get" },
  { method: "POST", path: "/v1/{name}:executeCommand", operationId: "smartdevicemanagement.enterprises.devices.executeCommand" },
  { method: "GET", path: "/v1/{parent}/devices", operationId: "smartdevicemanagement.enterprises.devices.list" },
  { method: "GET", path: "/v1/{parent}/rooms", operationId: "smartdevicemanagement.enterprises.structures.rooms.list" },
  { method: "GET", path: "/v1/{parent}/structures", operationId: "smartdevicemanagement.enterprises.structures.list" },
];
