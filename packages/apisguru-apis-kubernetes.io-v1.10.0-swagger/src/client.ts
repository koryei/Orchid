import { SDK_ENDPOINTS } from "./endpoints";
import type { SDKEndpoint } from "./endpoints";

export { SDK_ENDPOINTS };
export type { SDKEndpoint };

export type Primitive = string | number | boolean;
export type QueryValue = Primitive | undefined | null;
export type QueryParams = Record<string, QueryValue>;

export interface ApiResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

export interface CallOptions {
  params?: Record<string, Primitive>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  baseUrl?: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
  signal?: AbortSignal;
}

export type OperationMethod = (options?: CallOptions) => Promise<ApiResponse>;

export const DEFAULT_BASE_URL = "https://kubernetes.local";

export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

export function buildPath(template: string, params: Record<string, Primitive> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (placeholder: string, key: string) => {
    const value = params[key];
    return value === undefined ? placeholder : encodeURIComponent(String(value));
  });
}

export function buildQuery(query?: QueryParams): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export function findEndpoint(operationId: string): SDKEndpoint | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) return undefined;
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

export class OrchidClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: FetchLike;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.defaultHeaders = config.headers ?? {};
    this.fetchImpl = config.fetch ?? defaultFetch;
    this.signal = config.signal;
  }

  async call<T = unknown>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<ApiResponse<T>> {
    const origin = options.baseUrl ?? this.baseUrl;
    const url = `${origin}${buildPath(pathTemplate, options.params)}${buildQuery(options.query)}`;
    const headers = new Headers({ accept: "application/json" });
    for (const [key, value] of Object.entries({ ...this.defaultHeaders, ...(options.headers ?? {}) })) {
      headers.set(key, value);
    }
    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (options.body !== undefined) {
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
      init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    }
    const signal = options.signal ?? this.signal;
    if (signal) init.signal = signal;
    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    const data = parseBody(text, response.headers.get("content-type") ?? "") as T;
    return { status: response.status, ok: response.ok, headers: response.headers, data };
  }
}

export interface OrchidOperations {
  client: OrchidClient;
  call: <T = unknown>(method: string, pathTemplate: string, options?: CallOptions) => Promise<ApiResponse<T>>;
  operations: Record<string, OperationMethod>;
  endpoints: readonly SDKEndpoint[];
}

export function createClient(config: ClientConfig = {}): OrchidOperations {
  const client = new OrchidClient(config);
  const operations: Record<string, OperationMethod> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    operations[endpoint.operationId] = (options: CallOptions = {}) =>
      client.call(endpoint.method, endpoint.path, options);
  }
  return {
    client,
    call: (method, pathTemplate, options) => client.call(method, pathTemplate, options),
    operations,
    endpoints: SDK_ENDPOINTS,
  };
}
