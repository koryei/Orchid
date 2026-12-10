/**
 * Zero-dependency TypeScript SDK for the Up Banking API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-up.com.au-v1-openapi.json`.
 */
import type {
  CreateWebhookRequest,
  CreateWebhookResponse,
  GetAccountResponse,
  GetCategoryResponse,
  GetTransactionResponse,
  GetWebhookResponse,
  ListAccountsQuery,
  ListAccountsResponse,
  ListCategoriesResponse,
  ListTagsResponse,
  ListTransactionsQuery,
  ListTransactionsResponse,
  ListWebhookDeliveryLogsResponse,
  ListWebhooksResponse,
  PageQuery,
  PingResponse,
  UpdateTransactionCategoryRequest,
  UpdateTransactionTagsRequest,
  WebhookEventCallback,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link UpClient}. */
export interface UpClientOptions {
  /** API root, defaults to `https://api.up.com.au/api/v1`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link UpClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class UpApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "UpApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.up.com.au/api/v1";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof UpApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Up Banking API v1. */
export class UpClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: UpClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof UpApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new UpApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- accounts -----------------------------------------------------------

  /** `GET /accounts` - Lists accounts, optionally filtered by type or ownership. */
  listAccounts(query: ListAccountsQuery = {}): Promise<ListAccountsResponse> {
    return this.request<ListAccountsResponse>("GET", "/accounts", { query });
  }

  /** `GET /accounts/{id}` - Retrieves a single account by identifier. */
  getAccount(id: string): Promise<GetAccountResponse> {
    return this.request<GetAccountResponse>("GET", "/accounts/{id}", { pathParams: { id } });
  }

  /** `GET /accounts/{accountId}/transactions` - Lists transactions for one account. */
  listAccountTransactions(accountId: string, query: ListTransactionsQuery = {}): Promise<ListTransactionsResponse> {
    return this.request<ListTransactionsResponse>("GET", "/accounts/{accountId}/transactions", {
      pathParams: { accountId },
      query,
    });
  }

  // ---- categories ---------------------------------------------------------

  /** `GET /categories` - Lists all categories and their ancestry. */
  listCategories(parent?: string): Promise<ListCategoriesResponse> {
    return this.request<ListCategoriesResponse>("GET", "/categories", {
      query: parent === undefined ? {} : { "filter[parent]": parent },
    });
  }

  /** `GET /categories/{id}` - Retrieves a single category and its ancestry. */
  getCategory(id: string): Promise<GetCategoryResponse> {
    return this.request<GetCategoryResponse>("GET", "/categories/{id}", { pathParams: { id } });
  }

  // ---- tags ---------------------------------------------------------------

  /** `GET /tags` - Lists every tag currently in use. */
  listTags(query: PageQuery = {}): Promise<ListTagsResponse> {
    return this.request<ListTagsResponse>("GET", "/tags", { query });
  }

  // ---- transactions -------------------------------------------------------

  /** `GET /transactions` - Lists transactions across all accounts. */
  listTransactions(query: ListTransactionsQuery = {}): Promise<ListTransactionsResponse> {
    return this.request<ListTransactionsResponse>("GET", "/transactions", { query });
  }

  /** `GET /transactions/{id}` - Retrieves a single transaction by identifier. */
  getTransaction(id: string): Promise<GetTransactionResponse> {
    return this.request<GetTransactionResponse>("GET", "/transactions/{id}", { pathParams: { id } });
  }

  /** `PATCH /transactions/{transactionId}/relationships/category` - Sets or clears a transaction category. */
  async updateTransactionCategory(
    transactionId: string,
    body: UpdateTransactionCategoryRequest
  ): Promise<void> {
    await this.request<void>("PATCH", "/transactions/{transactionId}/relationships/category", {
      pathParams: { transactionId },
      body,
    });
  }

  /** `POST /transactions/{transactionId}/relationships/tags` - Associates tags with a transaction. */
  async addTransactionTags(transactionId: string, body: UpdateTransactionTagsRequest): Promise<void> {
    await this.request<void>("POST", "/transactions/{transactionId}/relationships/tags", {
      pathParams: { transactionId },
      body,
    });
  }

