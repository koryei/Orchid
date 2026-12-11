import { ENDPOINT_ROWS, hasBody, hasFilter, pathParams } from "./endpoints";
import type { EndpointRow } from "./endpoints";

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Manifest of every (METHOD, path) implemented by this SDK. */
export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export interface RequestOptions {
  /** Values for the `{...}` placeholders of the path template. */
  pathParams?: Record<string, string>;
  /** Extra query parameters; `undefined` values are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON request body. */
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  token?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
}

export interface ApiResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  data: unknown;
}

export class ApiCenterError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.name = "ApiCenterError";
    this.status = status;
    this.payload = payload;
  }
}

export type EndpointMethod = (options?: RequestOptions) => Promise<ApiResponse>;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2024-03-01";

const trimSlash = (value: string): string => value.replace(/\/+$/, "");

const errorMessage = (status: number, payload: unknown): string => {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const inner = record["error"];
    if (inner && typeof inner === "object") {
      const message = (inner as Record<string, unknown>)["message"];
      if (typeof message === "string" && message.length > 0) return message;
    }
  }
  return `API Center request failed with status ${status}`;
};

export class ApiCenterClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly defaultHeaders: Record<string, string>;
  /** One callable per operation, keyed by operationId. */
  readonly operations: Record<string, EndpointMethod>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = trimSlash(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.defaultHeaders = { ...(options.headers ?? {}) };
    this.operations = Object.fromEntries(
      ENDPOINT_ROWS.map((row) => [row[2], (opts?: RequestOptions) => this.call(row, opts)]),
    );
  }

  async resolveToken(): Promise<string | undefined> {
    if (typeof this.token === "function") return await this.token();
    return this.token;
  }

  buildUrl(path: string, options: RequestOptions = {}): URL {
    const params: Record<string, string> = { ...(options.pathParams ?? {}) };
    if (this.subscriptionId !== undefined && params["subscriptionId"] === undefined) {
      params["subscriptionId"] = this.subscriptionId;
    }
    let resolved = path;
    for (const name of pathParams(path)) {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}" for ${path}`);
      }
      resolved = resolved.replace(`{${name}}`, encodeURIComponent(value));
    }
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (this.apiVersion.length > 0) url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Generic JSON request used by every generated operation method. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<ApiResponse> {
    const url = this.buildUrl(path, options);
    const headers = new Headers({ ...this.defaultHeaders, ...(options.headers ?? {}) });
    headers.set("accept", "application/json");
    if (options.body !== undefined) headers.set("content-type", "application/json");
    const token = await this.resolveToken();
    if (token !== undefined && token.length > 0) headers.set("authorization", `Bearer ${token}`);
    const init: RequestInit = { method, headers };
    if (options.signal !== undefined) init.signal = options.signal;
    if (options.body !== undefined) init.body = JSON.stringify(options.body);

    const response = await fetch(url, init);
    const text = await response.text();
    let data: unknown = undefined;
    if (text.length > 0) {
      try {
        data = JSON.parse(text) as unknown;
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      throw new ApiCenterError(response.status, errorMessage(response.status, data), data);
    }
    return { status: response.status, ok: response.ok, headers: response.headers, data };
  }

  /** Call one table row, adding `$filter` / body handling from its flags. */
  async call(row: EndpointRow, options: RequestOptions = {}): Promise<ApiResponse> {
    const [method, path, , flags = ""] = row;
    const requestOptions: RequestOptions = { ...options };
    if (hasFilter(row) && options.query?.["$filter"] === undefined && flags.length >= 0) {
      requestOptions.query = { ...(options.query ?? {}) };
    }
    if (!hasBody(row)) delete requestOptions.body;
    return await this.request(method, path, requestOptions);
  }

  /** Invoke an operation by its OpenAPI operationId. */
  async invoke(operationId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    const method = this.operations[operationId];
    if (method === undefined) throw new Error(`Unknown operationId: ${operationId}`);
    return await method(options);
  }
}

export const createClient = (options: ClientOptions = {}): ApiCenterClient => new ApiCenterClient(options);
