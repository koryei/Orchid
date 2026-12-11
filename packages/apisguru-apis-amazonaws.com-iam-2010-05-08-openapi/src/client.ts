/**
 * Zero-dependency TypeScript SDK for AWS Identity and Access Management
 * (API version 2010-05-08).
 *
 * The OpenAPI document describes the IAM query protocol: every operation is a
 * `/#Action=<Name>` path served by both GET and POST. Instead of one method per
 * operation, this SDK keeps a table of action names and derives the endpoint
 * manifest, the request URLs and the callable methods from it, so adding an
 * operation costs one short string.
 *
 * Transport uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Retry, backoff and header hardening live in ./transport.
 */
import { ACTION_NAMES } from "./actions";
import {
  POLLUTION_KEYS,
  assertSafeHeader,
  backoffMs,
  isAborted,
  sleep,
} from "./transport";

/** Wire protocol version sent with every request. */
export const API_VERSION = "2010-05-08";

/** Default public endpoint of the IAM service. */
export const DEFAULT_BASE_URL = "https://iam.amazonaws.com";

/** HTTP methods the query protocol serves for each action. */
const METHODS = ["GET", "POST"] as const;

/** Scalar value accepted as a query parameter. */
export type ParamValue = string | number | boolean;

/** Query parameters: scalars, repeated list members, or omitted values. */
export type QueryInput = Record<string, ParamValue | readonly ParamValue[] | undefined>;

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by {@link IamClient}. */
export interface RequestOptions {
  /** Action parameters, sent as query string (GET) or form body (POST). */
  query?: QueryInput;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Raw request body; when set the query parameters stay in the URL. */
  body?: string;
  /** Cancels the call. */
  signal?: AbortSignal;
}

/** Normalised response returned by {@link IamClient}. */
export interface IamResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly body: string;
}

/** Configuration for {@link IamClient}. */
export interface IamClientConfig {
  baseUrl?: string;
  version?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Builds the manifest rows for one action name. */
function rowsFor(name: string): EndpointSpec[] {
  return METHODS.map((method) => ({
    method,
    path: `/#Action=${name}`,
    operationId: `${method}_${name}`,
  }));
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ACTION_NAMES.flatMap(rowsFor);

/** Endpoints grouped by action name, e.g. `ListUsers` -> GET and POST rows. */
const BY_ACTION: ReadonlyMap<string, EndpointSpec[]> = new Map(
  ACTION_NAMES.map((name) => [name, rowsFor(name)])
);

/** Statuses worth retrying: throttling and transient upstream failures. */
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** Upper bound on a Retry-After driven backoff, in milliseconds. */
const MAX_BACKOFF_MS = 2000;

/** Error thrown for every non-2xx response. */
export class IamApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "IamApiError";
    this.status = status;
    this.body = body;
  }
}

/** Extracts the IAM action name from a route path such as `/#Action=ListUsers`. */
export function actionOf(path: string): string {
  const marker = "#Action=";
  const at = path.indexOf(marker);
  if (at < 0) {
    throw new Error(`Unsupported IAM path: ${path}`);
  }
  return path.slice(at + marker.length);
}

/** Appends query values to `params`, expanding arrays as numbered members. */
function appendParams(params: URLSearchParams, query: QueryInput | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || POLLUTION_KEYS.has(key)) {
      continue;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => params.append(`${key}.member.${index + 1}`, String(item)));
    } else {
      params.set(key, String(value));
    }
  }
}

/** Serialises query values as a form body. */
function formBody(query: QueryInput | undefined): string {
  const params = new URLSearchParams();
  appendParams(params, query);
  return params.toString();
}

/**
 * Client for the IAM query protocol.
 *
 * Every call resolves the action from the route path, builds
 * `?Action=<name>&Version=2010-05-08` plus the supplied parameters and applies
 * the shared transport: timeouts, abort signals, retries with backoff and
 * header sanitising.
 */
export class IamClient {
  private readonly baseUrl: string;
  private readonly version: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IamClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.version = config.version ?? API_VERSION;
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    this.defaultHeaders = { Accept: "application/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Builds the request URL for `path` with `Action` and `Version` set. */
  buildUrl(path: string, query?: QueryInput, includeParams = true): string {
    const url = new URL(`${this.baseUrl}/`);
    url.searchParams.set("Action", actionOf(path));
    url.searchParams.set("Version", this.version);
    if (includeParams) {
      appendParams(url.searchParams, query);
    }
    return url.toString();
  }

  /** Endpoints registered for `action`, or an empty list when unknown. */
  endpointsFor(action: string): readonly EndpointSpec[] {
    return BY_ACTION.get(action) ?? [];
  }

  /** Executes one operation described by its HTTP method and route path. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<IamResponse> {
    const upper = method.toUpperCase();
    if (upper !== "GET" && upper !== "POST") {
      throw new Error(`Unsupported IAM method: ${method}`);
    }
    const external = options.signal ?? this.signal;
    if (isAborted(external)) {
      throw new Error("Request aborted");
    }
    const form = upper === "POST" && options.body === undefined;
    const url = this.buildUrl(path, options.query, !form);
    const payload = form ? formBody(options.query) : options.body;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        const response = await this.fetchImpl(url, {
          method: upper,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const body = await response.text();
        if (response.ok) {
          return { status: response.status, ok: true, headers: response.headers, body };
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After"), MAX_BACKOFF_MS), external);
          continue;
        }
        throw new IamApiError(`HTTP ${response.status} for ${actionOf(path)}`, response.status, body);
      } catch (error) {
        if (error instanceof IamApiError || isAborted(external)) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null, MAX_BACKOFF_MS), external);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Calls `action` with GET, the default for parameter-only operations. */
  action(name: string, options: RequestOptions = {}): Promise<IamResponse> {
    return this.request("GET", `/#Action=${name}`, options);
  }

  /** Calls `action` with POST, sending the parameters as a form body. */
  send(name: string, options: RequestOptions = {}): Promise<IamResponse> {
    return this.request("POST", `/#Action=${name}`, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IamClientConfig = {}): IamClient {
  return new IamClient(config);
}