  /** `DELETE /transactions/{transactionId}/relationships/tags` - Disassociates tags from a transaction. */
  async removeTransactionTags(transactionId: string, body: UpdateTransactionTagsRequest): Promise<void> {
    await this.request<void>("DELETE", "/transactions/{transactionId}/relationships/tags", {
      pathParams: { transactionId },
      body,
    });
  }

  // ---- utility ------------------------------------------------------------

  /** `GET /util/ping` - Verifies that authentication is functioning. */
  ping(): Promise<PingResponse> {
    return this.request<PingResponse>("GET", "/util/ping");
  }

  // ---- webhooks -----------------------------------------------------------

  /** `GET /webhooks` - Lists configured webhooks. */
  listWebhooks(query: PageQuery = {}): Promise<ListWebhooksResponse> {
    return this.request<ListWebhooksResponse>("GET", "/webhooks", { query });
  }

  /** `POST /webhooks` - Creates a webhook for a given URL. */
  createWebhook(body: CreateWebhookRequest): Promise<CreateWebhookResponse> {
    return this.request<CreateWebhookResponse>("POST", "/webhooks", { body });
  }

  /** `GET /webhooks/{id}` - Retrieves a single webhook by identifier. */
  getWebhook(id: string): Promise<GetWebhookResponse> {
    return this.request<GetWebhookResponse>("GET", "/webhooks/{id}", { pathParams: { id } });
  }

  /** `DELETE /webhooks/{id}` - Deletes a webhook. */
  async deleteWebhook(id: string): Promise<void> {
    await this.request<void>("DELETE", "/webhooks/{id}", { pathParams: { id } });
  }

  /** `GET /webhooks/{webhookId}/logs` - Lists delivery logs for a webhook. */
  listWebhookLogs(webhookId: string, query: PageQuery = {}): Promise<ListWebhookDeliveryLogsResponse> {
    return this.request<ListWebhookDeliveryLogsResponse>("GET", "/webhooks/{webhookId}/logs", {
      pathParams: { webhookId },
      query,
    });
  }

  /** `POST /webhooks/{webhookId}/ping` - Sends a `PING` event to a webhook. */
  pingWebhook(webhookId: string): Promise<WebhookEventCallback> {
    return this.request<WebhookEventCallback>("POST", "/webhooks/{webhookId}/ping", {
      pathParams: { webhookId },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/accounts", operationId: "listAccounts" },
  { method: "GET", path: "/accounts/{id}", operationId: "getAccount" },
  { method: "GET", path: "/accounts/{accountId}/transactions", operationId: "listAccountTransactions" },
  { method: "GET", path: "/categories", operationId: "listCategories" },
  { method: "GET", path: "/categories/{id}", operationId: "getCategory" },
  { method: "GET", path: "/tags", operationId: "listTags" },
  { method: "GET", path: "/transactions", operationId: "listTransactions" },
  { method: "GET", path: "/transactions/{id}", operationId: "getTransaction" },
  {
    method: "PATCH",
    path: "/transactions/{transactionId}/relationships/category",
    operationId: "updateTransactionCategory",
  },
  {
    method: "POST",
    path: "/transactions/{transactionId}/relationships/tags",
    operationId: "addTransactionTags",
  },
  {
    method: "DELETE",
    path: "/transactions/{transactionId}/relationships/tags",
    operationId: "removeTransactionTags",
  },
  { method: "GET", path: "/util/ping", operationId: "ping" },
  { method: "GET", path: "/webhooks", operationId: "listWebhooks" },
  { method: "POST", path: "/webhooks", operationId: "createWebhook" },
  { method: "GET", path: "/webhooks/{id}", operationId: "getWebhook" },
  { method: "DELETE", path: "/webhooks/{id}", operationId: "deleteWebhook" },
  { method: "GET", path: "/webhooks/{webhookId}/logs", operationId: "listWebhookLogs" },
  { method: "POST", path: "/webhooks/{webhookId}/ping", operationId: "pingWebhook" },
];
