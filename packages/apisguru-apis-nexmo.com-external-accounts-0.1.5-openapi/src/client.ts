/**
 * Zero-dependency TypeScript SDK for the Nexmo/Vonage External Accounts API
 * (`apisguru-apis-nexmo.com-external-accounts-0.1.5-openapi`).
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
  { method: "GET", path: "/", operationId: "GetAllAccounts" },
  { method: "POST", path: "/messenger", operationId: "CreateMessengerAccount" },
  { method: "DELETE", path: "/messenger/{external_id}", operationId: "DeleteMessengerAccount" },
  { method: "GET", path: "/messenger/{external_id}", operationId: "GetMessengerAccount" },
  { method: "PATCH", path: "/messenger/{external_id}", operationId: "UpdateMessengerAccount" },
  { method: "GET", path: "/viber_service_msg/{external_id}", operationId: "GetVSMAccount" },
  { method: "GET", path: "/whatsapp/{external_id}", operationId: "GetWAAccount" },
  { method: "POST", path: "/{provider}/{external_id}/applications", operationId: "LinkApplication" },
  {
    method: "DELETE",
    path: "/{provider}/{external_id}/applications/{application_id}",
    operationId: "UnliWithoutApplicationnkApplication",
  },
];

/** Chat channel provider of an external account. */
export type Provider = "messenger" | "viber_service_msg" | "whatsapp";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An external account as returned by the API. */
export interface Account {
  readonly external_id: string;
  readonly api_key: string;
  readonly provider: string;
  readonly name?: string;
  readonly applications?: readonly string[];
  readonly access_token?: string;
}

/** Paginated `GET /` response envelope. */
export interface AccountListResponse {
  readonly _embedded?: readonly Account[];
  readonly _links?: Readonly<Record<string, { readonly href?: string } | undefined>>;
  readonly page_number?: number;
  readonly page_size?: number;
}

/** Payload for `POST /messenger`. */
export interface CreateMessengerAccountInput {
  readonly external_id: string;
  readonly access_token: string;
  readonly applications?: readonly string[];
  readonly name?: string;
}

/** Payload for `PATCH /messenger/{external_id}`. */
export interface UpdateMessengerAccountInput {
  readonly access_token?: string;
  readonly applications?: readonly string[];
  readonly name?: string;
}

/** Query parameters for `GET /`. */
export interface ListAccountsParams {
  readonly provider?: Provider;
  readonly pageNumber?: number;
  readonly pageSize?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Basic-auth username (used together with `apiSecret`). */
  apiKey?: string;
  /** Basic-auth password (used together with `apiKey`). */
  apiSecret?: string;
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

const DEFAULT_BASE_URL = "https://api.nexmo.com/beta/chatapp-accounts";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal and control characters. */
function pathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[/\\]/.test(value) || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function buildQuery(query: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const encoded = params.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}

/**
 * Typed client for the External Accounts API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NEXMO_TOKEN });
 * const accounts = await client.listAccounts({ provider: "whatsapp" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.token !== undefined) {
      this.authorization = `Bearer ${options.token}`;
    } else if (options.apiKey !== undefined && options.apiSecret !== undefined) {
      this.authorization = `Basic ${btoa(`${options.apiKey}:${options.apiSecret}`)}`;
    } else {
      this.authorization = undefined;
    }
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const encoded = buildQuery(query);
    if (encoded.length > 0) {
      url.search = encoded;
    }
    return url;
  }

  /** `GET /` — retrieve all accounts you own. */
  async listAccounts(
    params: ListAccountsParams = {},
    options: RequestOptions = {}
  ): Promise<AccountListResponse> {
    return this.request<AccountListResponse>(
      "GET",
      "/",
      {
        provider: params.provider,
        page_number: params.pageNumber,
        page_size: params.pageSize,
      },
      undefined,
      options
    );
  }

  /** `POST /messenger` — create a Messenger account. */
  async createMessengerAccount(
    input: CreateMessengerAccountInput,
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>("POST", "/messenger", {}, input, options);
  }

  /** `GET /messenger/{external_id}` — retrieve a Messenger account. */
  async getMessengerAccount(externalId: string, options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>(
      "GET",
      `/messenger/${pathParam(externalId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH /messenger/{external_id}` — update a Messenger account. */
  async updateMessengerAccount(
    externalId: string,
    input: UpdateMessengerAccountInput,
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>(
      "PATCH",
      `/messenger/${pathParam(externalId)}`,
      {},
      input,
      options
    );
  }

  /** `DELETE /messenger/{external_id}` — delete a Messenger account. */
  async deleteMessengerAccount(externalId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `/messenger/${pathParam(externalId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /viber_service_msg/{external_id}` — retrieve a Viber Service Message account. */
  async getViberServiceMsgAccount(
    externalId: string,
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>(
      "GET",
      `/viber_service_msg/${pathParam(externalId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /whatsapp/{external_id}` — retrieve a Whatsapp account. */
  async getWhatsappAccount(externalId: string, options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>(
      "GET",
      `/whatsapp/${pathParam(externalId)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /{provider}/{external_id}/applications` — link an application to an account. */
  async linkApplication(
    provider: Provider,
    externalId: string,
    application: string,
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>(
      "POST",
      `/${pathParam(provider)}/${pathParam(externalId)}/applications`,
      {},
      { application },
      options
    );
  }

  /** `DELETE /{provider}/{external_id}/applications/{application_id}` — unlink an application. */
  async unlinkApplication(
    provider: Provider,
    externalId: string,
    applicationId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `/${pathParam(provider)}/${pathParam(externalId)}/applications/${pathParam(applicationId)}`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          if (response.status === 204 || parsed === undefined) {
            return undefined as unknown as T;
          }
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
