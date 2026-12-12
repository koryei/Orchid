/**
 * Request engine for the Azure Consumption SDK.
 *
 * One generic request function serves every operation: it builds an
 * origin-locked URL, validates headers, applies a per-attempt timeout, retries
 * throttled or transient failures with `Retry-After`-aware backoff, and decodes
 * the JSON payload.
 */

import type { ClientConfig, ConsumptionApi, CommonParams } from "./params";
import type { FetchLike, QueryValue } from "./client-kit";
import {
  backoffDelay,
  isAborted,
  isUnsafeKey,
  parseRetryAfter,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeValue,
  scrubHeaderValue,
} from "./security";
import { fillPath, methodName, ROUTES } from "./routes";
import type { OAuthTokenManager } from "./oauth";
import { TokenRefreshError } from "./oauth";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-03-31";

/** Projects an SDK paging parameter onto its OData query name (`$filter`, ...). */
const QUERY_PREFIX: Readonly<Record<string, boolean>> = {
  filter: true,
  top: true,
  skiptoken: true,
  expand: true,
  apply: true,
};

/** Diagnostic response headers copied into an error message. */
const DIAGNOSTIC_HEADERS = ["x-ms-retry-after-ms", "x-ms-error-occurred", "retry-after-ms"];

/** Longest accepted single request parameter value. */
const MAX_PARAM_LENGTH = 4096;
/** Longest accepted response body (10 MiB) before parsing is refused. */
const MAX_BODY_LENGTH = 10 * 1024 * 1024;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Request parameters understood by the generic dispatcher. */
type RequestParams = CommonParams & { readonly body?: unknown };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/** Read a response body, refusing oversized payloads before they are parsed. */
async function readBody(response: Response): Promise<string> {
  const text = await response.text();
  if (text.length > MAX_BODY_LENGTH) {
    throw new ApiError("Response body too large", response.status, undefined);
  }
  return text;
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * The operation methods are generated from the route table in the constructor,
 * so every endpoint shares one request path and one wrapper implementation.
 */
export class ConsumptionClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly basePath: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenManager: OAuthTokenManager | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientConfig = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = new URL(this.baseUrl);
    this.origin = parsed.origin;
    this.basePath = parsed.pathname;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenManager = options.tokenManager;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const generated = this as unknown as Record<string, (params?: RequestParams) => Promise<unknown>>;
    for (const [method, path, operationId] of ROUTES) {
      generated[methodName(operationId)] = (params?: RequestParams) =>
        this.request(method, path, params ?? {});
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/[\u0000-\u001f\u007f]/.test(relative)) {
      throw new Error("Control character in request path");
    }
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Invalid request path");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(this.basePath)) {
      throw new Error("URL path escaped the base path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_PARAM_LENGTH) {
          throw new Error(`Query parameter too long: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Send one OpenAPI operation and decode its JSON payload. */
  async request<T>(method: string, path: string, params: RequestParams = {}): Promise<T> {
    const response = await this.send(method, path, params, params.body);
    if (response.status === 204) {
      return undefined as T;
    }
    return decode<T>(await readBody(response));
  }

  private async send(method: string, path: string, params: CommonParams, body?: unknown): Promise<Response> {
    const query: Record<string, QueryValue> = { "api-version": params.apiVersion ?? this.apiVersion };
    const bag = params as Record<string, unknown>;
    for (const key of Object.keys(bag)) {
      const value = bag[key];
      if (QUERY_PREFIX[key] === true && (typeof value === "string" || typeof value === "number")) {
        query[`$${key}`] = value;
      }
    }
    if (bag.grain !== undefined) {
      query.grain = bag.grain as QueryValue;
    }
    const url = this.buildUrl(fillPath(path, bag), query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeValue(body));
    const callerSignal = params.signal;
    const where = `${method} ${path}`;

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new ApiError(`Request aborted by caller for ${where}`, 0, undefined);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.authorization();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await readBody(response);
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
        }
        const transient = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (transient && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.httpMessage(where, response), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof TokenRefreshError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw new ApiError(`Request aborted by caller for ${where}`, 0, error);
        }
        if (controller.signal.aborted) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms for ${where}`, 0, error);
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffDelay(this.baseDelayMs, attempt, this.maxDelayMs));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private async authorization(): Promise<string | undefined> {
    const token = this.tokenManager === undefined ? this.accessToken : await this.tokenManager.getToken();
    return token === undefined ? undefined : scrubHeaderValue(token);
  }

  private httpMessage(where: string, response: Response): string {
    const suffix: string[] = [];
    response.headers.forEach((value, key) => {
      if (DIAGNOSTIC_HEADERS.includes(key.toLowerCase())) {
        suffix.push(`${key.toLowerCase()}=${scrubHeaderValue(value)}`);
      }
    });
    const base = `HTTP ${response.status} for ${where}`;
    return redactSecrets(suffix.length > 0 ? `${base} (${suffix.join(", ")})` : base);
  }

  private retryDelay(response: Response, attempt: number): number {
    const hinted = parseRetryAfter(response);
    return hinted === undefined ? backoffDelay(this.baseDelayMs, attempt, this.maxDelayMs) : Math.min(hinted, this.maxDelayMs);
  }
}

/** The client exposes every typed operation declared in `ConsumptionApi`. */
export interface ConsumptionClient extends ConsumptionApi {}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientConfig = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
