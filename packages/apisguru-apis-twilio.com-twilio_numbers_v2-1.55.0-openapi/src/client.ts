/**
 * Zero-dependency TypeScript SDK for the Twilio Numbers API v2.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-twilio.com-twilio_numbers_v2-1.55.0-openapi.json`
 * is described by one compact row of the shared route table, and
 * {@link NumbersClient} exposes one typed method per row from that table.
 */
import type { NumbersApi } from "./api";
import { mapArguments } from "./client-impl";
import {
  NumbersApiError,
  RETRYABLE_STATUS,
  ROUTES,
  base64,
  buildUrl,
  encodeForm,
  isRetryable,
  parseBody,
  pathParamNames,
  redactUrl,
  sleep,
  type NumbersClientOptions,
  type RequestOptions,
  type RouteMethod,
} from "./core";
import { assertHeaderValue, parseBaseUrl } from "./security";

export type { NumbersClientOptions, RequestOptions, SdkEndpoint } from "./core";
export { DEFAULT_BASE_URL, NumbersApiError, SDK_ENDPOINTS, buildUrl, encodeForm, pathParamNames } from "./core";

/** Typed client for the Twilio Numbers API v2. */
export class NumbersClient {
  readonly baseUrl: string;
  private readonly authorization?: string;
  private readonly getAuthorization?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: NumbersClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://numbers.twilio.com";
    parseBaseUrl(this.baseUrl);
    if (options.authorization) {
      this.authorization = options.authorization;
    } else if (options.accountSid !== undefined && options.authToken !== undefined) {
      this.authorization = `Basic ${base64(`${options.accountSid}:${options.authToken}`)}`;
    }
    this.getAuthorization = options.getAuthorization;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      assertHeaderValue(name, value);
    }
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    const target = this as unknown as Record<string, RouteMethod>;
    for (const [name, method, path] of ROUTES) {
      const names = pathParamNames(path);
      target[name] = (...args: unknown[]): Promise<unknown> => {
        const call = this.request<unknown>(method, path, mapArguments(method, names, args));
        // Delete operations resolve to void: their reply body is never surfaced.
        return method === "DELETE" ? call.then(() => undefined) : call;
      };
    }
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof NumbersApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(assertHeaderValue(name, value), value);
    }
    if (opts.headers) {
      for (const [name, value] of Object.entries(opts.headers)) {
        headers.set(assertHeaderValue(name, value), value);
      }
    }
    const auth = this.authorization ?? (this.getAuthorization ? await this.getAuthorization() : undefined);
    if (auth) {
      headers.set("Authorization", assertHeaderValue("Authorization", auth));
    }
    let payload: string | undefined;
    if (opts.form !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      payload = encodeForm(opts.form);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) {
        init.body = payload;
      }
      const response = await this.fetchFn(url, init);
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new NumbersApiError(`HTTP ${response.status} for ${method} ${redactUrl(url)}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Typed operation surface of {@link NumbersClient}. The methods are installed
 * from the route table in the constructor; this declaration merge keeps every
 * call site statically typed without shipping one function per endpoint.
 */
export interface NumbersClient extends NumbersApi {}
