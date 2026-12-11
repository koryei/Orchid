import { ENDPOINTS } from "./endpoints/index";

export type { EndpointRow } from "./endpoints/index";

export const DEFAULT_BASE_URL = "https://api.linode.com/v4";

export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: ReadonlyArray<EndpointDescriptor> = ENDPOINTS.map((row) => ({
  method: row[0].toUpperCase(),
  path: row[1],
  operationId: row[2],
}));

export type QueryValue = string | number | boolean | null | undefined;
export type PathParams = Record<string, string | number>;
export type QueryParams = Record<string, QueryValue>;
export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestOptions {
  readonly body?: unknown;
  readonly query?: QueryParams;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly pathParams?: PathParams;
}

export interface ApiResult<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

export interface ClientOptions {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly fetch?: Fetcher;
  readonly headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(status: number, payload: unknown) {
    super(`Linode API request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_whole: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

export function buildQuery(query: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  const rendered = search.toString();
  return rendered.length > 0 ? `?${rendered}` : "";
}

function parseBody(text: string): unknown {
  if (text.length === 0) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export class LinodeClient {
  private readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly fetcher: Fetcher;
  private readonly extraHeaders: Record<string, string>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = options.token;
    this.fetcher = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.extraHeaders = options.headers ?? {};
  }

  endpoint(method: string, path: string): EndpointDescriptor {
    const wanted = method.toUpperCase();
    const found = SDK_ENDPOINTS.find((entry) => entry.method === wanted && entry.path === path);
    if (!found) {
      throw new Error(`Unknown endpoint: ${wanted} ${path}`);
    }
    return found;
  }

  url(path: string, params?: PathParams, query?: QueryParams): string {
    return `${this.baseUrl}${fillPath(path, params)}${buildQuery(query)}`;
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {},
  ): Promise<ApiResult<T>> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...this.extraHeaders,
      ...options.headers,
    };
    if (this.token !== undefined) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (options.body !== undefined) {
      headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
      init.body = JSON.stringify(options.body);
    }
    if (options.signal !== undefined) {
      init.signal = options.signal;
    }
    const response = await this.fetcher(this.url(path, options.pathParams, options.query), init);
    const data = parseBody(await response.text());
    if (!response.ok) {
      throw new ApiError(response.status, data);
    }
    return { status: response.status, headers: response.headers, data: data as T };
  }

  call<T = unknown>(method: string, path: string, options?: RequestOptions): Promise<ApiResult<T>> {
    this.endpoint(method, path);
    return this.request<T>(method, path, options);
  }
}
