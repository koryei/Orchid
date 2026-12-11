/**
 * Zero-dependency TypeScript SDK for the Twilio Proxy API (v1, 1.55.0).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every endpoint lives as one compact row in {@link ROUTES}
 * and the whole request surface is derived from that table, which keeps the
 * minified bundle small.
 */
import type { ProxyClientConfig, RequestOptions } from "./types";

export * from "./types";

export const DEFAULT_BASE_URL = "https://proxy.twilio.com";

const RETRYABLE = [429, 502, 503, 504];

/**
 * One row per OpenAPI operation: `"METHOD /path operationId"`.
 *
 * The path keeps its `{Param}` placeholders; parameter names are read back out
 * of it wherever a typed argument list is needed.
 */
export const ROUTES: readonly string[] = [
  "GET /v1/Services ListService",
  "POST /v1/Services CreateService",
  "GET /v1/Services/{ServiceSid}/PhoneNumbers ListPhoneNumber",
  "POST /v1/Services/{ServiceSid}/PhoneNumbers CreatePhoneNumber",
  "DELETE /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} DeletePhoneNumber",
  "GET /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} FetchPhoneNumber",
  "POST /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} UpdatePhoneNumber",
  "GET /v1/Services/{ServiceSid}/Sessions ListSession",
  "POST /v1/Services/{ServiceSid}/Sessions CreateSession",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions ListInteraction",
  "DELETE /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid} DeleteInteraction",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid} FetchInteraction",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants ListParticipant",
  "POST /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants CreateParticipant",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions ListMessageInteraction",
  "POST /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions CreateMessageInteraction",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions/{Sid} FetchMessageInteraction",
  "DELETE /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid} DeleteParticipant",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid} FetchParticipant",
  "DELETE /v1/Services/{ServiceSid}/Sessions/{Sid} DeleteSession",
  "GET /v1/Services/{ServiceSid}/Sessions/{Sid} FetchSession",
  "POST /v1/Services/{ServiceSid}/Sessions/{Sid} UpdateSession",
  "GET /v1/Services/{ServiceSid}/ShortCodes ListShortCode",
  "POST /v1/Services/{ServiceSid}/ShortCodes CreateShortCode",
  "DELETE /v1/Services/{ServiceSid}/ShortCodes/{Sid} DeleteShortCode",
  "GET /v1/Services/{ServiceSid}/ShortCodes/{Sid} FetchShortCode",
  "POST /v1/Services/{ServiceSid}/ShortCodes/{Sid} UpdateShortCode",
  "DELETE /v1/Services/{Sid} DeleteService",
  "GET /v1/Services/{Sid} FetchService",
  "POST /v1/Services/{Sid} UpdateService",
];

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (method, path) pair exposed by this SDK: 100% of the OpenAPI spec. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method, path, operationId] = row.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});

export type SdkEndpoint = EndpointSpec;

/** Error thrown for every non-2xx response. */
export class ProxyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ProxyApiError";
    this.status = status;
    this.body = body;
  }
}

type QueryValue = string | number | boolean | undefined | null;
type QueryParams = Record<string, QueryValue>;

/** Arguments of one call: path values, query values, form fields, transport. */
export interface CallParams {
  path?: Record<string, string>;
  query?: QueryParams;
  form?: Record<string, unknown>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const PAGE_KEYS: Record<string, string> = { pageSize: "PageSize", page: "Page", pageToken: "PageToken" };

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

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * 2 ** attempt;
}

/** Replaces `{Name}` placeholders with URL-encoded values. */
export function fillPath(template: string, values: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values === undefined ? undefined : values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function encodeEntries(params: Record<string, unknown> | undefined): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, typeof item === "string" ? item : JSON.stringify(item));
      }
    } else {
      search.append(key, typeof value === "string" ? value : JSON.stringify(value));
    }
  }
  return search;
}

function toQueryString(params: QueryParams | undefined): string {
  if (params === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    search.append(key, String(value));
  }
  const encoded = search.toString();
  return encoded.length === 0 ? "" : `?${encoded}`;
}

/**
 * Client for the Twilio Proxy API v1.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in {@link ProxyClient.request}; endpoint calls only map arguments.
 */
export class ProxyClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly compiled = new Map<string, (...args: unknown[]) => Promise<unknown>>();

  constructor(config: ProxyClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.headers = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.accountSid = config.accountSid;
    this.authToken = config.authToken;
  }

  /** Resolves an endpoint path (plus optional query) against the base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}${toQueryString(query)}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Executes one HTTP call with timeout, retry and error mapping. */
  async request<T>(method: string, template: string, params: CallParams = {}): Promise<T> {
    const path = fillPath(template, params.path);
    const url = this.buildUrl(path, params.query);
    const body = params.form === undefined ? undefined : encodeEntries(params.form).toString();
    const external = params.signal ?? this.signal;
    let lastError: unknown = new Error(`Request failed: ${method} ${path}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.headers);
        if (this.accountSid !== undefined && this.authToken !== undefined) {
          headers.set("Authorization", `Basic ${btoa(`${this.accountSid}:${this.authToken}`)}`);
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, value);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ProxyApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ProxyApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoff(attempt, null));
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

  /**
   * Calls an endpoint by operation id.
   *
   * The leading arguments fill the path placeholders in order; a following
   * object supplies query fields (GET) or form fields (POST) plus optional
   * `headers` and `signal` transport options.
   */
  call(operationId: string, ...args: unknown[]): Promise<unknown> {
    let fn = this.compiled.get(operationId);
    if (fn === undefined) {
      const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
      if (endpoint === undefined) {
        throw new Error(`Unknown operation: ${operationId}`);
      }
      fn = this.compile(endpoint);
      this.compiled.set(operationId, fn);
    }
    return fn(...args);
  }

  /** Typed view of {@link ProxyClient.call}. */
  invoke<T>(operationId: string, ...args: unknown[]): Promise<T> {
    return this.call(operationId, ...args) as Promise<T>;
  }

  /** Builds the thin argument-mapping wrapper for one endpoint. */
  private compile(endpoint: EndpointSpec): (...args: unknown[]) => Promise<unknown> {
    const names = [...endpoint.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
    const { method, path } = endpoint;
    return (...args: unknown[]): Promise<unknown> => {
      const pathValues: Record<string, string> = {};
      const query: QueryParams = {};
      const form: Record<string, unknown> = {};
      const headers: Record<string, string> = {};
      let signal: AbortSignal | undefined;
      for (let index = 0; index < args.length; index += 1) {
        const value = args[index];
        if (index < names.length) {
          pathValues[names[index] ?? ""] = String(value);
        } else if (value !== null && typeof value === "object") {
          const fields = value as Record<string, unknown>;
          for (const key of Object.keys(fields)) {
            const item = fields[key];
            if (key === "headers") {
              Object.assign(headers, item);
            } else if (key === "signal") {
              signal = item as AbortSignal;
            } else if (method === "POST") {
              form[key] = item;
            } else {
              query[PAGE_KEYS[key] ?? key] = item as QueryValue;
            }
          }
        }
      }
      return this.request<unknown>(method, path, {
        path: pathValues,
        query,
        form: method === "POST" ? form : undefined,
        headers,
        signal,
      });
    };
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ProxyClientConfig = {}): ProxyClient {
  return new ProxyClient(config);
}

/** Per-call transport options accepted by every endpoint call. */
export type { RequestOptions };
