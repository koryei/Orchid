import { ENDPOINT_TABLE, pathParamNames, type EndpointRow } from "./endpoints/index";

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  readonly query?: Record<string, string | number | boolean | undefined>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

export interface ApiResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly data: unknown;
}

export interface ClientOptions {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly apiSecret?: string;
  readonly fetch?: typeof fetch;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Orchid API request failed with status ${status}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_TABLE.map((row: EndpointRow) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

const DEFAULT_BASE_URL = "https://api.combell.com/v2";

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function buildQuery(query: Record<string, string | number | boolean | undefined> | undefined): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    search.append(key, String(value));
  }
  const text = search.toString();
  return text.length > 0 ? `?${text}` : "";
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export function createClient(options: ClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const doFetch = options.fetch ?? fetch;

  async function request(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    opts: RequestOptions = {}
  ): Promise<ApiResponse> {
    const url = `${baseUrl}${fillPath(pathTemplate, pathParams)}${buildQuery(opts.query)}`;
    const headers: Record<string, string> = { Accept: "application/json", ...opts.headers };
    const init: RequestInit = { method, headers };
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    if (opts.signal) init.signal = opts.signal;
    if (options.apiKey) headers["X-Orchid-Api-Key"] = options.apiKey;

    const response = await doFetch(url, init);
    const data = await readBody(response);
    const result: ApiResponse = { status: response.status, ok: response.ok, headers: response.headers, data };
    if (!response.ok) {
      throw new OrchidApiError(response.status, data);
    }
    return result;
  }

  return {
    baseUrl,
    request,
    call(operationId: string, pathParams: Record<string, string> = {}, opts: RequestOptions = {}) {
      const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === operationId);
      if (!endpoint) {
        throw new Error(`Unknown operation: ${operationId}`);
      }
      return request(endpoint.method, endpoint.path, pathParams, opts);
    },
    methods: buildMethods(request),
  };
}

type RequestFn = (
  method: string,
  pathTemplate: string,
  pathParams: Record<string, string>,
  opts?: RequestOptions
) => Promise<ApiResponse>;

function buildMethods(request: RequestFn): Record<string, (params?: Record<string, string>, opts?: RequestOptions) => Promise<ApiResponse>> {
  const methods: Record<string, (params?: Record<string, string>, opts?: RequestOptions) => Promise<ApiResponse>> = {};
  for (const row of ENDPOINT_TABLE) {
    const [method, path, operationId] = row;
    methods[operationId] = (params: Record<string, string> = {}, opts: RequestOptions = {}) =>
      request(method, path, params, opts);
  }
  return methods;
}

export function requiredPathParams(path: string): string[] {
  return pathParamNames(path);
}
