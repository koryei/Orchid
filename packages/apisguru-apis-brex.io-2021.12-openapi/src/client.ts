/**
 * Zero-dependency TypeScript SDK for the Kompany KYC API
 * (`apisguru-apis-brex.io-2021.12-openapi`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `URLSearchParams`
 * and `AbortController`, plus the local hardening helpers in `./security`.
 * The operation surface is table driven: every OpenAPI operation is one row in
 * `./endpoints/part-*.ts` and the SDK methods are generated from that table by
 * a single loop over one generic request function.
 */
import {
  SingleFlight,
  assertSafeHeaderName,
  assertSafeKey,
  assertSafePathTemplate,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeRecord,
  unsafePathReason,
} from "./security";
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const parseRow = (row: string): EndpointSpec => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [...PART_1, ...PART_2].map(parseRow);

/** Generated operation method of an {@link OrchidClient}. */
export type EndpointMethod = (...args: unknown[]) => Promise<unknown>;

/** Generated operation methods keyed by their camel-cased operation id. */
export interface EndpointMethods {
  companyAnnouncement: EndpointMethod; companyDeepsearchISIN: EndpointMethod;
  companyDeepsearchLEI: EndpointMethod; companyDeepsearchName: EndpointMethod;
  companyDeepsearchNumber: EndpointMethod; companyMonitorChangeTypesList: EndpointMethod;
  companyMonitorList: EndpointMethod; companyMonitorId: EndpointMethod;
  companyMonitorRegister: EndpointMethod; companyMonitorUnregister: EndpointMethod;
  companyNotificationList: EndpointMethod; companyNotificationId: EndpointMethod;
  companyNotificationRegister: EndpointMethod; companyNotificationUnregister: EndpointMethod;
  companySearchName: EndpointMethod; companySearchNumber: EndpointMethod;
  companyAlternativeSearch: EndpointMethod; companyIdAnnouncements: EndpointMethod;
  companyIdSuper: EndpointMethod; companyIdDataset: EndpointMethod;
  einVerificationBasic: EndpointMethod; einVerificationComprehensive: EndpointMethod;
  einVerificationLookup: EndpointMethod; ibanBasic: EndpointMethod;
  ibanComprehensive: EndpointMethod; nifBasic: EndpointMethod;
  nifComprehensive: EndpointMethod; pepMonitorList: EndpointMethod;
  pepMonitorUnregister: EndpointMethod; pepMonitorUpdate: EndpointMethod;
  pepOrder: EndpointMethod; pepRetrieve: EndpointMethod;
  productAvailability: EndpointMethod; productCatalog: EndpointMethod;
  productNotifier: EndpointMethod; productNotifierCreate: EndpointMethod;
  productOrderConcierge: EndpointMethod; productOrderUbo: EndpointMethod;
  productOrderWithOption: EndpointMethod; productOrder: EndpointMethod;
  productSearch: EndpointMethod; productStatus: EndpointMethod;
  productUpdateAction: EndpointMethod; productRetrieve: EndpointMethod;
  systemCountries: EndpointMethod; healthCheck: EndpointMethod;
  systemPricelist: EndpointMethod; tinVerificationBasicCheck: EndpointMethod;
  tinVerificationComprehensiveCheck: EndpointMethod; tinVerificationNameLookup: EndpointMethod;
  vatBasic: EndpointMethod; vatComprehensive: EndpointMethod;
  vatLevelTwo: EndpointMethod; vatLookup: EndpointMethod;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of form fields sent as `application/x-www-form-urlencoded`. */
export type FormFields = Record<string, QueryValue>;

/** Pluggable OAuth-style credential source with a single-flight refresh. */
export interface TokenProvider {
  /** Current access token. */
  get(): string;
  /** Obtain a fresh access token (concurrent callers share one refresh). */
  refresh(): Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `user_key` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Optional refreshable token source (used on HTTP 401). */
  tokenProvider?: TokenProvider;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters shared by every generated operation method. */
export interface CallParams {
  /** Path parameters, keyed by their OpenAPI name (values are URL-encoded). */
  path?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** Form-encoded request body fields. */
  form?: FormFields;
  /** Extra headers for this call only; they override client defaults. */
  headers?: Record<string, string>;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.kompany.com/";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const FORM_TYPE = "application/x-www-form-urlencoded";
/** Operations whose trailing argument is a header record rather than a query. */
const HEADER_OPS = new Set<string>(["PepRetrieve"]);

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Fill `{param}` placeholders after rejecting traversal and URL fragments. */
function encodePath(template: string, params: Record<string, string | number> | undefined): string {
  assertSafePathTemplate(template);
  const values = params ?? {};
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    assertSafeKey(key);
    const value = values[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    const reason = unsafePathReason(text);
    if (reason !== null) {
      throw new Error(`Unsafe path parameter "${key}" rejected: ${reason}`);
    }
    return encodeURIComponent(text);
  });
  if (/[{}]/.test(filled)) {
    throw new Error("Unresolved path placeholder");
  }
  return filled;
}

function encodeForm(fields: FormFields | undefined): string {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(sanitizeRecord(fields) ?? {})) {
    if (value !== undefined && value !== null) {
      body.set(key, String(value));
    }
  }
  return body.toString();
}

const isOptions = (value: unknown): value is RequestOptions =>
  typeof value === "object" && value !== null && "signal" in value;

/** Translate the positional arguments of a generated method into call params. */
function toParams(
  spec: EndpointSpec,
  args: readonly unknown[]
): { params: CallParams; options: RequestOptions } {
  const params: CallParams = {};
  const names = [...spec.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  let index = 0;
  if (names.length > 0) {
    const path: Record<string, string | number> = {};
    for (const name of names) {
      const value = args[index];
      index += 1;
      path[name] = typeof value === "number" ? value : String(value ?? "");
    }
    params.path = path;
  }
  const options: RequestOptions = {};
  for (; index < args.length; index += 1) {
    const value = args[index];
    if (value === undefined || value === null) {
      continue;
    }
    if (isOptions(value)) {
      options.signal = value.signal;
    } else if (typeof value === "object") {
      if (spec.method === "POST") {
        params.form = value as FormFields;
      } else if (HEADER_OPS.has(spec.operationId)) {
        params.headers = value as Record<string, string>;
      } else {
        params.query = value as Record<string, QueryValue>;
      }
    }
  }
  return { params, options };
}

/** Request engine shared by every generated operation method. */
class Core {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly refreshFlight: SingleFlight<string> | null;
  private accessToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
    this.refreshFlight =
      options.tokenProvider === undefined
        ? null
        : new SingleFlight<string>(() => this.performRefresh());
  }

  private async performRefresh(): Promise<string> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      throw new Error("No token provider configured");
    }
    const token = await provider.refresh();
    if (typeof token !== "string" || token.length === 0) {
      throw new Error("Token refresh returned an empty token");
    }
    this.accessToken = token;
    return token;
  }

  /** Current bearer/access token, if a token provider is configured. */
  get accessTokenValue(): string | undefined {
    return this.accessToken ?? this.tokenProvider?.get();
  }

  /**
   * Refresh the access token. Concurrent callers share one in-flight refresh
   * so a burst of 401 responses cannot start a refresh race.
   */
  refreshToken(): Promise<string> {
    const flight = this.refreshFlight;
    if (flight === null) {
      return Promise.reject(new Error("No token provider configured"));
    }
    return flight.run();
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const reason = unsafePathReason(relative);
    if (reason !== null) {
      throw new Error(`Unsafe request path rejected: ${reason}`);
    }
    const baseUrl = new URL(base);
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(sanitizeRecord(query) ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation. */
  async call<T = unknown>(
    method: string,
    pathTemplate: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = encodePath(pathTemplate, params.path);
    const url = this.buildUrl(path, params.query);
    const body = params.form === undefined ? undefined : encodeForm(params.form);
    return this.request<T>(method, url, body, sanitizeRecord(params.headers) ?? {}, options);
  }

  private buildHeaders(callHeaders: Record<string, string>): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    const apply = (source: Record<string, string>): void => {
      for (const [key, value] of Object.entries(source)) {
        assertSafeHeaderName(key);
        headers.set(key, sanitizeHeaderValue(value));
      }
    };
    apply(this.headers);
    if (this.apiKey !== undefined) {
      headers.set("user_key", sanitizeHeaderValue(this.apiKey));
    }
    const token = this.accessTokenValue;
    if (token !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    apply(callHeaders);
    return headers;
  }

  private async request<T>(
    method: string,
    url: URL,
    body: string | undefined,
    callHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    let retries = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(callHeaders);
        if (body !== undefined && !headers.has("Content-Type")) {
          headers.set("Content-Type", FORM_TYPE);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.refreshFlight !== null) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && retries < this.maxRetries) {
          retries += 1;
          await sleep(this.retryDelay(response, retries - 1));
          continue;
        }
        const reason = `HTTP ${response.status} for ${method} ${url.pathname}`;
        const secrets = [this.apiKey ?? "", this.accessTokenValue ?? ""];
        throw new ApiError(redactSecrets(reason, secrets), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (retries < this.maxRetries) {
          retries += 1;
          await sleep(this.baseDelayMs * retries);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Instance type of the SDK client, including every generated operation. */
export type OrchidClient = Core & EndpointMethods;

/** Typed client for the Kompany KYC API. */
export const OrchidClient = Core as unknown as new (options?: ClientOptions) => OrchidClient;

const operationMethods = Core.prototype as unknown as Record<string, EndpointMethod>;

for (const spec of SDK_ENDPOINTS) {
  const name = spec.operationId.charAt(0).toLowerCase() + spec.operationId.slice(1);
  operationMethods[name] = function generated(this: OrchidClient, ...args: unknown[]) {
    const { params, options } = toParams(spec, args);
    return this.call(spec.method, spec.path, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
