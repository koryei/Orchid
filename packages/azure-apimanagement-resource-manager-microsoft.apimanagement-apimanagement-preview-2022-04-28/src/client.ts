import { ALL_ROWS, fullPath } from "./endpoints";

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  apiVersion?: string;
  maxRetries?: number;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  headers: Headers;
  data: T;
  etag: string | null;
}

export interface ClientOptions {
  subscriptionId: string;
  resourceGroupName?: string;
  serviceName?: string;
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2022-04-01-preview";

export const SDK_ENDPOINTS: EndpointDescriptor[] = ALL_ROWS.map(([method, path, operationId]) => ({
  method,
  path: fullPath(path),
  operationId,
}));

export const OPERATION_INDEX: Map<string, EndpointDescriptor> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

const PARAM_PATTERN = /\{([^}]+)\}/g;

export function pathParameters(template: string): string[] {
  const found: string[] = [];
  for (const match of template.matchAll(PARAM_PATTERN)) {
    const name = match[1];
    if (name && !found.includes(name)) found.push(name);
  }
  return found;
}

function splitTemplate(template: string): { pathname: string; presetQuery: URLSearchParams } {
  const index = template.indexOf("?");
  if (index < 0) return { pathname: template, presetQuery: new URLSearchParams() };
  return {
    pathname: template.slice(0, index),
    presetQuery: new URLSearchParams(template.slice(index + 1)),
  };
}

function retryDelayMs(headers: Headers, attempt: number): number {
  const raw = headers.get("retry-after");
  const seconds = raw ? Number(raw) : Number.NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 5000);
  return Math.min(100 * 2 ** attempt, 2000);
}

const RETRYABLE = new Set([429, 502, 503, 504]);

export class ApiManagementClient {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions) {
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName ?? "";
    this.serviceName = options.serviceName ?? "";
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token ?? "";
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  buildUrl(template: string, options: RequestOptions = {}): URL {
    const { pathname, presetQuery } = splitTemplate(template);
    const defaults: Record<string, string> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
    };
    const merged = { ...defaults, ...(options.pathParams ?? {}) };
    const resolved = pathname.replace(PARAM_PATTERN, (_whole, name: string) => {
      const value = merged[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter "${name}" for ${template}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(this.baseUrl + resolved);
    for (const [key, value] of presetQuery) url.searchParams.set(key, value);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    url.searchParams.set("api-version", options.apiVersion ?? this.apiVersion);
    return url;
  }

  async send<T = unknown>(method: string, template: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const url = this.buildUrl(template, options);
    const headers = new Headers({ accept: "application/json" });
    if (this.token) headers.set("authorization", `Bearer ${this.token}`);
    if (options.body !== undefined) headers.set("content-type", "application/json");
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    const maxRetries = options.maxRetries ?? 2;
    let attempt = 0;
    for (;;) {
      const init: RequestInit = { method, headers };
      if (options.body !== undefined) init.body = JSON.stringify(options.body);
      if (options.signal) init.signal = options.signal;
      const response = await this.fetchImpl(url.toString(), init);
      if (RETRYABLE.has(response.status) && attempt < maxRetries) {
        await new Promise<void>((resolve) => setTimeout(resolve, retryDelayMs(response.headers, attempt)));
        attempt += 1;
        continue;
      }
      const text = await response.text();
      let data: unknown = text;
      if (text.length > 0) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      } else {
        data = null;
      }
      return {
        ok: response.ok,
        status: response.status,
        headers: response.headers,
        data: data as T,
        etag: response.headers.get("etag"),
      };
    }
  }

  async request<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = OPERATION_INDEX.get(operationId);
    if (!endpoint) throw new Error(`Unknown operation "${operationId}"`);
    return this.send<T>(endpoint.method, endpoint.path, options);
  }
}
