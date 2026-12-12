/**
 * Table-driven transport for the Amazon Route 53 SDK.
 *
 * Every operation is one row of a compact route table. A single generic
 * request function resolves the path template, splits the flat input object
 * into path parameters, query parameters and a JSON body, and installs one
 * thin method per row so the surface stays complete without a hand-written
 * wrapper for each endpoint.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";
import type { JsonObject } from "./types";
import type { RequestOptions } from "./methods";

/** One `[method, path template, operationId]` route of the API surface. */
export type Route = readonly [method: string, path: string, operationId: string];

/** Configuration shared by every Route 53 client. */
export interface Route53ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Route53ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "Route53ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Origin of the public Route 53 API. */
export const DEFAULT_BASE_URL = "https://route53.amazonaws.com";

/** Path prefix shared by every Route 53 operation. */
export const API_PATH_PREFIX = "/2013-04-01";

/** Acronyms that AWS spells in capitals but a method name spells in title case. */
const ACRONYMS: ReadonlyArray<readonly [string, string]> = [
  ["DNSSEC", "Dnssec"],
  ["VPC", "Vpc"],
  ["DNS", "Dns"],
];

/** `GetDNSSEC` becomes `getDnssec`, the method naming convention of the SDK. */
export function methodName(operationId: string): string {
  let name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  for (const [acronym, title] of ACRONYMS) {
    name = name.split(acronym).join(title);
  }
  return name;
}

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Expands the route table into the public endpoint manifest. */
export function toEndpoints(
  rows: readonly Route[],
  prefix: string = API_PATH_PREFIX
): EndpointSpec[] {
  return rows.map(([method, path, operationId]) => ({
    method,
    path: prefix + path,
    operationId,
  }));
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client base for the Amazon Route 53 API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place, and every endpoint method is installed from
 * the route table so each OpenAPI path and operation id is stored once.
 */
export class Route53ClientBase {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly rows: readonly Route[];
  private readonly prefix: string;

  constructor(config: Route53ClientConfig = {}, rows: readonly Route[] = [], prefix: string = API_PATH_PREFIX) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.rows = rows;
    this.prefix = prefix;
    const target = this as unknown as Record<string, unknown>;
    rows.forEach(([, , operationId], index) => {
      target[methodName(operationId)] = (
        input?: JsonObject,
        options?: RequestOptions
      ): Promise<unknown> => this.call(index, input ?? {}, options);
    });
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /**
   * Runs route `i`: fields named by the path template become path parameters,
   * the remaining fields become the query string on `GET` and the JSON
   * request body otherwise.
   */
  private async call<T>(i: number, input: JsonObject, options?: RequestOptions): Promise<T> {
    const row = this.rows[i];
    if (row === undefined) {
      throw new Error(`Unknown route index: ${i}`);
    }
    const [method, template, operationId] = row;
    const { path, fragmentKeys } = splitTemplate(template);
    const names = path.match(/\{([^}]+)\}/g)?.map((name) => name.slice(1, -1)) ?? [];
    const pathParams: Record<string, string> = {};
    const query: QueryParams = {};
    const body: JsonObject = {};
    for (const [key, value] of Object.entries(input)) {
      if (names.includes(key)) {
        if (value !== undefined) {
          pathParams[key] = String(value);
        }
      } else if (method === "GET") {
        query[key] = value as QueryParams[string];
      } else {
        body[key] = value;
      }
    }
    for (const key of fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(this.prefix + path, pathParams), query);
    const payload = Object.keys(body).length === 0 ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if ([429, 500, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new Route53ApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof Route53ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Creates a client base with the given configuration and route table. */
export function createRoute53Client(
  config: Route53ClientConfig = {},
  rows: readonly Route[] = []
): Route53ClientBase {
  return new Route53ClientBase(config, rows);
}
