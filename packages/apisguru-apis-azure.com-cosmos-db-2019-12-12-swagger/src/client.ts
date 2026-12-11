import type { Endpoint, EndpointRow, HttpMethod } from "./types";
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { PART_3 } from "./endpoints/part-3";

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2019-12-12";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  fetch?: FetchLike;
  maxRetries?: number;
  retryDelayMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const ROWS: EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];

function toEndpoint(row: EndpointRow): Endpoint {
  return { method: row[0], path: row[1], operationId: row[2] };
}

export const SDK_ENDPOINTS: Endpoint[] = ROWS.map(toEndpoint);

const ENDPOINTS_BY_ID = new Map<string, Endpoint>();
for (const endpoint of SDK_ENDPOINTS) {
  ENDPOINTS_BY_ID.set(endpoint.operationId, endpoint);
}

export function getEndpoint(operationId: string): Endpoint | undefined {
  return ENDPOINTS_BY_ID.get(operationId);
}

export function pathParameterNames(template: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(template);
  while (match) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
    match = re.exec(template);
  }
  return names;
}

export function buildPath(template: string, params?: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_whole: string, name: string) => {
    const value = params ? params[name] : undefined;
    if (value === undefined) throw new Error(`missing path parameter: ${name}`);
    return encodeURIComponent(String(value));
  });
}

export function buildQuery(query?: Record<string, string | number | boolean | undefined>): string {
  if (!query) return "";
  const parts: string[] = [];
  for (const key of Object.keys(query).sort()) {
    const value = query[key];
    if (value === undefined) continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

export class CosmosDbError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, path: string) {
    super(`Cosmos DB request failed (${status}) for ${path}`);
    this.name = "CosmosDbError";
    this.status = status;
    this.body = body;
  }
}

function retryAfterMs(response: Response): number | undefined {
  const header = response.headers.get("retry-after");
  if (!header) return undefined;
  const seconds = Number(header);
  if (!Number.isFinite(seconds) || seconds < 0) return undefined;
  return Math.min(seconds * 1000, 30_000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CosmosDbClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly fetchImpl: FetchLike;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchImpl =
      options.fetch ?? ((input: string, init?: RequestInit) => globalThis.fetch(input, init));
    this.maxRetries = options.maxRetries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 100;
  }

  url(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    const merged: Record<string, string | number | boolean | undefined> = {
      "api-version": this.apiVersion,
      ...query,
    };
    return `${this.baseUrl}${path}${buildQuery(merged)}`;
  }

  async request(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<Response> {
    const resolved = buildPath(path, options.pathParams);
    const url = this.url(resolved, options.query);
    const headers: Record<string, string> = { accept: "application/json", ...options.headers };
    if (this.accessToken) headers.authorization = `Bearer ${this.accessToken}`;
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
      payload = JSON.stringify(options.body);
    }

    let attempt = 0;
    for (;;) {
      const init: RequestInit = { method, headers };
      if (payload !== undefined) init.body = payload;
      if (options.signal) init.signal = options.signal;
      const response = await this.fetchImpl(url, init);
      const retryable = response.status === 429 || response.status === 502 || response.status === 503;
      if (!retryable || attempt >= this.maxRetries) return response;
      const delay = retryAfterMs(response) ?? this.retryDelayMs * 2 ** attempt;
      attempt += 1;
      await sleep(delay);
    }
  }

  async json<T = unknown>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.request(method, path, options);
    if (!response.ok) {
      const body = await response.text();
      throw new CosmosDbError(response.status, body, path);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  call(operationId: string, options: RequestOptions = {}): Promise<Response> {
    const endpoint = getEndpoint(operationId);
    if (!endpoint) throw new Error(`unknown operation: ${operationId}`);
    return this.request(endpoint.method, endpoint.path, options);
  }
}

export type OperationMethod = (options?: RequestOptions) => Promise<Response>;

export interface Sdk {
  client: CosmosDbClient;
  operations: Record<string, OperationMethod>;
}

export function createSdk(options: ClientOptions = {}): Sdk {
  const client = new CosmosDbClient(options);
  const operations: Record<string, OperationMethod> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    operations[endpoint.operationId] = (requestOptions: RequestOptions = {}) =>
      client.request(endpoint.method, endpoint.path, requestOptions);
  }
  return { client, operations };
}

export type { Endpoint, HttpMethod };
