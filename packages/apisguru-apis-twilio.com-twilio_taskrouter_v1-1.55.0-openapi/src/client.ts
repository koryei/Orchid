import { ENDPOINTS } from "./endpoints/index.js";
import {
  ApiError,
  fillPath,
  pathParamNames,
  type ClientConfig,
  type HttpResult,
  type PathParams,
  type RequestOptions,
  type SdkEndpoint,
} from "./types.js";

export const DEFAULT_BASE_URL = "https://taskrouter.twilio.com";

/** Manifest of every operation exposed by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const ENDPOINT_INDEX: Map<string, { method: string; path: string; query: readonly string[] }> = new Map(
  ENDPOINTS.map(([method, path, operationId, query]) => [
    operationId,
    { method, path, query: query ?? [] },
  ])
);

/** Encode a query object, keeping only declared names and dropping empties. */
function buildQuery(
  allowed: readonly string[],
  values: Record<string, string | number | boolean | undefined> | undefined
): string {
  if (!values) return "";
  const params = new URLSearchParams();
  for (const name of allowed) {
    const value = values[name];
    if (value === undefined || value === null) continue;
    params.append(name, String(value));
  }
  return params.toString();
}

/** Encode a form body using the same empty-value rules as the query string. */
function buildBody(
  values: Record<string, string | number | boolean | undefined> | undefined
): string | undefined {
  if (!values) return undefined;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  const encoded = params.toString();
  return encoded.length > 0 ? encoded : undefined;
}

/** Zero-dependency TaskRouter client built on fetch/URL/Headers/AbortController. */
export class TaskRouterClient {
  readonly baseUrl: string;
  private readonly auth: string;
  private readonly doFetch: typeof fetch;

  constructor(config: ClientConfig) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.auth = `Basic ${btoa(`${config.accountSid}:${config.authToken}`)}`;
    this.doFetch = config.fetch ?? fetch;
  }

  /** Resolve an operation id into its method, templated path and query names. */
  describe(operationId: string): { method: string; path: string; query: readonly string[] } {
    const entry = ENDPOINT_INDEX.get(operationId);
    if (!entry) throw new Error(`unknown operation: ${operationId}`);
    return entry;
  }

  /** Perform one HTTP call against the API. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: PathParams = {},
    options: RequestOptions = {}
  ): Promise<HttpResult<T>> {
    const url = new URL(`${this.baseUrl}${fillPath(path, params)}`);
    for (const [key, value] of new URLSearchParams(
      buildQuery(this.describeQuery(method, path), options.query)
    )) {
      url.searchParams.append(key, value);
    }

    const headers = new Headers({ Authorization: this.auth, Accept: "application/json" });
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }

    const payload = buildBody(options.body);
    if (payload !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
    }

    const init: RequestInit = { method, headers };
    if (payload !== undefined && method !== "GET" && method !== "HEAD") init.body = payload;
    if (options.signal) init.signal = options.signal;

    const response = await this.doFetch(url.toString(), init);
    const text = await response.text();
    let data: unknown = undefined;
    if (text.length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      throw new ApiError(response.status, `${method} ${path} failed with ${response.status}`, data);
    }
    return {
      status: response.status,
      ok: response.ok,
      headers: response.headers,
      data: data as T,
    };
  }

  private describeQuery(method: string, path: string): readonly string[] {
    for (const entry of ENDPOINT_INDEX.values()) {
      if (entry.method === method && entry.path === path) return entry.query;
    }
    return [];
  }

  /** Call an operation by id, deriving path parameters from `params`. */
  async call<T = unknown>(
    operationId: string,
    params: PathParams = {},
    options: RequestOptions = {}
  ): Promise<HttpResult<T>> {
    const entry = this.describe(operationId);
    for (const name of pathParamNames(entry.path)) {
      if (params[name] === undefined) throw new Error(`missing path parameter: ${name}`);
    }
    return this.request<T>(entry.method, entry.path, params, options);
  }
}

/** Convenience factory mirroring the class constructor. */
export function createClient(config: ClientConfig): TaskRouterClient {
  return new TaskRouterClient(config);
}
