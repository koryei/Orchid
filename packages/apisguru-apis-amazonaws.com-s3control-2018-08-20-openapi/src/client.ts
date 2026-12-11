/**
 * Zero-dependency TypeScript client for the AWS S3 Control API (2018-08-20).
 * Built exclusively on Web Standards: fetch, URL, Headers and AbortController.
 * Every operation is described by a table row, so one generic request function
 * drives all of them.
 */
import { ENDPOINT_ROWS } from "./endpoints";

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of every (method, path) operation defined by the S3 Control OpenAPI document. */
export const SDK_ENDPOINTS: Endpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type OperationId = (typeof ENDPOINT_ROWS)[number][2];
export type HttpMethod = (typeof ENDPOINT_ROWS)[number][0];
export type OperationFor<M extends HttpMethod> = Extract<(typeof ENDPOINT_ROWS)[number], readonly [M, string, string]>[2];

/** S3 Control members transported as request headers rather than query parameters. */
export const HEADER_MEMBERS: ReadonlySet<string> = new Set(["x-amz-account-id"]);

export const DEFAULT_BASE_URL = "https://s3-control.us-east-1.amazonaws.com";

export interface SDKConfig {
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export interface ApiResponse {
  operationId: string;
  method: string;
  path: string;
  url: string;
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly operationId: string;

  constructor(status: number, body: string, operationId: string) {
    super(`S3 Control request ${operationId} failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export interface PathSplit {
  template: string;
  fragment: string;
}

export function splitPath(path: string): PathSplit {
  const index = path.indexOf("#");
  if (index < 0) return { template: path, fragment: "" };
  return { template: path.slice(0, index), fragment: path.slice(index + 1) };
}

export function pathParamNames(path: string): string[] {
  const { template } = splitPath(path);
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

export interface Member {
  name: string;
  value: string;
  header: boolean;
}

export function members(path: string): Member[] {
  const { fragment } = splitPath(path);
  if (!fragment) return [];
  return fragment.split("&").map((token) => {
    const eq = token.indexOf("=");
    const name = eq < 0 ? token : token.slice(0, eq);
    const value = eq < 0 ? "" : token.slice(eq + 1);
    return { name, value, header: HEADER_MEMBERS.has(name) };
  });
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, pathParams: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodePathValue(String(value));
  });
}

export function buildUrl(baseUrl: string, endpoint: Endpoint, options: RequestOptions = {}): URL {
  const { template } = splitPath(endpoint.path);
  const filled = buildPath(template, options.pathParams ?? {});
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const url = new URL(filled.startsWith("/") ? filled : `/${filled}`, base);
  const explicit = options.query ?? {};
  const parts: string[] = [];
  const used = new Set<string>();
  for (const member of members(endpoint.path)) {
    if (member.header) continue;
    const provided = explicit[member.name];
    if (member.value === "") {
      if (provided === undefined) continue;
      parts.push(`${encodeURIComponent(member.name)}=${encodeURIComponent(String(provided))}`);
      used.add(member.name);
      continue;
    }
    parts.push(`${encodeURIComponent(member.name)}=${encodeURIComponent(member.value)}`);
    used.add(member.name);
  }
  for (const [name, value] of Object.entries(explicit)) {
    if (value === undefined || used.has(name) || HEADER_MEMBERS.has(name)) continue;
    parts.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`);
  }
  url.search = parts.length > 0 ? parts.join("&") : "";
  return url;
}

export function buildHeaders(endpoint: Endpoint, defaults: Record<string, string>, options: RequestOptions): Headers {
  const headers = new Headers(defaults);
  for (const member of members(endpoint.path)) {
    if (!member.header) continue;
    const value =
      options.query?.[member.name] ?? options.pathParams?.[member.name] ?? options.headers?.[member.name];
    if (value !== undefined && String(value) !== "") headers.set(member.name, String(value));
  }
  for (const [name, value] of Object.entries(options.headers ?? {})) headers.set(name, value);
  return headers;
}

export class S3ControlClient {
  readonly baseUrl: string;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SDKConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 0;
    this.fetchImpl = config.fetch ?? fetch;
  }

  endpoint(operationId: OperationId): Endpoint {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) throw new Error(`Unknown operation: ${operationId}`);
    return found;
  }

  url(operationId: OperationId, options: RequestOptions = {}): URL {
    return buildUrl(this.baseUrl, this.endpoint(operationId), options);
  }

  async requestEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const headers = buildHeaders(endpoint, this.headers, options);
    const init: RequestInit = { method: endpoint.method, headers };
    if (options.body !== undefined) init.body = options.body;
    const signal = options.signal ?? (this.timeoutMs > 0 ? AbortSignal.timeout(this.timeoutMs) : undefined);
    if (signal) init.signal = signal;
    return this.fetchImpl(url, init);
  }

  async callEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<ApiResponse> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const response = await this.requestEndpoint(endpoint, options);
    const body = await response.text();
    return {
      operationId: endpoint.operationId,
      method: endpoint.method,
      path: endpoint.path,
      url: url.toString(),
      status: response.status,
      ok: response.ok,
      headers: Object.fromEntries(response.headers),
      body,
    };
  }

  request(operationId: OperationId, options: RequestOptions = {}): Promise<Response> {
    return this.requestEndpoint(this.endpoint(operationId), options);
  }

  call(operationId: OperationId, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.callEndpoint(this.endpoint(operationId), options);
  }

  async callOrThrow(operationId: OperationId, options: RequestOptions = {}): Promise<ApiResponse> {
    const result = await this.call(operationId, options);
    if (!result.ok) throw new ApiError(result.status, result.body, operationId);
    return result;
  }

  get(operationId: OperationFor<"GET">, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call(operationId, options);
  }

  put(operationId: OperationFor<"PUT">, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call(operationId, options);
  }

  post(operationId: OperationFor<"POST">, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call(operationId, options);
  }

  patch(operationId: OperationFor<"PATCH">, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call(operationId, options);
  }

  del(operationId: OperationFor<"DELETE">, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.call(operationId, options);
  }
}

export function createClient(config: SDKConfig = {}): S3ControlClient {
  return new S3ControlClient(config);
}
