import { PART_1 } from "./endpoints/part-1.js";
import { PART_2 } from "./endpoints/part-2.js";
import { PART_3 } from "./endpoints/part-3.js";
import type { EndpointRow } from "./endpoints/types.js";

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

const TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];

export const SDK_ENDPOINTS: EndpointDescriptor[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const ENDPOINTS_BY_OPERATION: ReadonlyMap<string, EndpointDescriptor> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

export const DEFAULT_REGION = "us-east-1";

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ReadonlyArray<string | number | boolean>;

export interface LocationClientConfig {
  baseUrl?: string;
  region?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export class LocationApiError extends Error {
  readonly status: number;
  readonly details: string;

  constructor(operationId: string, status: number, details: string) {
    super(`${operationId} failed with HTTP ${status}`);
    this.name = "LocationApiError";
    this.status = status;
    this.details = details;
  }
}

export class LocationClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(config: LocationClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = config.baseUrl ?? `https://geo.${region}.amazonaws.com`;
    this.apiKey = config.apiKey;
    this.defaultHeaders = { "content-type": "application/json", ...config.headers };
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  buildPath(template: string, params: Record<string, string | number> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`missing path parameter "${name}" for ${template}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  buildUrl(path: string, query: Record<string, QueryValue> = {}): string {
    const url = new URL(path, this.baseUrl);
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url.toString();
  }

  async request(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const url = this.buildUrl(this.buildPath(path, options.pathParams), options.query);
    const upper = method.toUpperCase();
    const init: RequestInit = {
      method: upper,
      headers: { ...this.defaultHeaders, ...options.headers },
      signal: options.signal,
    };
    if (options.body !== undefined && upper !== "GET" && upper !== "HEAD") {
      init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    }
    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    if (!response.ok) {
      throw new LocationApiError(upper + " " + path, response.status, text);
    }
    if (text.length === 0) return null;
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

  async call(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const endpoint = ENDPOINTS_BY_OPERATION.get(operationId);
    if (!endpoint) {
      throw new Error(`unknown operationId "${operationId}"`);
    }
    return this.request(endpoint.method, endpoint.path, options);
  }
}
