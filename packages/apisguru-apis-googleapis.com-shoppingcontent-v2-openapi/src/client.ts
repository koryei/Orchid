/**
 * Zero-dependency TypeScript SDK for the Google Content API for Shopping (v2).
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import { ROWS_1 } from "./endpoints/part-1";
import { ROWS_2 } from "./endpoints/part-2";

/** One endpoint row: [HTTP method, OpenAPI path, operationId]. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Public endpoint descriptor exported by the SDK. */
export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Options accepted by a single API request. */
export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined | null | Array<string | number>>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for an {@link OrchidClient} instance. */
export interface OrchidClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
}

/** Error raised for non-2xx responses. */
export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://shoppingcontent.googleapis.com/content/v2";

/** Every endpoint of the specification, in table order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ROWS_1, ...ROWS_2];

/** Machine-readable manifest of every supported (method, path) pair. */
export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Path parameter names of an OpenAPI path template, e.g. `{merchantId}`. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(path);
  while (match !== null) {
    if (match[1]) names.push(match[1]);
    match = re.exec(path);
  }
  return names;
}

function encodeValue(value: string | number): string {
  return encodeURIComponent(String(value));
}

/** Expands a path template with the given parameters. */
export function expandPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_full, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`Missing path parameter "${name}" for ${template}`);
    return encodeValue(value);
  });
}

function appendQuery(url: URL, query: RequestOptions["query"]): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.append(key, String(value));
    }
  }
}

/** Generic, table-driven client for the Content API for Shopping. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OrchidClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { accept: "application/json", ...(options.headers ?? {}) };
    this.fetchImpl = options.fetch ?? fetch;
  }

  /** Executes one request described by an endpoint row or operation path. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<unknown> {
    const url = new URL(this.baseUrl + expandPath(path, options.pathParams));
    appendQuery(url, options.query);
    const headers = new Headers({ ...this.defaultHeaders, ...(options.headers ?? {}) });
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      payload = JSON.stringify(options.body);
    }
    const response = await this.fetchImpl(url.toString(), {
      method: method.toUpperCase(),
      headers,
      body: payload,
      signal: options.signal,
    });
    const text = await response.text();
    let parsed: unknown = text;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    } else {
      parsed = undefined;
    }
    if (!response.ok) {
      throw new OrchidApiError(response.status, `HTTP ${response.status} for ${method} ${path}`, parsed);
    }
    return parsed;
  }

  /** Executes an endpoint by operationId, e.g. `content.accounts.list`. */
  async call(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const row = ENDPOINT_ROWS.find((entry) => entry[2] === operationId);
    if (!row) throw new Error(`Unknown operationId "${operationId}"`);
    return this.request(row[0], row[1], options);
  }
}
