import type {
  ClientConfig,
  Endpoint,
  EndpointParams,
  HttpMethod,
  Operation,
  RequestOptions,
  SdkClient,
  SdkResponse,
} from "./types.js";
import { API_VERSION, ENDPOINTS, actionName, pathParamNames } from "./endpoints/index.js";

export type {
  ClientConfig,
  Endpoint,
  EndpointParams,
  HttpMethod,
  Operation,
  RequestOptions,
  SdkClient,
  SdkResponse,
} from "./types.js";

export const SDK_ENDPOINTS: ReadonlyArray<{ method: string; path: string; operationId: string }> =
  ENDPOINTS.map((endpoint) => ({
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
  }));

export const DEFAULT_BASE_URL = "https://sqs.us-east-1.amazonaws.com";

const RETRYABLE: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

const fillPath = (path: string, params: EndpointParams): string =>
  path.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === undefined ? whole : encodeURIComponent(String(value));
  });

const appendParams = (target: URLSearchParams, params: EndpointParams | undefined): void => {
  if (!params) return;
  for (const key of Object.keys(params)) {
    const value = params[key];
    if (value === undefined) continue;
    target.append(key, String(value));
  }
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const retryAfterMs = (headers: Headers, fallback: number): number => {
  const raw = headers.get("retry-after");
  if (!raw) return fallback;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(raw);
  if (Number.isNaN(date)) return fallback;
  return Math.max(0, date - Date.now());
};

export const createClient = (config: ClientConfig): SdkClient => {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const doFetch = config.fetch ?? globalThis.fetch;
  const maxRetries = config.maxRetries ?? 2;
  const retryDelayMs = config.retryDelayMs ?? 50;
  const defaultHeaders: Record<string, string> = config.headers ?? {};

  const request = async (
    method: HttpMethod,
    path: string,
    options: RequestOptions = {}
  ): Promise<SdkResponse> => {
    const url = new URL(`${baseUrl}${fillPath(path, options.pathParams ?? {})}`);
    const action = actionName(path);
    if (action.length > 0) {
      url.searchParams.set("Action", action);
      url.searchParams.set("Version", API_VERSION);
    }
    appendParams(url.searchParams, options.query);

    const headers = new Headers(defaultHeaders);
    for (const key of Object.keys(options.headers ?? {})) {
      headers.set(key, (options.headers ?? {})[key] ?? "");
    }
    const hasBody = options.body !== undefined;
    if (hasBody && !headers.has("content-type")) {
      headers.set("content-type", "application/x-www-form-urlencoded");
    }

    const attempt = async (remaining: number): Promise<SdkResponse> => {
      const response = await doFetch(url.toString(), {
        method,
        headers,
        body: hasBody ? options.body : undefined,
        signal: options.signal,
      });
      const text = await response.text();
      const result: SdkResponse = {
        status: response.status,
        ok: response.ok,
        headers: response.headers,
        text,
        json: <T>() => JSON.parse(text) as T,
      };
      if (RETRYABLE.has(response.status) && remaining > 0) {
        await sleep(retryAfterMs(response.headers, retryDelayMs * (maxRetries - remaining + 1)));
        return attempt(remaining - 1);
      }
      return result;
    };

    return attempt(maxRetries);
  };

  const operations: Record<string, Operation> = {};
  for (const endpoint of ENDPOINTS) {
    operations[endpoint.operationId] = (options?: RequestOptions) =>
      request(endpoint.method, endpoint.path, options);
  }

  const call = (operationId: string, options?: RequestOptions): Promise<SdkResponse> => {
    const operation = operations[operationId];
    if (!operation) {
      return Promise.reject(new Error(`unknown operation: ${operationId}`));
    }
    return operation(options);
  };

  return { request, operations, call };
};

export const createSqsClient = (config: Partial<ClientConfig> = {}): SdkClient =>
  createClient({
    baseUrl: config.baseUrl ?? DEFAULT_BASE_URL,
    headers: config.headers,
    fetch: config.fetch,
    maxRetries: config.maxRetries,
    retryDelayMs: config.retryDelayMs,
  });

export const requiredPathParams = (path: string): readonly string[] => pathParamNames(path);
