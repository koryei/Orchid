/**
 * Zero-dependency TypeScript SDK for the Microsoft.ApiManagement
 * aigateways resource provider (API version 2026-11-01).
 *
 * Runtime dependencies: none. Everything is built on the Web Standards
 * `fetch`, `URL`, `Headers` and `AbortController` primitives.
 */
import { ENDPOINT_TABLE, pathParamNames, resolvePath } from "./endpoints/table.js";

export const API_VERSION = "2026-11-01";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations declared by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly SDKEndpoint[] = ENDPOINT_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export interface RequestOptions {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, string | number | boolean | undefined>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly apiVersion?: string;
}

export interface ApiResponse<T> {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly data: T;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(status: number, message: string, code = "ApiError", body: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Skip the `api-version` query parameter for paths that do not take one. */
function acceptsApiVersion(path: string): boolean {
  return !path.startsWith("/providers/");
}

function readErrorCode(payload: unknown): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const error = record["error"];
    if (error && typeof error === "object") {
      const code = (error as Record<string, unknown>)["code"];
      if (typeof code === "string") return code;
    }
    const code = record["code"];
    if (typeof code === "string") return code;
  }
  return "ApiError";
}

function readErrorMessage(payload: unknown): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const error = record["error"];
    if (error && typeof error === "object") {
      const message = (error as Record<string, unknown>)["message"];
      if (typeof message === "string") return message;
    }
    const message = record["message"];
    if (typeof message === "string") return message;
  }
  return "Request failed";
}

async function decode(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export class AiGatewayClient {
  readonly baseUrl: string;
  private readonly bearer?: string;
  private readonly defaultHeaders: Record<string, string>;

  constructor(options: { baseUrl?: string; apiKey?: string; headers?: Record<string, string> } = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.bearer = options.apiKey;
    this.defaultHeaders = { accept: "application/json", ...(options.headers ?? {}) };
  }

  buildUrl(path: string, opts: RequestOptions = {}): string {
    const resolved = resolvePath(path, opts.pathParams);
    const url = new URL(`${this.baseUrl}${resolved.startsWith("/") ? "" : "/"}${resolved}`);
    if (acceptsApiVersion(path)) {
      url.searchParams.set("api-version", opts.apiVersion ?? API_VERSION);
    }
    for (const [key, value] of Object.entries(opts.query ?? {})) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  /** The single generic request function every operation routes through. */
  async request<T = unknown>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30_000);
    const signal = opts.signal ?? controller.signal;

    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(opts.headers ?? {})) headers.set(key, value);
    if (this.bearer) headers.set("authorization", `Bearer ${this.bearer}`);
    let body: string | undefined;
    if (opts.body !== undefined && method !== "GET" && method !== "HEAD") {
      headers.set("content-type", "application/json");
      body = JSON.stringify(opts.body);
    }

    try {
      const response = await fetch(this.buildUrl(path, opts), {
        method,
        headers,
        body,
        signal,
      });
      const data = (await decode(response)) as T;
      if (!response.ok) {
        throw new ApiError(response.status, readErrorMessage(data), readErrorCode(data), data);
      }
      return { status: response.status, ok: response.ok, headers: response.headers, data };
    } finally {
      clearTimeout(timer);
    }
  }

  get<T = unknown>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>("GET", path, opts);
  }

  post<T = unknown>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, opts);
  }

  put<T = unknown>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, opts);
  }

  patch<T = unknown>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PATCH", path, opts);
  }

  delete<T = unknown>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", path, opts);
  }

  head<T = unknown>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>("HEAD", path, opts);
  }

  /** Call an operation by its `operationId` from `SDK_ENDPOINTS`. */
  async operation<T = unknown>(operationId: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === operationId);
    if (!endpoint) throw new ApiError(404, `Unknown operationId: ${operationId}`, "UnknownOperation");
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }

  /** Required path parameters for an operation, in declaration order. */
  static requiredPathParams(operationId: string): string[] {
    const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === operationId);
    return endpoint ? pathParamNames(endpoint.path) : [];
  }
}

export function createAiGatewayClient(options?: ConstructorParameters<typeof AiGatewayClient>[0]): AiGatewayClient {
  return new AiGatewayClient(options);
}
