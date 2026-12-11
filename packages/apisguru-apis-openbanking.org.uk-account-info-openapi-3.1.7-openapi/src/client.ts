import { ENDPOINT_ROWS, pathParams } from "./endpoints";

/** One operation exposed by the SDK. */
export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** The full operation manifest, one entry per OpenAPI path and method. */
export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Default base URL: the ASPSP host plus the AISP resource path. */
export const DEFAULT_BASE_URL = "https://openbanking.org.uk/open-banking/v3.1/aisp";

/** Per request options accepted by every generated method. */
export interface RequestOptions {
  /** Values for the `{Placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number>;
  /** Query string values; `undefined` entries are omitted. */
  query?: Record<string, string | number | boolean | undefined>;
  /** Extra request headers, merged over the client defaults. */
  headers?: Record<string, string>;
  /** JSON request body, only sent when defined. */
  body?: unknown;
  /** Caller supplied cancellation signal. */
  signal?: AbortSignal;
  /** Abort the request after this many milliseconds. */
  timeoutMs?: number;
}

/** Client configuration. */
export interface ClientOptions {
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Headers applied to every request. */
  headers?: Record<string, string>;
  /** Fetch implementation, defaults to the global `fetch`. */
  fetch?: typeof fetch;
}

/** Error thrown for non 2xx responses or transport failures. */
export class AccountInfoError extends Error {
  readonly status: number;
  readonly url: string;
  readonly payload: unknown;

  constructor(message: string, status: number, url: string, payload: unknown) {
    super(message);
    this.name = "AccountInfoError";
    this.status = status;
    this.url = url;
    this.payload = payload;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fillPath(template: string, values: Record<string, string | number> | undefined): string {
  const names = pathParams(template);
  let filled = template;
  for (const name of names) {
    const value = values?.[name];
    if (value === undefined) {
      throw new AccountInfoError(`Missing path parameter ${name}`, 0, template, { parameter: name });
    }
    filled = filled.replace(`{${name}}`, encodeURIComponent(String(value)));
  }
  return filled;
}

/** Zero-dependency client for the Open Banking Account and Transaction API. */
export class AccountInfoClient {
  readonly baseUrl: string;
  readonly accessToken: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = options.accessToken;
    this.defaultHeaders = { Accept: "application/json", ...options.headers };
    this.fetchImpl = options.fetch ?? fetch;
  }

  /** Build the absolute URL for a path template and its parameters. */
  buildUrl(template: string, options: RequestOptions = {}): URL {
    const url = new URL(this.baseUrl + fillPath(template, options.pathParams));
    const query = options.query;
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url;
  }

  /** Execute one operation and return the decoded response body. */
  async request(method: string, template: string, options: RequestOptions = {}): Promise<unknown> {
    const url = this.buildUrl(template, options);
    const headers = new Headers(this.defaultHeaders);
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${this.accessToken}`);
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    const controller = new AbortController();
    const signals: AbortSignal[] = [controller.signal];
    if (options.signal) {
      signals.push(options.signal);
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (options.timeoutMs !== undefined && options.timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(), options.timeoutMs);
    }
    const composite = signals.length === 1 ? controller.signal : AbortSignal.any(signals);

    try {
      const response = await this.fetchImpl(url, {
        method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: composite,
      });
      const text = await response.text();
      const contentType = response.headers.get("content-type") ?? "";
      let payload: unknown = text;
      if (text.length > 0 && contentType.includes("json")) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = text;
        }
      }
      if (!response.ok) {
        const detail = isPlainRecord(payload) ? String(payload["Message"] ?? "") : "";
        const message = detail.length > 0 ? detail : `Request failed with status ${response.status}`;
        throw new AccountInfoError(message, response.status, url.toString(), payload);
      }
      return payload;
    } catch (error) {
      if (error instanceof AccountInfoError) {
        throw error;
      }
      const reason = error instanceof Error ? error.message : "unknown transport error";
      throw new AccountInfoError(reason, 0, url.toString(), undefined);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  /** Execute one operation by its OpenAPI operationId. */
  async call(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const row = ENDPOINT_ROWS.find((candidate) => candidate.operationId === operationId);
    if (row === undefined) {
      throw new AccountInfoError(`Unknown operationId ${operationId}`, 0, this.baseUrl, undefined);
    }
    return this.request(row.method, row.path, options);
  }

  /** Bind an operationId to a callable, e.g. `client.operation("GetAccounts")()`. */
  operation(operationId: string): (options?: RequestOptions) => Promise<unknown> {
    return (options: RequestOptions = {}) => this.call(operationId, options);
  }
}
