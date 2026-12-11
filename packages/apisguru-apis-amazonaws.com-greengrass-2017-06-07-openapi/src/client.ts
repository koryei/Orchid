import { ENDPOINTS, getEndpoint, type EndpointDef, type HttpMethod } from "./endpoints/index.js";

export { ENDPOINTS, getEndpoint };
export type { EndpointDef, HttpMethod };

export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

export interface ClientOptions {
  baseUrl: string;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ResponseResult<T> {
  status: number;
  headers: Headers;
  data: T;
}

export class OrchidHttpError extends Error {
  readonly status: number;
  readonly body: string;
  readonly operationId: string;

  constructor(operationId: string, status: number, body: string) {
    super(`${operationId} failed with HTTP ${status}`);
    this.name = "OrchidHttpError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export interface OrchidClient {
  readonly baseUrl: string;
  readonly endpoints: readonly EndpointDef[];
  request<T = unknown>(operationId: string, options?: RequestOptions): Promise<T>;
  requestWithStatus<T = unknown>(operationId: string, options?: RequestOptions): Promise<ResponseResult<T>>;
}

function splitPath(path: string): { pathname: string; fragmentParams: string[] } {
  const hashIndex = path.indexOf("#");
  if (hashIndex < 0) return { pathname: path, fragmentParams: [] };
  return {
    pathname: path.slice(0, hashIndex),
    fragmentParams: path
      .slice(hashIndex + 1)
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0),
  };
}

export function buildUrl(baseUrl: string, endpoint: EndpointDef, options: RequestOptions = {}): URL {
  const { pathname, fragmentParams } = splitPath(endpoint.path);
  const pathParams = options.pathParams ?? {};
  const rendered = pathname.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${endpoint.operationId}`);
    }
    return encodeURIComponent(String(value));
  });
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const url = new URL(`${base}${rendered}`);
  const query = options.query ?? {};
  for (const key of fragmentParams) {
    const value = query[key];
    if (value === undefined) {
      throw new Error(`Missing query parameter "${key}" for ${endpoint.operationId}`);
    }
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    url.searchParams.set(key, String(value));
  }
  return url;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export function createClient(options: ClientOptions): OrchidClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseHeaders = options.headers ?? {};

  async function requestWithStatus<T = unknown>(
    operationId: string,
    requestOptions: RequestOptions = {}
  ): Promise<ResponseResult<T>> {
    const endpoint = getEndpoint(operationId);
    const url = buildUrl(options.baseUrl, endpoint, requestOptions);
    const headers = new Headers(baseHeaders);
    for (const [key, value] of Object.entries(requestOptions.headers ?? {})) {
      headers.set(key, value);
    }
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (typeof timeoutMs === "number" && timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(), timeoutMs);
    }
    if (requestOptions.signal) {
      requestOptions.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
    const init: RequestInit = {
      method: endpoint.method,
      headers,
      signal: controller.signal,
    };
    if (requestOptions.body !== undefined) {
      headers.set("content-type", "application/json");
      init.body = JSON.stringify(requestOptions.body);
    }
    try {
      const response = await fetchImpl(url.toString(), init);
      const data = (await parseBody(response)) as T;
      if (!response.ok) {
        throw new OrchidHttpError(operationId, response.status, typeof data === "string" ? data : JSON.stringify(data ?? ""));
      }
      return { status: response.status, headers: response.headers, data };
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  return {
    baseUrl: options.baseUrl,
    endpoints: ENDPOINTS,
    requestWithStatus,
    async request<T = unknown>(operationId: string, requestOptions?: RequestOptions): Promise<T> {
      const result = await requestWithStatus<T>(operationId, requestOptions);
      return result.data;
    },
  };
}
