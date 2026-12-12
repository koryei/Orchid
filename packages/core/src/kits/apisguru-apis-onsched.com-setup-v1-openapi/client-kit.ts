/**
 * Request engine of the OnSched Setup SDK: URL building, one generic request
 * function with bounded retries, and the prototype-method installer that turns
 * the endpoint table into named helpers.
 */

import type { EndpointSpec, FetchLike, OperationParams, PathValue, QueryValue, RequestOptions } from "./types";
import { pathParams } from "./endpoints-kit";
import {
  encodePathValue,
  isBlockedHost,
  redactSecrets,
  sanitizeBody,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQueryEntries,
} from "./security";

/** Default API origin of the OnSched Setup API. */
export const BASE_URL = "https://sandbox-api.onsched.com";

/** Statuses worth retrying: throttling plus transient gateway failures. */
const RETRYABLE = new Set([429, 502, 503, 504]);

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Everything one request needs beyond the operation itself. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly token: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeout: number;
  readonly retries: number;
  readonly baseDelay: number;
  readonly fetchFn: FetchLike;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function redactError(error: unknown, secrets: readonly (string | undefined)[]): unknown {
  if (error instanceof Error) {
    error.message = redactSecrets(error.message, secrets);
  }
  return error;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, values: Record<string, PathValue> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = values?.[rawName];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${rawName}`);
    }
    return encodePathValue(rawName, value);
  });
}

/** Build a same-origin URL for a known endpoint path (SSRF and traversal guarded). */
export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const base = baseUrl.replace(/\/$/, "");
  const origin = new URL(base);
  if (origin.protocol !== "https:" && origin.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${origin.protocol}`);
  }
  if (isBlockedHost(origin.hostname)) {
    throw new Error("Blocked host (SSRF protection)");
  }
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.origin !== origin.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of sanitizeQueryEntries(query ?? {})) {
    url.searchParams.set(key, value);
  }
  return url;
}

function retryDelay(response: Response, attempt: number, baseDelay: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelay * (attempt + 1);
}

/** Execute one operation with retries, timeouts and hardening. */
export async function requestOperation<T>(
  cfg: TransportConfig,
  method: string,
  pathTemplate: string,
  params: OperationParams = {},
  options: RequestOptions = {}
): Promise<T> {
  const path = fillPath(pathTemplate, params.path);
  const url = buildUrl(cfg.baseUrl, path, params.query);
  const verb = method.toUpperCase();
  const hasBody = params.body !== undefined && verb !== "GET" && verb !== "HEAD";
  const body = hasBody ? sanitizeBody(params.body) : undefined;
  const secrets: (string | undefined)[] = [cfg.token];
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= cfg.retries; attempt += 1) {
    if (options.signal?.aborted) {
      throw lastError ?? new Error(`Request aborted: ${verb} ${path}`);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeout);
    const forward = (): void => controller.abort();
    options.signal?.addEventListener("abort", forward, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(cfg.headers)) {
        headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (cfg.token) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(cfg.token)}`);
      }
      const init: RequestInit = { method: verb, headers, signal: controller.signal };
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(body);
      }
      const response = await cfg.fetchFn(url, init);
      const parsed = parseBody(await response.text(), response.ok);
      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE.has(response.status) && attempt < cfg.retries) {
        await sleep(retryDelay(response, attempt, cfg.baseDelay));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      lastError = error;
      if (options.signal?.aborted) {
        throw error;
      }
      if (attempt < cfg.retries) {
        await sleep(cfg.baseDelay * (attempt + 1));
        continue;
      }
      throw redactError(error, secrets);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forward);
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error(`Request failed: ${verb} ${path}`);
}

/** Shape of the client a named method is installed on. */
export interface OperationCaller {
  call<T = unknown>(
    method: string,
    pathTemplate: string,
    params?: OperationParams,
    options?: RequestOptions
  ): Promise<T>;
}

type NamedMethod = (this: OperationCaller, ...args: unknown[]) => unknown;

function isRequestOptions(value: unknown): value is RequestOptions {
  return typeof value === "object" && value !== null && "signal" in value;
}

/** Build the positional helper of one endpoint: path..., body?, query?, options?. */
export function namedMethod(endpoint: EndpointSpec): NamedMethod {
  const placeholders = pathParams(endpoint.path);
  const acceptsBody = endpoint.method !== "GET" && endpoint.method !== "HEAD";
  return function (this: OperationCaller, ...args: unknown[]): unknown {
    const path: Record<string, PathValue> = {};
    for (let index = 0; index < placeholders.length; index += 1) {
      path[placeholders[index] ?? ""] = args[index] as PathValue;
    }
    let cursor = placeholders.length;
    const params: OperationParams = { path };
    if (acceptsBody && cursor < args.length) {
      params.body = args[cursor];
      cursor += 1;
    }
    const candidate = args[cursor];
    if (candidate !== undefined && !isRequestOptions(candidate)) {
      params.query = candidate as Record<string, QueryValue>;
      cursor += 1;
    }
    return this.call(
      endpoint.method,
      endpoint.path,
      params,
      (args[cursor] ?? {}) as RequestOptions
    );
  };
}

/** Install one named helper per endpoint on the given prototype object. */
export function installNamedMethods(
  target: object,
  endpoints: readonly EndpointSpec[]
): void {
  const named = target as unknown as Record<string, NamedMethod>;
  for (const endpoint of endpoints) {
    named[endpoint.operationId] = namedMethod(endpoint);
  }
}
