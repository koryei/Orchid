import { ENDPOINTS } from "./endpoints";
import type { EndpointRow } from "./endpoints/types";

export type { EndpointRow };

export type EndpointManifestEntry = {
  method: string;
  path: string;
  operationId: string;
};

export const SDK_ENDPOINTS: EndpointManifestEntry[] = ENDPOINTS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

export const DEFAULT_BASE_URL = "https://walletobjects.googleapis.com";

export type QueryValue = string | number | boolean | undefined | null;

export type RequestOptions = {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

export type ClientOptions = {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
};

export class WalletObjectsApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`Wallet Objects API request failed with status ${status}: ${body.slice(0, 200)}`);
    this.name = "WalletObjectsApiError";
    this.status = status;
    this.body = body;
  }
}

export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  const re = /\{([^{}]+)\}/g;
  let match = re.exec(template);
  while (match) {
    const name = match[1];
    if (name) names.push(name);
    match = re.exec(template);
  }
  return names;
}

export function fillPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^{}]+)\}/g, (_whole: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

export function buildUrl(baseUrl: string, template: string, options: RequestOptions = {}): string {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const url = new URL(base + fillPath(template, options.pathParams));
  const query = options.query;
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export class WalletObjectsClient {
  readonly baseUrl: string;
  readonly accessToken: string | undefined;
  readonly apiKey: string | undefined;
  readonly fetchImpl: typeof fetch;
  readonly defaultHeaders: Record<string, string>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.defaultHeaders = options.headers ?? {};
  }

  async request(method: string, template: string, options: RequestOptions = {}): Promise<unknown> {
    const query: Record<string, QueryValue> = { ...options.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, template, { ...options, query });
    const headers = new Headers({ accept: "application/json" });
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      headers.set(key, value);
    }
    if (options.headers) {
      for (const [key, value] of Object.entries(options.headers)) {
        headers.set(key, value);
      }
    }
    if (this.accessToken !== undefined && !headers.has("authorization")) {
      headers.set("authorization", `Bearer ${this.accessToken}`);
    }
    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      init.body = JSON.stringify(options.body);
    }
    if (options.signal !== undefined) {
      init.signal = options.signal;
    }
    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    if (!response.ok) {
      throw new WalletObjectsApiError(response.status, text);
    }
    if (text.length === 0) return undefined;
    return JSON.parse(text) as unknown;
  }

  call(endpoint: EndpointRow, options: RequestOptions = {}): Promise<unknown> {
    return this.request(endpoint.method, endpoint.path, options);
  }

  callByOperationId(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const endpoint = ENDPOINTS.find((row) => row.operationId === operationId);
    if (!endpoint) {
      throw new Error(`unknown operationId "${operationId}"`);
    }
    return this.call(endpoint, options);
  }
}

export function createClient(options: ClientOptions = {}): WalletObjectsClient {
  return new WalletObjectsClient(options);
}
