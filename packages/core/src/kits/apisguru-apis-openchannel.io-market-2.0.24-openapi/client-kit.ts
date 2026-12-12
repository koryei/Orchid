/**
 * The OpenChannel Market HTTP client: route table, URL pinning, single-flight
 * bearer-token refresh and the retry/backoff transport every operation uses.
 */
import { ApiError, ValidationError } from "./errors";
import { RETRYABLE_STATUS, retryDelay, sleep } from "./retry";
import {
  UNSAFE_KEYS,
  bearer,
  credential,
  fillPath,
  guard,
  headerName,
  headerValue,
  parseBody,
  redact,
} from "./guards";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  PathParams,
  RequestOptions,
  TokenProvider,
} from "./types";

/** Compact method codes: one letter per HTTP verb. */
const VERBS = { G: "GET", P: "POST", D: "DELETE", A: "PATCH" } as const;

/** Every OpenAPI path once, prefixed by the verbs it supports. */
const ROUTE_TABLE = `GP /apps
G /apps/bySafeName/{safeName}
G /apps/textSearch
G /apps/versions
DG /apps/{appId}
P /apps/{appId}/live
P /apps/{appId}/publish
DGAP /apps/{appId}/versions/{version}
P /apps/{appId}/versions/{version}/status
P /custom-gateway/payment/{ownershipId}
P /custom-gateway/refund/{ownershipId}
G /developerAccounts
DGAP /developerAccounts/{developerAccountId}
G /developers
DGAP /developers/{developerId}
G /events/{eventId}
GP /files
G /files/byIdOrUrl
G /files/download
P /files/url
G /markets/this
G /ownership
P /ownership/install
P /ownership/uninstall/{ownershipId}
GAP /ownership/{ownershipId}
DGP /permission/apps/{appId}
GP /reviews
DGAP /reviews/{reviewId}
P /stats/increment/{field}
G /stats/series/{period}/{fields}
G /stats/total
GP /stripe-gateway/developer/{developerId}/accounts
D /stripe-gateway/developer/{developerId}/accounts/{stripeId}
GP /stripe-gateway/user/{userId}/cards
DP /stripe-gateway/user/{userId}/cards/{cardId}
G /transactions
DGP /transactions/{transactionId}
G /userAccounts
DGAP /userAccounts/{userAccountId}
G /users
DGAP /users/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.split("\n").flatMap((line) => {
  const [codes, path] = line.split(" ");
  const route = path ?? "";
  return [...(codes ?? "")].map((code) => {
    const method = VERBS[code as keyof typeof VERBS];
    return { method, path: route, operationId: method.toLowerCase() + route.replace(/[/{}]/g, "_") };
  });
});

/** Default API root (first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://market.openchannel.io/v2";

/**
 * Typed client for the OpenChannel Market API.
 *
 * One generic request pipeline ({@link OrchidClient.call}) serves every
 * operation; the named helpers below are thin typed views over it.
 *
 * @example
 * const client = new OrchidClient({ username: marketKey, password: "" });
 * const market = await client.getMarket();
 */
export class OrchidClient {
  /** Configured API root. */
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly root: string;
  private readonly auth: string | undefined;
  private readonly staticToken: string | undefined;
  private readonly provider: TokenProvider | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly retries: number;
  private readonly delayMs: number;
  private readonly fetchFn: FetchLike;
  private cached: string | undefined;
  private pending: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const base = new URL(this.baseUrl);
    this.origin = base.origin;
    this.root = base.pathname.replace(/\/$/, "");
    const user = options.username;
    this.auth =
      user === undefined
        ? undefined
        : `Basic ${btoa(`${credential(user, "username")}:${credential(options.password ?? "", "password")}`)}`;
    this.staticToken = options.token === undefined ? undefined : bearer(options.token);
    this.provider = options.getToken;
    this.extra = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: object = {}): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    guard(relative.includes("//") || relative.includes("\\"), "Suspicious path (SSRF blocked)");
    const url = new URL(base + relative);
    guard(url.protocol !== "https:" && url.protocol !== "http:", `Unsupported protocol: ${url.protocol}`);
    guard(url.username !== "" || url.password !== "", "Credentials in URL are not allowed");
    guard(
      url.origin !== this.origin || url.host !== new URL(this.baseUrl).host || !url.pathname.startsWith(this.root),
      "URL origin mismatch (SSRF blocked)"
    );
    for (const [key, value] of Object.entries(query)) {
      guard(UNSAFE_KEYS.has(key), `Unsafe query parameter name: ${key}`);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any OpenAPI operation by method, path template and parameters. */
  call<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams = {},
    query: object = {},
    options: RequestOptions = {},
    body?: BodyInit
  ): Promise<T> {
    let url: URL;
    try {
      url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
    } catch (error) {
      return Promise.reject(error);
    }
    return this.send<T>(method, pathTemplate, url, options, body);
  }

  /**
   * Resolve the bearer token. A forced refresh invalidates the cached token but
   * still joins the in-flight refresh promise, so N concurrent 401s trigger one
   * call to the token provider (single flight).
   */
  private async token(force: boolean): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.staticToken;
    }
    if (this.pending === undefined) {
      if (!force && this.cached !== undefined) {
        return this.cached;
      }
      this.cached = undefined;
      this.pending = this.provider()
        .then((value) => {
          const valid = bearer(value);
          this.cached = valid;
          return valid;
        })
        .finally(() => {
          this.pending = undefined;
        });
    }
    return this.pending;
  }

  /** Retry/backoff transport shared by every operation. */
  private async send<T>(
    method: string,
    template: string,
    url: URL,
    options: RequestOptions,
    body?: BodyInit
  ): Promise<T> {
    let refreshed = false;
    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(headerName(key), headerValue(value));
        }
        let auth = this.auth;
        if (auth === undefined) {
          const token = await this.token(false);
          if (token !== undefined) {
            auth = `Bearer ${token}`;
          }
        }
        if (auth !== undefined) {
          headers.set("Authorization", auth);
        }
        headers.set("Accept", "application/json");
        if (typeof body === "string") {
          headers.set("Content-Type", "application/json");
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
        if (response.status === 401 && !refreshed && this.provider !== undefined) {
          refreshed = true;
          await this.token(true);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.retries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), attempt, this.delayMs));
          continue;
        }
        const detail = typeof parsed === "string" ? parsed : JSON.stringify(parsed ?? null);
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${template}: ${detail}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof ValidationError) {
          throw error;
        }
        if (attempt >= this.retries) {
          throw error instanceof Error ? new Error(redact(error.message)) : error;
        }
        await sleep(this.delayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new ApiError(redact(`Request failed: ${method} ${template}`), 0, undefined);
  }

  /** `GET /markets/this` - the current marketplace. */
  getMarket(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.call("GET", "/markets/this", {}, {}, options);
  }

  /** `GET /apps/{appId}` - a single APPROVED or SUSPENDED app. */
  getApp(
    appId: string,
    params: { userId?: string; trackViews?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.call("GET", "/apps/{appId}", { appId }, params, options);
  }

  /** `DELETE /apps/{appId}` - removes an app and all of its versions. */
  removeApp(appId: string, developerId: string, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/apps/{appId}", { appId }, { developerId }, options);
  }

  /** `GET /files` - paginated list of files. */
  listFiles(params: object = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.call("GET", "/files", {}, params, options);
  }

  /** `GET /reviews` - paginated list of reviews. */
  listReviews(params: object = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.call("GET", "/reviews", {}, params, options);
  }

  /** `GET /stats/total` - totals for the requested fields. */
  getStatsTotal(
    params: { fields: string; query?: string; start?: number; end?: number },
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.call("GET", "/stats/total", {}, params, options);
  }

  /** `GET /transactions/{transactionId}` - reads a transaction. */
  getTransaction(transactionId: string, options: RequestOptions = {}): Promise<void> {
    return this.call("GET", "/transactions/{transactionId}", { transactionId }, {}, options);
  }

  /** `GET /users` - paginated list of users. */
  listUsers(params: object = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.call("GET", "/users", {}, params, options);
  }

  /** `GET /users/{userId}` - a single user. */
  getUser(userId: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.call("GET", "/users/{userId}", { userId }, {}, options);
  }

  /** `DELETE /users/{userId}` - removes a user. */
  removeUser(userId: string, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/users/{userId}", { userId }, {}, options);
  }

  /** `POST /files` - uploads a file as multipart form data. */
  uploadFile(
    file: Blob,
    params: { isPrivate?: boolean; hash?: string; fileName?: string } = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    const form = new FormData();
    form.append("file", file, params.fileName ?? "upload.bin");
    return this.call("POST", "/files", {}, { isPrivate: params.isPrivate, hash: params.hash }, options, form);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
