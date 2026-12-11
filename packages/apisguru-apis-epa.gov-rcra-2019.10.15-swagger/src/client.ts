import { ENDPOINT_ROWS, type EndpointRow } from "./endpoints/table";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;
export type HttpMethod = "GET" | "POST";

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: QueryParams;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

export interface SdkResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
  json<T = unknown>(): T;
}

export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientOptions {
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
  readonly headers?: Record<string, string>;
}

export const DEFAULT_BASE_URL = "https://echodata.epa.gov/echo";

export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = ENDPOINT_ROWS.map((row: EndpointRow) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

function appendQuery(url: URL, query: QueryParams | undefined): void {
  if (!query) return;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    url.searchParams.append(key, String(value));
  }
}

function encodeForm(body: QueryParams): URLSearchParams {
  const form = new URLSearchParams();
  for (const key of Object.keys(body)) {
    const value = body[key];
    if (value === undefined || value === null) continue;
    form.append(key, String(value));
  }
  return form;
}

function joinUrl(base: string, path: string): string {
  const root = base.endsWith("/") ? base.slice(0, -1) : base;
  return `${root}${path.startsWith("/") ? path : `/${path}`}`;
}

export class RcraError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "RcraError";
    this.status = status;
    this.body = body;
  }
}

export class RcraClient {
  readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultHeaders: Record<string, string>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.defaultHeaders = { Accept: "application/json", ...(options.headers ?? {}) };
  }

  async request(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<SdkResponse> {
    const url = new URL(joinUrl(this.baseUrl, path));
    const isFormBody = method === "POST" && options.body !== undefined;
    if (!isFormBody) appendQuery(url, options.query);

    const headers = new Headers(this.defaultHeaders);
    for (const key of Object.keys(options.headers ?? {})) {
      const value = options.headers?.[key];
      if (value !== undefined) headers.set(key, value);
    }

    let payload: string | undefined;
    if (isFormBody && options.body) {
      payload = encodeForm(options.body).toString();
      headers.set("Content-Type", "application/x-www-form-urlencoded");
    }

    const init: RequestInit = { method, headers };
    if (payload !== undefined) init.body = payload;
    if (options.signal !== undefined) init.signal = options.signal;

    const response = await this.fetchImpl(url.toString(), init);
    const text = await response.text();
    return {
      status: response.status,
      ok: response.ok,
      headers: response.headers,
      text,
      json<T = unknown>(): T {
        return JSON.parse(text) as T;
      },
    };
  }

  async call(operationId: string, options: RequestOptions = {}): Promise<SdkResponse> {
    const row = ENDPOINT_ROWS.find((candidate) => candidate.operationId === operationId);
    if (!row) throw new RcraError(`unknown operation "${operationId}"`, 0, "");
    const response = await this.request(row.method, row.path, options);
    if (!response.ok) {
      throw new RcraError(`${row.method} ${row.path} failed with ${response.status}`, response.status, response.text);
    }
    return response;
  }
}

export function createClient(options: ClientOptions = {}): RcraClient {
  return new RcraClient(options);
}
