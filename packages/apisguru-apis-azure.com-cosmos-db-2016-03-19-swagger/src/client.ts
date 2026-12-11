import { ENDPOINTS } from "./endpoints/index.js";
import type { ClientConfig, EndpointRow, HttpMethod, RequestOptions, SdkResponse } from "./types.js";

export type { ClientConfig, EndpointRow, HttpMethod, RequestOptions, SdkResponse } from "./types.js";

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2016-03-19";

export const SDK_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> = ENDPOINTS.map(
  (row) => ({ method: row.method, path: row.path, operationId: row.operationId })
);

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Orchid request failed with status ${status}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

export function buildPath(template: string, pathParams: Record<string, string> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`missing path parameter: ${name}`);
    }
    return encodeSegment(value);
  });
}

export function buildQuery(query: Record<string, string | number | boolean | undefined> = {}): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(query).sort()) {
    const value = query[key];
    if (value === undefined) continue;
    params.set(key, String(value));
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

export function findEndpoint(method: HttpMethod, path: string): EndpointRow | undefined {
  return ENDPOINTS.find((row) => row.method === method && row.path === path);
}

export function findEndpointByOperationId(operationId: string): EndpointRow | undefined {
  return ENDPOINTS.find((row) => row.operationId === operationId);
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export class OrchidClient {
  readonly baseUrl: string;
  readonly token: string | undefined;
  readonly apiVersion: string;
  private readonly fetcher: typeof fetch;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = config.token;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetcher = config.fetch ?? globalThis.fetch;
  }

  async request<T = unknown>(method: HttpMethod, pathTemplate: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    const path = buildPath(pathTemplate, options.pathParams);
    const query: Record<string, string | number | boolean | undefined> = {
      "api-version": this.apiVersion,
      ...options.query,
    };
    const url = `${this.baseUrl}${path}${buildQuery(query)}`;
    const headers = new Headers(options.headers);
    headers.set("accept", "application/json");
    if (this.token) headers.set("authorization", `Bearer ${this.token}`);
    if (options.body !== undefined) headers.set("content-type", "application/json");
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) init.body = JSON.stringify(options.body);
    if (options.signal !== undefined) init.signal = options.signal;
    const response = await this.fetcher(url, init);
    const data = (await readBody(response)) as T | null;
    return { status: response.status, ok: response.ok, headers: response.headers, data };
  }

  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    const endpoint = findEndpointByOperationId(operationId);
    if (!endpoint) {
      throw new Error(`unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

export function createClient(config: ClientConfig = {}): OrchidClient {
  return new OrchidClient(config);
}
