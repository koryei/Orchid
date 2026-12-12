/**
 * Generic GitLab v3 client: one request pipeline for every endpoint of the
 * table, with retries, timeouts, form bodies and JSON parsing.
 */
import { ApiError, TimeoutError } from "./errors";
import {
  DEFAULT_BASE_URL,
  PATH_PARAM,
  RETRYABLE_STATUS,
  appendQuery,
  encodePathParam,
  sanitizeHeaderValue,
  sleep,
  toForm,
} from "./http";
import { OPERATIONS_BY_ID } from "./table";
import type {
  CallArgs,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  QueryValue,
  RawResponse,
} from "./types";

/**
 * Typed client for the GitLab v3 API.
 *
 * @example
 * const client = new OrchidClient({ privateToken: process.env.GITLAB_TOKEN });
 * const projects = await client.call("getV3Projects", { query: { per_page: 20 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly privateToken: string | undefined;
  private readonly tokenQueryParam: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.privateToken = options.privateToken;
    this.tokenQueryParam = options.tokenQueryParam;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, options.maxRetries ?? 2);
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, QueryValue | readonly QueryValue[]>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(PATH_PARAM, (_match, name: string) => {
      const value = pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathParam(name, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    if (this.tokenQueryParam && this.privateToken) {
      url.searchParams.set(this.tokenQueryParam, this.privateToken);
    }
    return url;
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const endpoint = OPERATIONS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.invoke<T>(endpoint, args);
  }

  /** Execute an operation and return the unwrapped response envelope. */
  async requestRaw(operationId: string, args: CallArgs = {}): Promise<RawResponse> {
    const endpoint = OPERATIONS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.invokeRaw(endpoint, args);
  }

  /** Execute an explicit method/path pair (path may contain `{param}` placeholders). */
  async invoke<T = unknown>(endpoint: EndpointSpec, args: CallArgs = {}): Promise<T> {
    const raw = await this.invokeRaw(endpoint, args);
    return raw.data as T;
  }

  private async invokeRaw(endpoint: EndpointSpec, args: CallArgs): Promise<RawResponse> {
    const url = this.buildUrl(endpoint.path, args.path, args.query);
    const method = endpoint.method;
    const hasBody = args.form !== undefined || args.body !== undefined;
    const callerSignal = args.options?.signal;
    let lastError: unknown = undefined;

    if (callerSignal?.aborted) {
      throw new TimeoutError(`Request aborted before start: ${method} ${endpoint.path}`, false);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(args.options?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.privateToken && !this.tokenQueryParam) {
          headers.set("PRIVATE-TOKEN", sanitizeHeaderValue(this.privateToken));
        }
        headers.set("Accept", "application/json");
        let payload: string | FormData | undefined;
        if (args.form !== undefined) {
          payload = args.form;
        } else if (args.body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          payload = toForm(args.body).toString();
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody && payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const data = this.parseBody(text, response.ok, response.status);
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
          data,
        };
        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${endpoint.path}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const aborted = timedOut || callerSignal?.aborted === true;
        const normalized =
          aborted && error instanceof Error
            ? new TimeoutError(
                timedOut
                  ? `Request timed out after ${this.timeoutMs}ms: ${method} ${endpoint.path}`
                  : `Request aborted: ${method} ${endpoint.path}`,
                timedOut
              )
            : error;
        lastError = normalized;
        const retryable = !callerSignal?.aborted && attempt < this.maxRetries;
        if (retryable) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw normalized;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${endpoint.path}`);
  }

  private parseBody(text: string, ok: boolean, status: number): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError(`Malformed JSON response (${status})`, status, text);
      }
      return text;
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return Math.min(this.baseDelayMs * Math.pow(2, attempt), this.maxDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
