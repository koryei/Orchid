/**
 * Zero-dependency TypeScript SDK for the Vonage Subaccounts API
 * (`apisguru-apis-nexmo.com-subaccounts-1.0.8-openapi`).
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
  { method: "GET", path: "/{api_key}/balance-transfers", operationId: "retrieveBalanceTransfers" },
  { method: "POST", path: "/{api_key}/balance-transfers", operationId: "transferBalance" },
  { method: "GET", path: "/{api_key}/credit-transfers", operationId: "retrieveCreditTransfers" },
  { method: "POST", path: "/{api_key}/credit-transfers", operationId: "transferCredit" },
  { method: "GET", path: "/{api_key}/subaccounts", operationId: "retrieveSubaccountsList" },
  { method: "POST", path: "/{api_key}/subaccounts", operationId: "createSubAccount" },
  { method: "GET", path: "/{api_key}/subaccounts/{subaccount_key}", operationId: "retrieveSubaccount" },
  { method: "PATCH", path: "/{api_key}/subaccounts/{subaccount_key}", operationId: "modifySubaccount" },
  { method: "POST", path: "/{api_key}/transfer-number", operationId: "transferNumber" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A subaccount owned by a primary account. */
export interface Subaccount {
  api_key?: string;
  balance?: number;
  created_at?: string;
  credit_limit?: number;
  name?: string;
  primary_account_api_key?: string;
  suspended?: boolean;
  use_primary_account_balance?: boolean;
}

/** A freshly created subaccount, including its generated secret. */
export interface SubaccountCreate extends Subaccount {
  secret?: string;
}

/** Embedded payload of `GET /{api_key}/subaccounts`. */
export interface SubaccountsAllEmbedded {
  primary_account?: Subaccount;
  subaccounts?: Subaccount[];
}

/** Response of `GET /{api_key}/subaccounts`. */
export interface SubaccountsAllResponse {
  _embedded?: SubaccountsAllEmbedded;
}

/** A recorded balance transfer. */
export interface BalanceTransfer {
  amount?: number;
  balance_transfer_id?: string;
  created_at?: string;
  from?: string;
  reference?: string;
  to?: string;
}

/** A recorded credit transfer. */
export interface CreditTransfer {
  amount?: number;
  created_at?: string;
  credit_transfer_id?: string;
  from?: string;
  reference?: string;
  to?: string;
}

/** Response of `GET /{api_key}/balance-transfers`. */
export interface ListBalanceTransfersResponse {
  _embedded?: { balance_transfers?: BalanceTransfer[] };
}

/** Response of `GET /{api_key}/credit-transfers`. */
export interface ListCreditTransfersResponse {
  _embedded?: { "credit-transfers"?: CreditTransfer[] };
}

/** Body shared by balance and credit transfers. */
export interface TransferBalanceOrCreditRequest {
  from: string;
  to: string;
  amount: number;
  reference?: string;
}

/** Body of `POST /{api_key}/transfer-number`. */
export interface TransferNumberRequest {
  country?: string;
  from?: string;
  number?: number;
  to?: string;
}

/** Response of `POST /{api_key}/transfer-number`. */
export interface TransferNumberResponse {
  country?: string;
  from?: string;
  number?: string;
  to?: string;
}

/** Body of `POST /{api_key}/subaccounts`. */
export interface NewSubaccountRequest {
  name: string;
  secret?: string;
  use_primary_account_balance?: boolean;
}

/** Body of `PATCH /{api_key}/subaccounts/{subaccount_key}`. */
export interface ModifySubaccountRequest {
  name?: string;
  suspended?: boolean;
  use_primary_account_balance?: boolean;
}

