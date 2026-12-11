import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import type {
  ClientOptions,
  EndpointDescriptor,
  FetchLike,
  HttpMethod,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
} from "./types";

export type {
  ClientOptions,
  EndpointDescriptor,
  FetchLike,
  HttpMethod,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
};

/** Default API root of the iQualify Management API. */
export const DEFAULT_BASE_URL = "https://api.iqualify.com/v1";

/** Default request timeout in milliseconds. */
export const DEFAULT_TIMEOUT_MS = 30_000;

/** Full endpoint table of the API (100% of the OpenAPI operations). */
export const ENDPOINT_TABLE: readonly EndpointDescriptor[] = [...PART_1, ...PART_2].map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Public SDK manifest: every (METHOD, path, operationId) of the API. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_TABLE.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointDescriptor> = new Map(
  ENDPOINT_TABLE.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Convert an operationId (camelCase) into a snake_case MCP tool name. */
export function toToolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Extract the placeholder names of a path template, e.g. /a/{id} -> ["id"]. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

/** Error raised for transport failures and non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_token: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new ApiError(0, `Missing path parameter: ${name}`, { parameter: name });
    }
    return encodeURIComponent(String(value));
  });
}

function buildQuery(query: QueryParams | undefined): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.append(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

function errorMessage(status: number, data: unknown): string {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const nested = record["error"];
    if (nested && typeof nested === "object") {
      const detail = (nested as Record<string, unknown>)["details"];
      const name = (nested as Record<string, unknown>)["name"];
      if (typeof detail === "string") return typeof name === "string" ? `${name}: ${detail}` : detail;
    }
    const message = record["message"];
    if (typeof message === "string") return message;
  }
  if (typeof data === "string" && data.length > 0) return data;
  return `Request failed with status ${status}`;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json")) {
    const text = await response.text();
    return text.length > 0 ? JSON.parse(text) : undefined;
  }
  return response.text();
}

/**
 * Zero-dependency client for the iQualify Management API built on
 * fetch, URL, Headers and AbortController only.
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly timeoutMs: number;
  private readonly fetchImpl: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  }

  /** Build the request headers for a call. */
  buildHeaders(extra: Readonly<Record<string, string>> = {}, hasBody = false): Headers {
    const headers = new Headers(extra);
    headers.set("accept", "application/json");
    if (hasBody && !headers.has("content-type")) headers.set("content-type", "application/json");
    if (this.apiKey && !headers.has("authorization")) headers.set("authorization", this.apiKey);
    return headers;
  }

  private resolveSignal(signal: AbortSignal | undefined): AbortSignal {
    const timeout = AbortSignal.timeout(this.timeoutMs);
    return signal ? AbortSignal.any([signal, timeout]) : timeout;
  }

  /** Execute a raw request against a path template. */
  async request<T = unknown>(
    method: HttpMethod,
    template: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${expandPath(template, options.pathParams)}${buildQuery(options.query)}`;
    const hasBody = options.body !== undefined;
    const init: RequestInit = {
      method,
      headers: this.buildHeaders(options.headers, hasBody),
      signal: this.resolveSignal(options.signal),
    };
    if (hasBody) init.body = JSON.stringify(options.body);
    const response = await this.fetchImpl(url, init);
    const data = await parseBody(response);
    if (!response.ok) {
      throw new ApiError(response.status, errorMessage(response.status, data), data);
    }
    return data as T;
  }

  /** Execute an operation by its operationId. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
    if (!endpoint) {
      throw new ApiError(0, `Unknown operationId: ${operationId}`, { operationId });
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Look up an endpoint descriptor by operationId. */
  endpoint(operationId: string): EndpointDescriptor | undefined {
    return ENDPOINT_BY_OPERATION.get(operationId);
  }

  get<T = unknown>(template: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", template, options);
  }

  post<T = unknown>(template: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", template, options);
  }

  put<T = unknown>(template: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PUT", template, options);
  }

  patch<T = unknown>(template: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PATCH", template, options);
  }

  delete<T = unknown>(template: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("DELETE", template, options);
  }
}

/** Default client instance pointed at the public API root. */
export const DEFAULT_CLIENT = new OrchidClient();
