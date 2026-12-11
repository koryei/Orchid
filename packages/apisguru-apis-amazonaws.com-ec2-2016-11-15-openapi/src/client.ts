/**
 * Zero-dependency TypeScript SDK for Amazon Elastic Compute Cloud (2016-11-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is an AWS Query request to the service
 * root, selecting the action in the URL fragment (`/#Action=...`).
 */
import { ACTION_METHODS, SDK_ENDPOINTS, actionPath } from "./actions";
import { appendQuery, resolveSameOrigin, serializeParams, type Ec2Params } from "./query";

export { SDK_ENDPOINTS, ACTION_METHODS, actionPath };
export type { EndpointSpec, HttpMethod } from "./actions";
export { appendQuery, resolveSameOrigin, serializeParams };
export type { Ec2Params };

/** Loose object shape for free-form AWS responses. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK call. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  method?: "GET" | "POST";
}

/** Configuration for {@link Ec2Client}. */
export interface Ec2ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Ec2ApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: string, code?: string) {
    super(message);
    this.name = "Ec2ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2016-11-15";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ec2.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function errorCode(body: string): string | undefined {
  const match = /<Code>([^<]+)<\/Code>/.exec(body);
  return match?.[1];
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

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseFields(inner: string): JsonObject {
  const out: JsonObject = {};
  const tagRe =
    /<([A-Za-z][\w.:-]*)(?:\s[^>]*)?>([\s\S]*?)<\/\1>|<([A-Za-z][\w.:-]*)(?:\s[^>]*)?\/>/g;
  for (const match of inner.matchAll(tagRe)) {
    const name = match[1] ?? match[3];
    if (name === undefined) {
      continue;
    }
    const raw = match[2] ?? "";
    const value: unknown = raw.includes("<") ? parseFields(raw) : decodeEntities(raw);
    const existing = out[name];
    if (existing === undefined) {
      out[name] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      out[name] = [existing, value];
    }
  }
  return out;
}

/**
 * Parses an AWS Query XML response into an object of element names to values.
 * Nested elements become nested objects and repeated names become arrays.
 */
export function parseXmlObject(xml: string): JsonObject {
  const body = xml
    .replace(/<\?xml[^>]*\?>/g, "")
    .replace(/<ResponseMetadata>[\s\S]*?<\/ResponseMetadata>/g, "")
    .trim();
  const start = body.indexOf(">");
  const end = body.lastIndexOf("<");
  if (start < 0 || end <= start) {
    return {};
  }
  return parseFields(body.slice(start + 1, end));
}

/**
 * Client for Amazon EC2.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place, so every operation is a thin typed wrapper around {@link call}.
 */
export class Ec2Client {
  readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Ec2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ec2.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Request path of one action, including its action selector. */
  operationPath(action: string): string {
    return actionPath(action);
  }

  /**
   * Calls one API action and returns the raw XML response body.
   *
   * `GET` actions carry the parameters in the query string; `POST` actions
   * send them as a form-encoded body. Both include the `Action` and `Version`
   * selectors required by the Query protocol.
   */
  async call(action: string, params: Ec2Params = {}, options?: RequestOptions): Promise<string> {
    const method = options?.method ?? ACTION_METHODS[1] ?? "POST";
    const selectors = { Action: action, Version: API_VERSION };
    const path =
      method === "GET"
        ? appendQuery(actionPath(action), serializeParams({ ...selectors, ...params }))
        : appendQuery(actionPath(action), serializeParams(selectors));
    const url = this.buildUrl(path);
    const payload = method === "POST" ? serializeParams(params) : undefined;
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new Ec2ApiError(
          `HTTP ${response.status} for ${action}`,
          response.status,
          text,
          errorCode(text)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Ec2ApiError || external?.aborted === true) {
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

  /** Calls one API action and parses its XML response into an object. */
  async callJson(
    action: string,
    params: Ec2Params = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return parseXmlObject(await this.call(action, params, options));
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Ec2ClientConfig = {}): Ec2Client {
  return new Ec2Client(config);
}