/** Query parameters of the transfer listing endpoints. */
export interface TransferListParams {
  start_date: string;
  end_date?: string;
  subaccount?: string | readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Primary account API key used for Basic auth. */
  apiKey?: string;
  /** Primary account API secret used for Basic auth. */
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

const DEFAULT_BASE_URL = "https://api.nexmo.com/accounts";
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function joinList(value: string | readonly string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : value.join(",");
}

interface RequestInit2 {
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/**
 * Typed client for the Vonage Subaccounts API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "acc6111f", apiSecret: "s3cret" });
 * const list = await client.retrieveSubaccountsList("acc6111f");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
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

  /** `GET /{api_key}/balance-transfers` */
  async retrieveBalanceTransfers(
    apiKey: string,
    params: TransferListParams,
    options: RequestOptions = {}
  ): Promise<ListBalanceTransfersResponse> {
    return this.request<ListBalanceTransfersResponse>(
      "GET",
      `/${encodeSegment(apiKey)}/balance-transfers`,
      {
        query: {
          start_date: params.start_date,
          end_date: params.end_date,
          subaccount: joinList(params.subaccount),
        },
      },
      options
    );
  }

  /** `POST /{api_key}/balance-transfers` */
  async transferBalance(
    apiKey: string,
    body: TransferBalanceOrCreditRequest,
    options: RequestOptions = {}
  ): Promise<BalanceTransfer> {
    return this.request<BalanceTransfer>(
      "POST",
      `/${encodeSegment(apiKey)}/balance-transfers`,
      { body },
      options
    );
  }

  /** `GET /{api_key}/credit-transfers` */
  async retrieveCreditTransfers(
    apiKey: string,
    params: TransferListParams,
    options: RequestOptions = {}
  ): Promise<ListCreditTransfersResponse> {
    return this.request<ListCreditTransfersResponse>(
      "GET",
      `/${encodeSegment(apiKey)}/credit-transfers`,
      {
        query: {
          start_date: params.start_date,
          end_date: params.end_date,
          subaccount: joinList(params.subaccount),
        },
      },
      options
    );
  }

  /** `POST /{api_key}/credit-transfers` */
  async transferCredit(
    apiKey: string,
    body: TransferBalanceOrCreditRequest,
    options: RequestOptions = {}
  ): Promise<CreditTransfer> {
    return this.request<CreditTransfer>(
      "POST",
      `/${encodeSegment(apiKey)}/credit-transfers`,
      { body },
      options
    );
  }

  /** `GET /{api_key}/subaccounts` */
  async retrieveSubaccountsList(apiKey: string, options: RequestOptions = {}): Promise<SubaccountsAllResponse> {
    return this.request<SubaccountsAllResponse>("GET", `/${encodeSegment(apiKey)}/subaccounts`, {}, options);
  }

  /** `POST /{api_key}/subaccounts` */
  async createSubAccount(
    apiKey: string,
    body: NewSubaccountRequest,
    options: RequestOptions = {}
  ): Promise<SubaccountCreate> {
    return this.request<SubaccountCreate>("POST", `/${encodeSegment(apiKey)}/subaccounts`, { body }, options);
  }

  /** `GET /{api_key}/subaccounts/{subaccount_key}` */
  async retrieveSubaccount(
    apiKey: string,
    subaccountKey: string,
    options: RequestOptions = {}
  ): Promise<Subaccount> {
    return this.request<Subaccount>(
      "GET",
      `/${encodeSegment(apiKey)}/subaccounts/${encodeSegment(subaccountKey)}`,
      {},
      options
    );
  }

  /** `PATCH /{api_key}/subaccounts/{subaccount_key}` */
  async modifySubaccount(
    apiKey: string,
    subaccountKey: string,
    body: ModifySubaccountRequest,
    options: RequestOptions = {}
  ): Promise<Subaccount> {
    return this.request<Subaccount>(
      "PATCH",
      `/${encodeSegment(apiKey)}/subaccounts/${encodeSegment(subaccountKey)}`,
      { body },
      options
    );
  }

  /** `POST /{api_key}/transfer-number` */
  async transferNumber(
    apiKey: string,
    body: TransferNumberRequest,
    options: RequestOptions = {}
  ): Promise<TransferNumberResponse> {
    return this.request<TransferNumberResponse>(
      "POST",
      `/${encodeSegment(apiKey)}/transfer-number`,
      { body },
      options
    );
  }

  private authorization(): string | undefined {
    if (this.apiKey === undefined || this.apiSecret === undefined) {
      return undefined;
    }
    return `Basic ${btoa(`${this.apiKey}:${this.apiSecret}`)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    init: RequestInit2,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
        const authorization = this.authorization();
        if (authorization !== undefined) {
          headers.set("Authorization", authorization);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
