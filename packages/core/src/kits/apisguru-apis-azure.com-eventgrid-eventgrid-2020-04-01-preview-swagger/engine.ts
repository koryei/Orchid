/**
 * Table-driven SDK client for the Azure Event Grid management API.
 *
 * One generic `request` engine performs every call; each operation is a row of
 * the route table. The typed method surface is declared in `operations.ts` and
 * installed on the class here with a loop.
 */

import {
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  R,
  expand,
  type PathParams,
  type PathValue,
  type QueryValue,
} from "./client";
import {
  ApiError,
  CONTROL_CHARS,
  MAX_BODY_BYTES,
  PLACEHOLDER,
  RETRYABLE_STATUS,
  SCOPE_PARAM,
  ValidationError,
  assertSafePayload,
  methodName,
  parseBody,
  safeError,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeScopeParam,
  sleep,
} from "./hardening";
import type { ClientOptions, FetchLike, ListParams, RequestOptions } from "./models";
import type { OperationsSurface } from "./operations";

type DynamicMethod = (...args: readonly unknown[]) => Promise<unknown>;

/**
 * Typed client for the Azure Event Grid management API.
 *
 * Every operation method is generated from the route table in the
 * constructor; the merged interface supplies their static types, which are
 * erased at build time.
 *
 * @example
 * const client = new OrchidClient({ getAuthHeader: () => `Bearer ${accessToken}` });
 * const topics = await client.topicsListByResourceGroup("sub-id", "example-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    const configured: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      configured[sanitizeHeaderName(name)] = value;
    }
    this.headers = configured;
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const self = this as unknown as Record<string, DynamicMethod>;
    for (const [method, template, operationId, kind] of R) {
      const path = expand(template);
      const arity = (path.match(/\{/g) ?? []).length;
      self[methodName(operationId)] = (...args: readonly unknown[]) => {
        const pathParams: PathParams = {};
        let index = 0;
        for (const match of path.matchAll(PLACEHOLDER)) {
          const value = args[index++] as PathValue | undefined;
          if (value !== undefined) {
            pathParams[match[1] as string] = value;
          }
        }
        const rest = args.slice(arity);
        const options = (kind === 0 ? rest[0] : rest[1]) as RequestOptions | undefined;
        const query: Record<string, QueryValue> = { "api-version": this.apiVersion };
        if (kind === 1) {
          const params = rest[0] as ListParams | undefined;
          query.$filter = params?.filter;
          query.$top = params?.top;
        }
        const body = kind === 2 ? rest[0] : undefined;
        return this.request(method, path, pathParams, query, body, options ?? {});
      };
    }
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    if (CONTROL_CHARS.test(pathTemplate) || !pathTemplate.startsWith("/")) {
      throw new Error("Unsafe path template");
    }
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(PLACEHOLDER, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return key === SCOPE_PARAM ? sanitizeScopeParam(value) : sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const baseSegments = basePath.split("/").filter(Boolean);
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length < baseSegments.length || baseSegments.some((segment, i) => segments[i] !== segment)) {
      throw new Error("URL path escape blocked");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafePayload(body);
      payload = JSON.stringify(body);
      if (payload.length > MAX_BODY_BYTES) {
        throw new Error("Request body exceeds the maximum size");
      }
    }
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const callerSignal = options.signal;
    const label = `${method} ${pathTemplate}`;

    for (let attempt = 0; ; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new Error(`Request aborted: ${label}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      let delayMs = 0;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const auth = await this.getAuthHeader?.();
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const message = `HTTP ${response.status} for ${label}`;
        if (!RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(message, response.status, parsed);
        }
        delayMs = this.retryDelay(response, attempt);
      } catch (error) {
        if (error instanceof ApiError) {
          throw safeError(error);
        }
        if (error instanceof ValidationError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw new Error(`Request aborted: ${label}`);
        }
        if (attempt >= this.maxRetries) {
          throw safeError(error);
        }
        delayMs = this.baseDelayMs * (attempt + 1);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
      await sleep(delayMs);
    }
  }
}

/** The generated typed methods, merged into the client class. */
export interface OrchidClient extends OperationsSurface {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
