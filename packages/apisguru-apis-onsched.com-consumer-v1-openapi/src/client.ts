import type { ClientOptions, FetchLike, PathValue, QueryValue, RequestOptions } from "./types";
import {
  assertNoControlChars,
  assertSafeStructure,
  isDangerousKey,
  redact,
  sanitizeHeader,
} from "./guard";

/** Constructor options accepted by the client (see `./types`). */
export type { ClientOptions, FetchLike, PathValue, QueryValue, RequestOptions };

/** Path prefix shared by every operation of the document. */
const BASE_PATH = "/consumer/v1";

/**
 * One operation per row: operation id, HTTP verb, path suffix and argument
 * shape. The shape lists arguments in call order, one character each: `p` for
 * path values, `q` for the query object, `b` for the JSON body. The optional
 * `RequestOptions` object always comes last.
 */
const ROWS = [
  ["listAppointments", "GET", "/appointments", "q"],
  ["createAppointment", "POST", "/appointments", "bq"],
  ["getAppointmentBookingFields", "GET", "/appointments/bookingfields", "q"],
  ["getAppointmentCustomFields", "GET", "/appointments/customfields", "q"],
  ["deleteAppointment", "DELETE", "/appointments/{id}", "p"],
  ["getAppointment", "GET", "/appointments/{id}", "p"],
  ["bookAppointment", "PUT", "/appointments/{id}/book", "pb"],
  ["cancelAppointment", "PUT", "/appointments/{id}/cancel", "p"],
  ["confirmAppointment", "PUT", "/appointments/{id}/confirm", "pq"],
  ["setAppointmentNoShow", "PUT", "/appointments/{id}/noshow", "pb"],
  ["rescheduleAppointment", "PUT", "/appointments/{id}/reschedule", "pb"],
  ["reserveAppointment", "PUT", "/appointments/{id}/reserve", "pbq"],
  ["getAvailability", "GET", "/availability/{serviceId}/{startDate}/{endDate}", "pq"],
  ["getAvailableDays", "GET", "/availability/{serviceId}/{startDate}/{endDate}/days", "pq"],
  ["getUnavailableTimes", "GET", "/availability/{serviceId}/{startDate}/{endDate}/unavailable", "pq"],
  ["listCustomers", "GET", "/customers", "q"],
  ["createCustomer", "POST", "/customers", "b"],
  ["getCustomerBookingFields", "GET", "/customers/bookingfields", "q"],
  ["listCountries", "GET", "/customers/countries", ""],
  ["getCustomerCustomFields", "GET", "/customers/customfields", "q"],
  ["listStates", "GET", "/customers/states", "q"],
  ["deleteCustomer", "DELETE", "/customers/{id}", "p"],
  ["getCustomer", "GET", "/customers/{id}", "p"],
  ["updateCustomer", "PUT", "/customers/{id}", "pb"],
  ["listLocations", "GET", "/locations", "q"],
  ["getLocation", "GET", "/locations/{id}", "p"],
  ["listResourceGroups", "GET", "/resourcegroups", "q"],
  ["getResourceGroup", "GET", "/resourcegroups/{id}", "p"],
  ["listResources", "GET", "/resources", "q"],
  ["getResource", "GET", "/resources/{id}", "p"],
  ["getResourceServices", "GET", "/resources/{id}/services", "pq"],
  ["listServiceGroups", "GET", "/servicegroups", "q"],
  ["getServiceGroup", "GET", "/servicegroups/{id}", "p"],
  ["listServices", "GET", "/services", "q"],
  ["getServiceAllocation", "GET", "/services/allocations/{id}", "p"],
  ["getService", "GET", "/services/{id}", "p"],
  ["listServiceAllocations", "GET", "/services/{id}/allocations", "pq"],
  ["listServiceResources", "GET", "/services/{id}/resources", "pq"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}[] = ROWS.map((row) => ({ method: row[1], path: BASE_PATH + row[2], operationId: row[0] }));

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redact(message));
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://sandbox-api.onsched.com";
const PATH_PARAM = /\{([^}]+)\}/g;
const UNSAFE_PATH = /\.\.[/\\]|[/\\]|%(?:2e|2f|5c)/i;
const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;
const ABORTED_MESSAGE = "Request aborted";

function isHttp(protocol: string): boolean {
  return protocol === "https:" || protocol === "http:";
}

