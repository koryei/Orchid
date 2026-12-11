import { ENDPOINTS, pathParamNames } from "./table.js";

export const API_VERSION = "2018-08-31";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

/** Manifest of every (METHOD, path) operation supported by this SDK. */
export const SDK_ENDPOINTS: EndpointDescriptor[] = ENDPOINTS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

const BY_OPERATION_ID = new Map<string, EndpointDescriptor>(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

export interface RequestOptions {
  /** Values for the `{name}` placeholders of the path template. */
  pathParams?: Record<string, string | number>;
  /** Query string values; `undefined` entries are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON request body. */
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Set to `null` to omit the `api-version` query parameter. */
  apiVersion?: string | null;
}

export interface ClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  apiVersion?: string | null;
  fetchImpl?: typeof fetch;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly payload: unknown;

  constructor(message: string, status: number, code: string | undefined, payload: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorCode(payload: unknown): string | undefined {
  if (!isRecord(payload) || !isRecord(payload["error"])) return undefined;
  const code = payload["error"]["code"];
  return typeof code === "string" ? code : undefined;
}

function errorMessage(payload: unknown, status: number): string {
  if (isRecord(payload) && isRecord(payload["error"])) {
    const message = payload["error"]["message"];
    if (typeof message === "string" && message.length > 0) return message;
  }
  return `HTTP ${status}`;
}

export function expandPath(path: string, params: Record<string, string | number> = {}): string {
  return path.replace(/\{([^{}]+)\}/g, (whole: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new Error(`missing path parameter "${name}" for ${whole}`);
    }
    return encodeURIComponent(String(value));
  });
}

export class ConsumptionClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly apiVersion: string | null;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.headers = { accept: "application/json", ...(options.headers ?? {}) };
    this.apiVersion = options.apiVersion === undefined ? API_VERSION : options.apiVersion;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /**
   * Performs one HTTP request against the Consumption Management API.
   * Resolves with the parsed response payload (JSON when the server returns
   * JSON, plain text otherwise). Rejects with {@link ApiError} on non-2xx.
   */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<unknown> {
    const url = new URL(this.baseUrl + expandPath(path, options.pathParams));
    const query = options.query ?? {};
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const apiVersion = options.apiVersion === undefined ? this.apiVersion : options.apiVersion;
    if (apiVersion !== null && !url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", apiVersion);
    }

    const headers: Record<string, string> = { ...this.headers, ...(options.headers ?? {}) };
    const hasBody = options.body !== undefined;
    if (hasBody) headers["content-type"] = headers["content-type"] ?? "application/json";

    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (hasBody) init.body = JSON.stringify(options.body);
    if (options.signal) init.signal = options.signal;

    const response = await this.fetchImpl(url.toString(), init);
    const text = await response.text();
    let payload: unknown = text;
    if (text.length > 0 && (response.headers.get("content-type") ?? "").includes("json")) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    } else if (text.length > 0) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    } else {
      payload = null;
    }

    if (!response.ok) {
      throw new ApiError(errorMessage(payload, response.status), response.status, errorCode(payload), payload);
    }
    return payload;
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  async call(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const endpoint = BY_OPERATION_ID.get(operationId);
    if (!endpoint) throw new Error(`unknown operationId "${operationId}"`);
    return this.request(endpoint.method, endpoint.path, options);
  }

  /** Lists every operation supported by this client. */
  operations(): EndpointDescriptor[] {
    return SDK_ENDPOINTS.map((endpoint) => ({ ...endpoint }));
  }

  /** Path parameter names required by an operation, e.g. `["subscriptionId"]`. */
  static pathParams(operationId: string): string[] {
    const endpoint = BY_OPERATION_ID.get(operationId);
    return endpoint ? pathParamNames(endpoint.path) : [];
  }
}

export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
