/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Management Client
 * (Classic Administrator Calls, API version 2015-07-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/classicAdministrators",
    operationId: "ClassicAdministrators_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Whether an administrator is a service administrator, account administrator or co-administrator. */
export type ClassicAdministratorRole = string;

/** Classic Administrator properties. */
export interface ClassicAdministratorProperties {
  /** The email address of the administrator. */
  readonly emailAddress?: string;
  /** The role of the administrator. */
  readonly role?: ClassicAdministratorRole;
}

/** Classic Administrators. */
export interface ClassicAdministrator {
  /** The ID of the administrator. */
  readonly id?: string;
  /** The name of the administrator. */
  readonly name?: string;
  /** The properties of the administrator. */
  readonly properties?: ClassicAdministratorProperties;
  /** The type of the administrator. */
  readonly type?: string;
}

/** ClassicAdministrator list result information. */
export interface ClassicAdministratorListResult {
  /** The URL to use for getting the next set of results. */
  readonly nextLink?: string;
  /** An array of administrators. */
  readonly value?: readonly ClassicAdministrator[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
}

/** Options accepted by `ClassicAdministrators_List`. */
export interface ClassicAdministratorsListParams {
  /** The ID of the target subscription. */
  subscriptionId: string;
  /** The API version to use for this operation. */
  apiVersion?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-07-01";
const ADMINISTRATORS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/classicAdministrators";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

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

/**
 * Typed client for the Azure Authorization Management Client
 * (Classic Administrator Calls).
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const admins = await client.classicAdministratorsList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/classicAdministrators`
   * — gets service administrator, account administrator, and co-administrators for the subscription.
   */
  async classicAdministratorsList(
    params: ClassicAdministratorsListParams,
    options: RequestOptions = {}
  ): Promise<ClassicAdministratorListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Authorization/classicAdministrators`;
    return this.request<ClassicAdministratorListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * Follows `nextLink` until the whole classic administrator collection has been
   * read, concatenating every page into a single list.
   */
  async classicAdministratorsListAll(
    params: ClassicAdministratorsListParams,
    options: RequestOptions = {}
  ): Promise<readonly ClassicAdministrator[]> {
    const collected: ClassicAdministrator[] = [];
    let page = await this.classicAdministratorsList(params, options);
    for (const entry of page.value ?? []) {
      collected.push(entry);
    }
    let guard = 0;
    while (typeof page.nextLink === "string" && page.nextLink.length > 0) {
      guard += 1;
      if (guard > 100) {
        throw new Error("Pagination guard exceeded while listing classic administrators");
      }
      const next: ClassicAdministratorListResult = await this.requestAbsolute<ClassicAdministratorListResult>(
        "GET",
        page.nextLink,
        options
      );
      for (const entry of next.value ?? []) {
        collected.push(entry);
      }
      page = next;
    }
    return collected;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.send<T>(method, this.buildUrl(path, query).toString(), options);
  }

  private async requestAbsolute<T>(method: string, absoluteUrl: string, options: RequestOptions): Promise<T> {
    const target = new URL(absoluteUrl);
    const origin = new URL(this.baseUrl).origin;
    if (target.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.send<T>(method, target.toString(), options);
  }

  private async send<T>(method: string, url: string, options: RequestOptions): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** The template path of the single operation, as written in the OpenAPI document. */
export const CLASSIC_ADMINISTRATORS_PATH = ADMINISTRATORS_PATH;
