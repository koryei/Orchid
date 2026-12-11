import { rows } from "./endpoints/index";

export type Endpoint = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

export const SDK_ENDPOINTS: Endpoint[] = rows.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type ParamValue = string | number | boolean;

export type CallOptions = {
  params?: Record<string, ParamValue>;
  query?: Record<string, ParamValue | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export type ApiResult = {
  status: number;
  headers: Headers;
  data: unknown;
  text: string;
};

export type ClientConfig = {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
};

export type EndpointFn = (options?: CallOptions) => Promise<ApiResult>;

export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`HTTP ${status}: ${body.slice(0, 300)}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const PATH_TOKEN = /\{([^{}]+)\}/g;

export function pathParameters(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_TOKEN)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

export function buildPath(path: string, params: Record<string, ParamValue> = {}): string {
  return path.replace(PATH_TOKEN, (token, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`missing path parameter "${key}" for ${token}`);
    }
    return encodeURIComponent(String(value));
  });
}

export function buildQuery(query: Record<string, ParamValue | undefined> = {}): string {
  const parts: string[] = [];
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined) continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

export function buildUrl(baseUrl: string, path: string, options: CallOptions = {}): URL {
  const relative = (buildPath(path, options.params) + buildQuery(options.query)).replace(/^\//, "");
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(relative, base);
}

function parseBody(text: string, contentType: string | null): unknown {
  if (text.length === 0) return undefined;
  if (contentType !== null && !contentType.includes("json")) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export async function sendRequest(
  config: ClientConfig,
  method: string,
  path: string,
  options: CallOptions = {}
): Promise<ApiResult> {
  const fetchImpl = config.fetchImpl ?? fetch;
  const url = buildUrl(config.baseUrl, path, options);
  const headers = new Headers(config.headers);
  for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
  let body: string | undefined;
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
    body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
  }
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? config.timeoutMs;
  const timer = timeoutMs === undefined ? undefined : setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url.toString(), {
      method,
      headers,
      body,
      signal: options.signal ?? controller.signal,
    });
    const text = await response.text();
    if (!response.ok) throw new ApiError(response.status, text);
    return {
      status: response.status,
      headers: response.headers,
      data: parseBody(text, response.headers.get("content-type")),
      text,
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function buildApi(client: ServiceFabricClient): Record<string, EndpointFn> {
  const api: Record<string, EndpointFn> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    let name = endpoint.operationId;
    let index = 2;
    while (api[name] !== undefined) {
      name = `${endpoint.operationId}_${index}`;
      index += 1;
    }
    api[name] = (options: CallOptions = {}) => client.call(endpoint.method, endpoint.path, options);
  }
  return api;
}

export class ServiceFabricClient {
  readonly config: ClientConfig;
  readonly endpoints: Endpoint[];
  readonly api: Record<string, EndpointFn>;

  constructor(config: ClientConfig) {
    this.config = config;
    this.endpoints = SDK_ENDPOINTS;
    this.api = buildApi(this);
  }

  call(method: string, path: string, options: CallOptions = {}): Promise<ApiResult> {
    return sendRequest(this.config, method, path, options);
  }

  endpoint(operationId: string): EndpointFn | undefined {
    return this.api[operationId];
  }

  find(operationId: string): Endpoint | undefined {
    return this.endpoints.find((endpoint) => endpoint.operationId === operationId);
  }
}

export function createClient(config: ClientConfig): ServiceFabricClient {
  return new ServiceFabricClient(config);
}

export { rows as ENDPOINT_ROWS };
