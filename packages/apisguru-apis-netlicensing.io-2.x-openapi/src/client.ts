/**
 * Zero-dependency TypeScript SDK for the Labs64 NetLicensing RESTful API
 * (`apisguru-apis-netlicensing.io-2.x-openapi`).
 *
 * Uses only Web Standards (`fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`) plus a compact route table in `./routes`: every operation
 * is derived from that table and dispatched through one shared pipeline.
 */
import type { ClientApi } from "./client-api";
import { SDK_ENDPOINTS, type EndpointSpec } from "./routes";
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePathParam,
  assertSafePayload,
  redactSecrets,
} from "./security";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a form-urlencoded request body. */
export type FormValue = string | number | boolean | readonly string[] | null | undefined;

/** Form-urlencoded request body. */
export type FormBody = Readonly<Record<string, FormValue>>;

/** Path parameter map used to expand `/license/{licenseNumber}` templates. */
export type PathParams = Readonly<Record<string, string>>;

/** A single NetLicensing entity as returned by the API. */
export interface NetLicensingItem {
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Status/notification entry of a NetLicensing response. */
export interface NetLicensingInfo {
  readonly type?: string;
  readonly value?: string;
  readonly id?: string;
  readonly [key: string]: unknown;
}

/** Envelope returned by every NetLicensing operation. */
export interface NetLicensingEnvelope {
  readonly infos?: { readonly info?: NetLicensingInfo | readonly NetLicensingInfo[] };
  readonly items?: { readonly item?: NetLicensingItem | readonly NetLicensingItem[] };
}

/** A username/password pair produced by a credential refresh callback. */
export interface AuthCredentials {
  readonly username: string;
  readonly password: string;
}

/** Constructor options for {@link NetLicensingClient}. */
export interface ClientOptions {
  baseUrl?: string;
  username?: string;
  password?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
  refresh?: () => Promise<AuthCredentials>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses, malformed payloads or aborted calls. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryable: boolean;

  constructor(message: string, status: number, body: unknown, retryable = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryable = retryable;
  }
}

/** Error thrown when a request is aborted by a deadline or a caller signal. */
export class AbortError extends ApiError {
  constructor(message = "Request aborted") {
    super(message, 0, undefined, false);
    this.name = "AbortError";
  }
}

const DEFAULT_BASE_URL = "https://go.netlicensing.io/core/v2/rest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

interface RequestInit2 {
  path?: PathParams;
  query?: Readonly<Record<string, QueryValue>>;
  form?: FormBody;
}

interface AuthSnapshot {
  readonly header: string | undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortReason(signal: AbortSignal): unknown {
  const reason: unknown = signal.reason;
  return reason !== undefined ? reason : new AbortError();
}

/** Resolve a `Retry-After` header (delay-seconds or HTTP-date form). */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  const raw = value?.trim() ?? "";
  if (raw.length === 0) {
    return undefined;
  }
  if (/^\d+$/.test(raw)) {
    return Number(raw) * 1000;
  }
  const date = Date.parse(raw);
  return Number.isNaN(date) ? undefined : Math.max(0, date - now);
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  assertSafePayload(text);
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(path: string, params: PathParams): string {
  return path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
}

function encodeForm(body: FormBody | undefined): URLSearchParams {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(body ?? {})) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        form.append(key, String(entry));
      }
    } else {
      form.append(key, String(value));
    }
  }
  return form;
}

