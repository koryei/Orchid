import { rows as part1 } from "./endpoints/part-1";
import { rows as part2 } from "./endpoints/part-2";
import { rows as part3 } from "./endpoints/part-3";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface Endpoint {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, string | number | boolean | ReadonlyArray<string | number> | undefined>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly raw?: boolean;
}

export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly headers?: Record<string, string>;
  readonly fetch?: typeof fetch;
  readonly timeoutMs?: number;
}

const PARAM_SEGMENT = /\{([^}]+)\}/g;

function toOperationId(method: string, path: string): string {
  const cleaned = path.replace(PARAM_SEGMENT, (_m, name: string) => `By ${name}`).replace(/[^A-Za-z0-9]+/g, " ");
  const words = `${method.toLowerCase()} ${cleaned}`.trim().split(/\s+/).filter(Boolean);
  return words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
}

const TABLE: ReadonlyArray<readonly [string, string]> = [...part1, ...part2, ...part3];

export const ENDPOINTS: ReadonlyArray<Endpoint> = TABLE.map(([method, path]) => ({
  method: method as HttpMethod,
  path,
  operationId: toOperationId(method, path),
}));

export const SDK_ENDPOINTS: ReadonlyArray<Endpoint> = ENDPOINTS;

export const DEFAULT_BASE_URL = "http://keycloak.local";

export function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PARAM_SEGMENT)) {
    if (match[1]) names.push(match[1]);
  }
  return names;
}

export function resolvePath(path: string, params: Record<string, string | number> = {}): string {
  return path.replace(PARAM_SEGMENT, (_m, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`missing path parameter "${name}" for ${path}`);
    return encodeURIComponent(String(value));
  });
}

export function buildQueryString(query: Record<string, string | number | boolean | ReadonlyArray<string | number> | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export class OrchidClient {
  readonly baseUrl: string;
  readonly accessToken: string | undefined;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.headers = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.fetchImpl = config.fetch ?? fetch;
  }

  url(path: string, params?: Record<string, string | number>, query?: RequestOptions["query"]): string {
    const resolved = resolvePath(path, params);
    const qs = query ? buildQueryString(query) : "";
    return `${this.baseUrl}${resolved}${qs}`;
  }

  async request<T = unknown>(method: HttpMethod | string, path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (options.signal) {
      if (options.signal.aborted) controller.abort();
      else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
    const headers = new Headers({ Accept: "application/json", ...this.headers, ...(options.headers ?? {}) });
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    let body: string | undefined;
    if (options.body !== undefined) {
      if (typeof options.body === "string") {
        body = options.body;
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      } else {
        body = JSON.stringify(options.body);
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      }
    }
    try {
      const response = await this.fetchImpl(this.url(path, options.pathParams, options.query), {
        method,
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      let data: unknown = text;
      if (text.length > 0) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      } else {
        data = undefined;
      }
      if (!response.ok) {
        throw new OrchidApiError(response.status, data, `${method} ${path} failed with status ${response.status}`);
      }
      return { status: response.status, headers: response.headers, data: data as T };
    } finally {
      clearTimeout(timer);
    }
  }

  async call<T = unknown>(endpoint: Endpoint, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

export function createClient(config: ClientConfig = {}): OrchidClient {
  return new OrchidClient(config);
}
