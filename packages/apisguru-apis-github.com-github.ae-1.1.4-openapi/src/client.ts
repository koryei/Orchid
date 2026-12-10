import { ENDPOINT_TABLE } from "./endpoints";

export interface EndpointEntry {
  method: string;
  path: string;
  operationId: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type PathParams<P extends string> = P extends `${string}{${infer Key}}${infer Rest}`
  ? { [K in Key]: string | number } & PathParams<Rest>
  : unknown;

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions<P = Record<string, string | number>> {
  params?: P;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ApiResponse<T = unknown> {
  status: number;
  headers: Headers;
  data: T;
}

export interface ClientConfig {
  baseUrl?: string;
  token?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
  timeoutMs?: number;
}

export const DEFAULT_BASE_URL = "https://github.com";

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(status: number, message: string, data: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

function parseEndpoints(table: string): EndpointEntry[] {
  const entries: EndpointEntry[] = [];
  for (const line of table.split("\n")) {
    if (!line) continue;
    const parts = line.split(" ");
    entries.push({ method: parts[0] ?? "", path: parts[1] ?? "", operationId: parts[2] ?? "" });
  }
  return entries;
}

export const SDK_ENDPOINTS: readonly EndpointEntry[] = parseEndpoints(ENDPOINT_TABLE);

export function findEndpoint(operationId: string): EndpointEntry | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}

export function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  const pattern = /\{([^{}]+)\}/g;
  let match = pattern.exec(pathTemplate);
  while (match) {
    const name = match[1];
    if (name) names.push(name);
    match = pattern.exec(pathTemplate);
  }
  return names;
}

export class OrchidClient {
  readonly baseUrl: string;
  readonly token: string;
  readonly timeoutMs: number;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: FetchLike;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = config.token ?? "";
    this.timeoutMs = config.timeoutMs ?? 0;
    this.defaultHeaders = config.headers ?? {};
    this.fetchImpl = config.fetch ?? defaultFetch;
  }

  resolvePath(pathTemplate: string, params?: unknown): string {
    let resolved = pathTemplate;
    if (params && typeof params === "object") {
      for (const [key, value] of Object.entries(params as Record<string, string | number>)) {
        if (value === undefined || value === null) continue;
        resolved = resolved.split(`{${key}}`).join(encodeURIComponent(String(value)));
      }
    }
    return resolved;
  }

  buildUrl(pathTemplate: string, params?: unknown, query?: QueryParams): URL {
    const url = new URL(this.baseUrl + this.resolvePath(pathTemplate, params));
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  async request<E extends EndpointEntry, T = unknown>(
    endpoint: E,
    options: RequestOptions<PathParams<E["path"]>> = {},
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(endpoint.path, options.params, options.query);
    const headers = new Headers({
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      ...this.defaultHeaders,
      ...options.headers,
    });
    if (this.token && !headers.has("authorization")) {
      headers.set("authorization", `Bearer ${this.token}`);
    }
    let body: string | undefined;
    if (options.body !== undefined) {
      body = JSON.stringify(options.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
    const signal = options.signal;
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener("abort", () => controller.abort(), { once: true });
    }

    try {
      const response = await this.fetchImpl(url.toString(), {
        method: endpoint.method,
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      const contentType = response.headers.get("content-type") ?? "";
      let data: unknown = text;
      if (text && contentType.includes("json")) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
      if (!response.ok) {
        const message =
          typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
            ? data.message
            : `Request failed with status ${response.status}`;
        throw new ApiError(response.status, message, data);
      }
      return { status: response.status, headers: response.headers, data: data as T };
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) throw new ApiError(0, `Unknown operationId: ${operationId}`, undefined);
    return this.request(endpoint, options);
  }
}

export function createClient(config: ClientConfig = {}): OrchidClient {
  return new OrchidClient(config);
}
