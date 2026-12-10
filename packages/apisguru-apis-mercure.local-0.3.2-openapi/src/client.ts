/**
 * Zero-dependency TypeScript SDK for the Mercure hub protocol (v0.3.2).
 *
 * Only Web Standards are used: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */
import { EventStreamDecoder } from "./stream.js";
import type { ServerSentEvent } from "./sse.js";

export type { ServerSentEvent } from "./sse.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A single active subscription as returned by the Subscription API. */
export interface Subscription {
  /** JSON-LD context IRI, for example `https://mercure.rocks/`. */
  "@context"?: string;
  /** Whether the subscription is still receiving updates. */
  active: boolean;
  /** IRI reference identifying the subscription resource. */
  id: string;
  /** Identifier of the last event delivered to this subscription. */
  lastEventID?: string;
  /** Arbitrary payload attached to the subscription. */
  payload?: Record<string, unknown>;
  /** Identifier of the subscribed client. */
  subscriber: string;
  /** Topic the subscriber listens to, possibly a URI template. */
  topic: string;
  /** IRI reference naming the resource type (`Subscription`). */
  type: string;
}

/** Collection of active subscriptions. */
export interface Subscriptions {
  "@context": string;
  id: string;
  lastEventID: string;
  subscriptions: Subscription[];
  type: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  /** JWT sent as `Authorization: Bearer` for the Bearer security scheme. */
  bearerToken?: string;
  /** Value of the `mercureAuthorization` cookie for the Cookie security scheme. */
  cookie?: string;
}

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

export const DEFAULT_BASE_URL = "https://mercure.rocks";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/.well-known/mercure", operationId: "subscribe" },
  { method: "POST", path: "/.well-known/mercure", operationId: "publish" },
  { method: "GET", path: "/.well-known/mercure/subscriptions", operationId: "getSubscriptions" },
  { method: "GET", path: "/.well-known/mercure/subscriptions/{topic}", operationId: "getSubscriptionsByTopic" },
  { method: "GET", path: "/.well-known/mercure/subscriptions/{topic}/{subscriber}", operationId: "getSubscription" },
];

/** Query parameters of `GET /.well-known/mercure`. */
export interface SubscribeParams {
  /** Topic to get updates from; may be a URI template (RFC 6570). */
  topic: string[];
  /** Last received event id, used to retrieve missed events. */
  lastEventId?: string;
}

/** An update published with `POST /.well-known/mercure`. */
export interface PublishUpdate {
  /** Topic IRIs of the update; the first occurrence is the canonical URL. */
  topic: string[];
  /** Content of the new version of the topic. */
  data: string;
  /** Revision identifier, used as the SSE `id` property. */
  id?: string;
  /** Mark the update as private instead of public. */
  private?: boolean;
  /** SSE `retry` property (the reconnection time). */
  retry?: number;
  /** SSE `event` property (a specific event type). */
  type?: string;
}

/** Options for streaming a subscription. */
export interface SubscribeOptions {
  /** Aborts the underlying event stream. */
  signal?: AbortSignal;
  /** Called for every event parsed from the `text/event-stream` body. */
  onEvent?: (event: ServerSentEvent) => void;
}

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function encodePathSegment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === "..") {
    throw new Error("Invalid path segment");
  }
  return encoded;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: QueryParams = {},
  repeated: Record<string, string[]> = {}
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  for (const [key, values] of Object.entries(repeated)) {
    for (const value of values) {
      url.searchParams.append(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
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

/**
 * Client for a Mercure hub.
 *
 * Covers the subscription endpoint, the publication endpoint and the
 * Subscription API, authenticated with either a bearer JWT or the
 * `mercureAuthorization` cookie.
 */
export class MercureClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly bearerToken: string | undefined;
  private readonly cookie: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.bearerToken = options.bearerToken;
    this.cookie = options.cookie;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private authHeaders(): Headers {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeaderValue(value));
    }
    if (this.bearerToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
    }
    if (this.cookie !== undefined) {
      const existing = headers.get("Cookie");
      const pair = `mercureAuthorization=${sanitizeHeaderValue(this.cookie)}`;
      headers.set("Cookie", existing ? `${existing}; ${pair}` : pair);
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { query?: QueryParams; repeated?: Record<string, string[]>; form?: Record<string, string | string[]> } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, opts.query ?? {}, opts.repeated ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.authHeaders();
      let payload: string | undefined;
      if (opts.form !== undefined) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(opts.form)) {
          if (Array.isArray(value)) {
            for (const item of value) params.append(key, item);
          } else {
            params.append(key, value);
          }
        }
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        payload = params.toString();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Open an event stream on `GET /.well-known/mercure`.
   *
   * The response body is consumed incrementally as `text/event-stream`, and
   * every parsed event is handed to `options.onEvent`. Resolves with the raw
   * stream text once the stream ends.
   */
  async subscribe(params: SubscribeParams, options: SubscribeOptions = {}): Promise<string> {
    const url = buildUrl(this.baseUrl, "/.well-known/mercure", {}, { topic: params.topic });
    const headers = this.authHeaders();
    headers.set("Accept", "text/event-stream");
    if (params.lastEventId !== undefined) {
      headers.set("Last-Event-ID", sanitizeHeaderValue(params.lastEventId));
    }
    const signal = options.signal ?? new AbortController().signal;
    const response = await this.fetchFn(url, { method: "GET", headers, signal });
    if (!response.ok) {
      const text = await response.text();
      throw new ApiError(`HTTP ${response.status}`, response.status, text);
    }
    let collected = "";
    const decoder = new EventStreamDecoder((event) => {
      options.onEvent?.(event);
    });
    const body = response.body;
    if (!body) {
      collected = await response.text();
      decoder.push(new TextEncoder().encode(collected));
      decoder.flush();
      return collected;
    }
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        decoder.push(value);
        collected += new TextDecoder().decode(value, { stream: true });
      }
    }
    decoder.flush();
    return collected;
  }

  /** Publish an update with `POST /.well-known/mercure`; resolves with the update id. */
  publish(update: PublishUpdate): Promise<string> {
    const form: Record<string, string | string[]> = {
      topic: update.topic,
      data: update.data,
    };
    if (update.id !== undefined) form.id = update.id;
    if (update.private !== undefined) form.private = String(update.private);
    if (update.retry !== undefined) form.retry = String(update.retry);
    if (update.type !== undefined) form.type = update.type;
    return this.request<string>("POST", "/.well-known/mercure", { form });
  }

  /** List active subscriptions (`GET /.well-known/mercure/subscriptions`). */
  getSubscriptions(): Promise<Subscriptions> {
    return this.request<Subscriptions>("GET", "/.well-known/mercure/subscriptions");
  }

  /** List active subscriptions for one topic. */
  getSubscriptionsByTopic(topic: string): Promise<Subscriptions> {
    return this.request<Subscriptions>("GET", `/.well-known/mercure/subscriptions/${encodePathSegment(topic)}`);
  }

  /** Get the active subscription of one subscriber on one topic. */
  getSubscription(topic: string, subscriber: string): Promise<Subscriptions> {
    const path = `/.well-known/mercure/subscriptions/${encodePathSegment(topic)}/${encodePathSegment(subscriber)}`;
    return this.request<Subscriptions>("GET", path);
  }
}

export function createClient(options: ClientOptions = {}): MercureClient {
  return new MercureClient(options);
}
