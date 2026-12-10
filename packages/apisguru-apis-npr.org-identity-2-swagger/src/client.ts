/**
 * Zero-dependency TypeScript SDK for the NPR Identity Service
 * (`apisguru-apis-npr.org-identity-2-swagger`).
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
  { method: "POST", path: "/v2/following", operationId: "postFollowing" },
  { method: "PUT", path: "/v2/stations", operationId: "updateStations" },
  { method: "DELETE", path: "/v2/user", operationId: "deleteUser" },
  { method: "GET", path: "/v2/user", operationId: "getUser" },
  { method: "POST", path: "/v2/user/inherit", operationId: "inheritFromTempUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A program (aggregation) a user has shown an affiliation with. */
export interface Affiliation {
  readonly id: string;
  readonly href: string;
  readonly following: boolean;
  readonly title?: string;
  readonly rating?: number;
  readonly daysSinceLastListen?: number;
  readonly notif_following?: readonly string[];
  readonly notif_rated?: readonly string[];
}

/** An experimental grouping for A/B testing. */
export interface Cohort {
  readonly id: string;
  readonly name: string;
  readonly public?: string;
  readonly test?: string;
}

/** A station a user has an affiliation with. */
export interface Organization {
  readonly id: string;
  readonly displayName: string;
  readonly call: string;
  readonly city: string;
  readonly logo?: string;
  readonly smallLogo?: string;
  readonly donationUrl?: string;
  readonly serviceId?: string;
  readonly notif_org?: readonly string[];
}

/** Algolia search credentials for the logged-in user. */
export interface Algolia {
  readonly apiKey: string;
}

/** The user-specific payload carried by `attributes` of a user document. */
export interface UserData {
  readonly id: string;
  readonly cohort: Cohort;
  readonly organizations: readonly Organization[];
  readonly algolia: readonly Algolia[];
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly totalListeningTime?: string;
  readonly affiliations?: readonly Affiliation[];
}

/** A serialized error returned inside an error document. */
export interface ServiceError {
  readonly code: number;
  readonly text?: string;
  readonly debug?: string;
}

/** Base Collection.Doc+JSON document envelope. */
export interface CollectionDocument {
  readonly version: string;
  readonly href: string;
  readonly attributes: Record<string, unknown>;
  readonly items: readonly unknown[];
  readonly links: Record<string, unknown>;
  readonly errors: readonly unknown[];
}

/** The Collection.Doc+JSON document wrapping user data. */
export interface UserDocument extends Omit<CollectionDocument, "attributes" | "errors"> {
  readonly attributes: UserData;
  readonly errors: readonly ServiceError[];
}

/** The Collection.Doc+JSON document wrapping an error result. */
export interface ErrorDocument extends Omit<CollectionDocument, "errors"> {
  readonly errors: readonly ServiceError[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer access token (sent as `Authorization: Bearer <token>`). */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://identity.api.npr.org";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for the NPR Identity Service.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const user = await client.getUser();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v2/user` — the latest state information about the logged-in user. */
  async getUser(options: RequestOptions = {}): Promise<UserDocument> {
    return this.request<UserDocument>("GET", "/v2/user", {}, undefined, options);
  }

  /** `DELETE /v2/user` — delete the logged-in user's account. */
  async deleteUser(options: RequestOptions = {}): Promise<UserDocument> {
    return this.request<UserDocument>("DELETE", "/v2/user", {}, undefined, options);
  }

  /** `POST /v2/following` — update the following status of an aggregation. */
  async postFollowing(affiliation: Affiliation, options: RequestOptions = {}): Promise<UserDocument> {
    return this.request<UserDocument>("POST", "/v2/following", {}, affiliation, options);
  }

  /** `PUT /v2/stations` — update the logged-in user's favorite station(s). */
  async updateStations(
    stationIds: readonly number[],
    options: RequestOptions & { readonly contentType?: string } = {}
  ): Promise<UserDocument> {
    const contentType = options.contentType ?? "application/json";
    return this.request<UserDocument>(
      "PUT",
      "/v2/stations",
      {},
      stationIds,
      options,
      contentType
    );
  }

  /** `POST /v2/user/inherit` — copy listening data from a temporary user account. */
  async inheritFromTempUser(tempUser: number, options: RequestOptions = {}): Promise<UserDocument> {
    return this.request<UserDocument>("POST", "/v2/user/inherit", { temp_user: tempUser }, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    contentType = "application/json"
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", contentType);
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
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