/** Fill `{name}` placeholders from an ordered list of untrusted path values. */
function fillPath(template: string, values: readonly PathValue[]): string {
  let index = 0;
  return template.replace(PATH_PARAM, (_match: string, key: string) => {
    const value = values[index];
    index += 1;
    if (value == null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    assertNoControlChars(raw, `path parameter ${key}`);
    if (UNSAFE_PATH.test(raw)) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Abortable backoff: rejects with `Request aborted` as soon as the signal fires. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = (): void => {
      clearTimeout(timer);
      reject(new Error(ABORTED_MESSAGE));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", fail);
      resolve();
    }, ms);
    if (signal?.aborted) {
      fail();
      return;
    }
    signal?.addEventListener("abort", fail, { once: true });
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text.slice(0, 4096));
    }
    return text;
  }
}

/** Shape of one generated SDK method: every argument is passed through. */
type SdkMethod = (...args: unknown[]) => Promise<unknown>;

/** Generated methods keyed by operation id. */
type SdkMethods = { [K in (typeof ROWS)[number][0]]: SdkMethod };

/** Per-request extras accepted by the shared dispatcher. */
type SendOptions = {
  pathValues: readonly PathValue[];
  query?: Record<string, QueryValue> | undefined;
  body?: unknown;
  signal?: AbortSignal | undefined;
};

/**
 * Core client: transport, retries, OAuth refresh collapsing and URL safety.
 * The per-operation methods are generated from {@link ROWS} onto the
 * prototype, so the public type is `ClientCore & SdkMethods`.
 */
class ClientCore {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    assertNoControlChars(rawBase, "base URL");
    let parsed: URL;
    try {
      parsed = new URL(rawBase);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (parsed.username || parsed.password) {
      throw new Error("Base URL must not embed credentials");
    }
    this.baseUrl = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeader(name, value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertNoControlChars(path, "request path");
    const base = new URL(this.baseUrl);
    if (!isHttp(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${base.origin}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isDangerousKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value != null && value !== "") {
        const text = String(value);
        assertNoControlChars(text, `query parameter ${key}`);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight provider call so parallel requests cannot race the OAuth flow.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = Promise.resolve(this.tokenProvider()).finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  /** Shared dispatcher: build the URL, send, retry and decode. */
  async send<T>(method: string, pathTemplate: string, opts: SendOptions): Promise<T> {
    const path = fillPath(pathTemplate, opts.pathValues);
    const url = this.buildUrl(path, opts.query);
    const callerSignal = opts.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new Error(ABORTED_MESSAGE);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const safe = sanitizeHeader(key, value);
          headers.set(safe.name, safe.value);
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeader("Authorization", token).value}`);
        }
        let bodyText: string | undefined;
        if (opts.body !== undefined) {
          assertSafeStructure(opts.body, "request body");
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), callerSignal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw new Error(ABORTED_MESSAGE);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Delay before the next attempt, honouring `Retry-After` when usable. */
  retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After") ?? "";
    const numeric = Number(raw);
    const at = Date.parse(raw);
    const seconds =
      raw.trim() !== "" && Number.isFinite(numeric)
        ? Math.max(numeric, 0)
        : Number.isFinite(at)
          ? Math.max(0, (at - Date.now()) / 1000)
          : 0;
    return seconds > 0
      ? Math.min(seconds * 1000, MAX_RETRY_DELAY_MS)
      : this.baseDelayMs * (attempt + 1);
  }
}

const PROTOTYPE: Record<string, unknown> = ClientCore.prototype as unknown as Record<string, unknown>;

for (const [operationId, method, suffix, shape] of ROWS) {
  const template = BASE_PATH + suffix;
  const pathCount = template.split("{").length - 1;
  PROTOTYPE[operationId] = function (this: ClientCore, ...args: unknown[]): Promise<unknown> {
    let index = 0;
    const pathValues: PathValue[] = [];
    let query: Record<string, QueryValue> | undefined;
    let body: unknown;
    for (const kind of shape) {
      if (kind === "p") {
        for (let slot = 0; slot < pathCount; slot += 1) {
          pathValues.push(args[index] as PathValue);
          index += 1;
        }
      } else if (kind === "q") {
        query = (args[index] as Record<string, QueryValue> | undefined) ?? {};
        index += 1;
      } else {
        body = args[index];
        index += 1;
      }
    }
    const options = args[index] as RequestOptions | undefined;
    return this.send(method, template, { pathValues, query, body, signal: options?.signal });
  };
}

/** Typed client for the OnSched Consumer API. */
export type OrchidClient = ClientCore & SdkMethods;

/** Constructor of {@link OrchidClient}. */
export const OrchidClient = ClientCore as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export type * from "./types";