/** Typed client for the Labs64 NetLicensing RESTful API. */
export class NetLicensingClient {
  readonly baseUrl: string;
  private authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshFn: (() => Promise<AuthCredentials>) | undefined;
  private secrets: readonly string[];
  private pendingRefresh: Promise<AuthSnapshot> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshFn = options.refresh;
    for (const [name, value] of Object.entries(this.headers)) {
      assertSafeHeader(name, value);
    }
    const user = options.apiKey !== undefined ? "apiKey" : options.username;
    const secret = options.apiKey !== undefined ? options.apiKey : options.password;
    this.secrets = [options.apiKey, options.password, secret].filter(
      (entry): entry is string => entry !== undefined && entry.length > 0
    );
    for (const part of [user, secret]) {
      if (part !== undefined) {
        assertSafeHeader("Authorization", part);
      }
    }
    this.authorization = user !== undefined ? `Basic ${btoa(`${user}:${secret ?? ""}`)}` : undefined;
  }

  /** Current `Authorization` header value (undefined when anonymous). */
  get authorizationHeader(): string | undefined {
    return this.authorization;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = assertSafeBaseUrl(this.baseUrl).replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Single-flight credential refresh: concurrent callers share one in-flight
   * refresh promise, so N racing requests trigger exactly one refresh.
   */
  refreshAuth(): Promise<AuthSnapshot> {
    if (this.refreshFn === undefined) {
      return Promise.resolve({ header: this.authorization });
    }
    if (this.pendingRefresh !== null) {
      return this.pendingRefresh;
    }
    const pending = this.refreshFn().then(
      (credentials) => {
        assertSafeHeader("Authorization", credentials.username);
        assertSafeHeader("Authorization", credentials.password);
        this.authorization = `Basic ${btoa(`${credentials.username}:${credentials.password}`)}`;
        this.secrets = [...this.secrets, credentials.password];
        this.pendingRefresh = null;
        return { header: this.authorization };
      },
      (error: unknown) => {
        this.pendingRefresh = null;
        throw error;
      }
    );
    this.pendingRefresh = pending;
    return pending;
  }

  private sanitize(error: unknown, method: string, resolvedPath: string): Error {
    const raw = error instanceof Error ? error.message : `Request failed: ${method} ${resolvedPath}`;
    return new ApiError(redactSecrets(raw, this.secrets), error instanceof ApiError ? error.status : 0, undefined);
  }

  private retryDelay(response: Response, attempt: number): number {
    const delay = parseRetryAfter(response.headers.get("Retry-After")) ?? this.baseDelayMs * (attempt + 1);
    return Math.min(delay, MAX_RETRY_DELAY_MS);
  }

  private aborted(controller: AbortSignal, caller: AbortSignal | undefined): boolean {
    return controller.aborted || caller?.aborted === true;
  }

  /** Send one request with timeout, retry, refresh and redaction applied. */
  async request(
    method: string,
    path: string,
    init: RequestInit2,
    options: RequestOptions
  ): Promise<NetLicensingEnvelope> {
    const resolvedPath = fillPath(path, init.path ?? {});
    const url = this.buildUrl(resolvedPath, init.query);
    const body = init.form === undefined ? undefined : encodeForm(init.form).toString();
    const callerSignal = options.signal;
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      if (callerSignal?.aborted) {
        throw abortReason(callerSignal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new AbortError("Request timed out")), this.timeoutMs);
      const forwardAbort = (): void => controller.abort(abortReason(callerSignal as AbortSignal));
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });

      let retryAfterMs: number | undefined;
      let authExpired = false;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeader(key, key), assertSafeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as NetLicensingEnvelope;
        }
        if (response.status === 401 && this.refreshFn !== undefined && !refreshed) {
          refreshed = true;
          authExpired = true;
        } else if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          retryAfterMs = this.retryDelay(response, attempt);
        } else {
          throw new ApiError(
            `HTTP ${response.status} for ${method} ${resolvedPath}`,
            response.status,
            parsed,
            RETRYABLE_STATUS.has(response.status)
          );
        }
      } catch (error) {
        if (error instanceof ApiError && !this.aborted(controller.signal, callerSignal)) {
          throw error;
        }
        if (this.aborted(controller.signal, callerSignal)) {
          const signal = controller.signal.aborted ? controller.signal : (callerSignal as AbortSignal);
          const reason = abortReason(signal);
          throw reason instanceof Error ? reason : new AbortError();
        }
        if (attempt >= this.maxRetries) {
          throw this.sanitize(error, method, resolvedPath);
        }
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }

      if (authExpired) {
        await this.refreshAuth();
        continue;
      }
      await sleep(retryAfterMs ?? this.baseDelayMs * (attempt + 1));
    }
  }
}

/** The client also exposes one typed method per OpenAPI operation. */
export interface NetLicensingClient extends ClientApi {}

/** Convenience factory mirroring `new NetLicensingClient(options)`. */
export function createClient(options: ClientOptions = {}): NetLicensingClient {
  return new NetLicensingClient(options);
}

// --- Generated dispatch methods ---------------------------------------
// Each route becomes one prototype method: path parameters are passed
// positionally, `POST` takes a form body, `DELETE` an optional cascade flag,
// and the trailing argument is always the per-call options object.

type RouteMethod = (this: NetLicensingClient, ...args: unknown[]) => Promise<NetLicensingEnvelope>;

/** Path parameter names of a route template, in declaration order. */
function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

function routeMethod(endpoint: EndpointSpec, names: readonly string[]): RouteMethod {
  const isPost = endpoint.method === "POST";
  const isDelete = endpoint.method === "DELETE";
  return function dispatch(this: NetLicensingClient, ...args: unknown[]): Promise<NetLicensingEnvelope> {
    const path: Record<string, string> = {};
    for (const name of names) {
      path[name] = String(args.shift());
    }
    const init: RequestInit2 = { path };
    if (isPost) {
      init.form = (args.shift() ?? {}) as FormBody;
    } else if (isDelete && typeof args[0] === "boolean") {
      init.query = { forceCascade: args.shift() as boolean };
    }
    return this.request(endpoint.method, endpoint.path, init, (args.shift() ?? {}) as RequestOptions);
  };
}

for (const endpoint of SDK_ENDPOINTS) {
  (NetLicensingClient.prototype as unknown as Record<string, unknown>)[endpoint.operationId] = routeMethod(
    endpoint,
    pathParamNames(endpoint.path)
  );
}
