/**
 * Zero-dependency TypeScript SDK for the Fire Financial Services Business API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-fire.com-1.0-openapi.json` is implemented here and
 * declared in {@link SDK_ENDPOINTS}.
 */
import type {
  AccessTokenResponse,
  Account,
  AccountsResponse,
  ApiApplicationResponse,
  AspspsResponse,
  AuthenticationRequest,
  BankTransferMode1Request,
  BankTransferMode2Request,
  Batch,
  BatchApproversResponse,
  BatchItemsResponse,
  BatchesQuery,
  Card,
  CardsResponse,
  DirectDebit,
  DirectDebitsResponse,
  InternalTransferItemRequest,
  InternationalTransferItemRequest,
  Mandate,
  MandatesResponse,
  NewAccountRequest,
  NewApiApplicationRequest,
  NewBatchItemResponse,
  NewBatchRequest,
  NewBatchResponse,
  NewCardRequest,
  NewCardResponse,
  NewPaymentRequest,
  NewPaymentRequestResponse,
  PayeeBankAccountsResponse,
  PaymentRequestDetails,
  TransactionsFilterQuery,
  TransactionsV1Query,
  TransactionsV1Response,
  TransactionsV3Query,
  TransactionsV3Response,
  User,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Primitive accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Primitive (or list of primitives) accepted as a query parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/** Configuration for {@link FireClient}. */
export interface FireClientOptions {
  /** API root, defaults to `https://api.fire.com/business`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link FireClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /**
   * Async bearer token supplier, invoked before every authenticated request.
   * Concurrent calls share a single in-flight refresh so a token is never
   * minted twice in parallel.
   */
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
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  /** Set to `false` for endpoints that do not require a bearer token. */
  auth?: boolean;
}

/** Error thrown for any non-2xx response or transport failure. */
export class FireApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FireApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.fire.com/business";
const MAX_RETRY_AFTER_MS = 5_000;

function assertHeaderSafe(value: string): string {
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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, PathValue>,
  query?: Record<string, QueryValue>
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
      if (value === undefined) continue;
      url.searchParams.delete(key);
      if (Array.isArray(value)) {
        for (const entry of value) {
          url.searchParams.append(key, String(entry));
        }
      } else {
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
  if (err instanceof FireApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Fire Financial Services Business API v1. */
export class FireClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private inFlightToken?: Promise<string | undefined>;

  constructor(options: FireClientOptions = {}) {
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
          err instanceof FireApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return undefined;
    }
    if (!this.inFlightToken) {
      this.inFlightToken = Promise.resolve(this.getToken()).finally(() => {
        this.inFlightToken = undefined;
      });
    }
    return this.inFlightToken;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderSafe(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertHeaderSafe(value));
      }
    }
    if (opts.auth !== false) {
      const bearer = await this.resolveToken();
      if (bearer) {
        headers.set("Authorization", assertHeaderSafe(`Bearer ${bearer}`));
      }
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
      const error = new FireApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- accounts -----------------------------------------------------------

  /** `GET /v1/accounts` - List all fire.com Accounts. */
  getAccounts(): Promise<AccountsResponse> {
    return this.request<AccountsResponse>("GET", "/v1/accounts");
  }

  /** `POST /v1/accounts` - Add a new account. */
  addAccount(body: NewAccountRequest): Promise<Account> {
    return this.request<Account>("POST", "/v1/accounts", { body });
  }

  /** `GET /v1/accounts/{ican}` - Retrieve the details of an account. */
  getAccountById(ican: number): Promise<Account> {
    return this.request<Account>("GET", "/v1/accounts/{ican}", { pathParams: { ican } });
  }

  // ---- transactions -------------------------------------------------------

  /** `GET /v1/accounts/{ican}/transactions` - List transactions (v1). */
  getTransactionsByAccountIdv1(ican: number, query: TransactionsV1Query): Promise<TransactionsV1Response> {
    return this.request<TransactionsV1Response>("GET", "/v1/accounts/{ican}/transactions", {
      pathParams: { ican },
      query: { limit: query.limit, offset: query.offset },
    });
  }

  /** `GET /v1/accounts/{ican}/transactions/filter` - Filtered transactions (v1). */
  getTransactionsByAccountIdFiltered(
    ican: number,
    query: TransactionsFilterQuery
  ): Promise<TransactionsV1Response> {
    return this.request<TransactionsV1Response>("GET", "/v1/accounts/{ican}/transactions/filter", {
      pathParams: { ican },
      query: {
        dateRangeFrom: query.dateRangeFrom,
        dateRangeTo: query.dateRangeTo,
        searchKeyword: query.searchKeyword,
        transactionTypes: query.transactionTypes,
        offset: query.offset,
      },
    });
  }

  /** `GET /v3/accounts/{ican}/transactions` - List transactions (v3, paged). */
  getTransactionsByAccountIdv3(ican: number, query: TransactionsV3Query = {}): Promise<TransactionsV3Response> {
    return this.request<TransactionsV3Response>("GET", "/v3/accounts/{ican}/transactions", {
      pathParams: { ican },
      query: {
        limit: query.limit,
        dateRangeFrom: query.dateRangeFrom,
        dateRangeTo: query.dateRangeTo,
        startAfter: query.startAfter,
      },
    });
  }

  // ---- authentication & applications --------------------------------------

  /** `POST /v1/apps` - Create a new API Application. */
  createApiApplication(body: NewApiApplicationRequest): Promise<ApiApplicationResponse> {
    return this.request<ApiApplicationResponse>("POST", "/v1/apps", { body });
  }

  /** `POST /v1/apps/accesstokens` - Exchange credentials for an access token. */
  authenticate(body: AuthenticationRequest): Promise<AccessTokenResponse> {
    return this.request<AccessTokenResponse>("POST", "/v1/apps/accesstokens", { body, auth: false });
  }

  // ---- open banking -------------------------------------------------------

  /** `GET /v1/aspsps` - Get list of ASPSPs / Banks. */
  getListOfAspsps(currency?: string): Promise<AspspsResponse> {
    return this.request<AspspsResponse>("GET", "/v1/aspsps", { query: { currency } });
  }

  /** `POST /v1/paymentrequests` - Create a Fire Open Payment request. */
  newPaymentRequest(body: NewPaymentRequest): Promise<NewPaymentRequestResponse> {
    return this.request<NewPaymentRequestResponse>("POST", "/v1/paymentrequests", { body });
  }

  /** `GET /v1/payments/{paymentUuid}` - Get Payment Details. */
  getPaymentDetails(paymentUuid: string): Promise<PaymentRequestDetails> {
    return this.request<PaymentRequestDetails>("GET", "/v1/payments/{paymentUuid}", {
      pathParams: { paymentUuid },
    });
  }

  // ---- payment batches ----------------------------------------------------

  /** `GET /v1/batches` - List batches. */
  getBatches(query: BatchesQuery = {}): Promise<BatchItemsResponse> {
    return this.request<BatchItemsResponse>("GET", "/v1/batches", {
      query: {
        batchStatus: query.batchStatus,
        batchTypes: query.batchTypes,
        orderBy: query.orderBy,
        order: query.order,
      },
    });
  }

  /** `POST /v1/batches` - Create a new batch of payments. */
  createBatchPayment(body: NewBatchRequest): Promise<NewBatchResponse> {
    return this.request<NewBatchResponse>("POST", "/v1/batches", { body });
  }

  /** `GET /v1/batches/{batchUuid}` - Get details of a single Batch. */
  getDetailsSingleBatch(batchUuid: string): Promise<Batch> {
    return this.request<Batch>("GET", "/v1/batches/{batchUuid}", { pathParams: { batchUuid } });
  }

  /** `PUT /v1/batches/{batchUuid}` - Submit a batch for approval. */
  async submitBatch(batchUuid: string): Promise<void> {
    await this.request<void>("PUT", "/v1/batches/{batchUuid}", { pathParams: { batchUuid } });
  }

  /** `DELETE /v1/batches/{batchUuid}` - Cancel a batch. */
  async cancelBatchPayment(batchUuid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/batches/{batchUuid}", { pathParams: { batchUuid } });
  }

  /** `GET /v1/batches/{batchUuid}/approvals` - List approvers for a batch. */
  getListofApproversForBatch(batchUuid: string): Promise<BatchApproversResponse> {
    return this.request<BatchApproversResponse>("GET", "/v1/batches/{batchUuid}/approvals", {
      pathParams: { batchUuid },
    });
  }

  /** `GET /v1/batches/{batchUuid}/banktransfers` - List bank transfer items. */
  getItemsBatchBankTransfer(batchUuid: string, offset?: number, limit?: number): Promise<BatchItemsResponse> {
    return this.request<BatchItemsResponse>("GET", "/v1/batches/{batchUuid}/banktransfers", {
      pathParams: { batchUuid },
      query: { offset, limit },
    });
  }

  /** `POST /v1/batches/{batchUuid}/banktransfers` - Add a bank transfer payment. */
  addBankTransferBatchPayment(
    batchUuid: string,
    body: BankTransferMode1Request | BankTransferMode2Request
  ): Promise<NewBatchItemResponse> {
    return this.request<NewBatchItemResponse>("POST", "/v1/batches/{batchUuid}/banktransfers", {
      pathParams: { batchUuid },
      body,
    });
  }

  /** `DELETE /v1/batches/{batchUuid}/banktransfers/{itemUuid}` - Remove a bank transfer payment. */
  async deleteBankTransferBatchPayment(batchUuid: string, itemUuid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/batches/{batchUuid}/banktransfers/{itemUuid}", {
      pathParams: { batchUuid, itemUuid },
    });
  }

  /** `GET /v1/batches/{batchUuid}/internaltransfers` - List internal transfer items. */
  getItemsBatchInternalTransfer(batchUuid: string, offset?: number, limit?: number): Promise<BatchItemsResponse> {
    return this.request<BatchItemsResponse>("GET", "/v1/batches/{batchUuid}/internaltransfers", {
      pathParams: { batchUuid },
      query: { offset, limit },
    });
  }

  /** `POST /v1/batches/{batchUuid}/internaltransfers` - Add an internal transfer payment. */
  addInternalTransferBatchPayment(
    batchUuid: string,
    body: InternalTransferItemRequest
  ): Promise<NewBatchItemResponse> {
    return this.request<NewBatchItemResponse>("POST", "/v1/batches/{batchUuid}/internaltransfers", {
      pathParams: { batchUuid },
      body,
    });
  }

  /** `DELETE /v1/batches/{batchUuid}/internaltransfers/{itemUuid}` - Remove an internal transfer payment. */
  async deleteInternalTransferBatchPayment(batchUuid: string, itemUuid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/batches/{batchUuid}/internaltransfers/{itemUuid}", {
      pathParams: { batchUuid, itemUuid },
    });
  }

  /** `GET /v2/batches/{batchUuid}/internationaltransfers` - List international transfer items. */
  getItemsBatchInternationalTransfer(
    batchUuid: string,
    offset?: number,
    limit?: number
  ): Promise<BatchItemsResponse> {
    return this.request<BatchItemsResponse>("GET", "/v2/batches/{batchUuid}/internationaltransfers", {
      pathParams: { batchUuid },
      query: { offset, limit },
    });
  }

  /** `POST /v2/batches/{batchUuid}/internationaltransfers` - Add an international transfer payment. */
  addInternationalTransferBatchPayment(
    batchUuid: string,
    body: InternationalTransferItemRequest
  ): Promise<NewBatchItemResponse> {
    return this.request<NewBatchItemResponse>("POST", "/v2/batches/{batchUuid}/internationaltransfers", {
      pathParams: { batchUuid },
      body,
    });
  }

  /** `DELETE /v2/batches/{batchUuid}/internationaltransfers/{itemUuid}` - Remove an international transfer payment. */
  async deleteInternationalTransferBatchPayment(batchUuid: string, itemUuid: string): Promise<void> {
    await this.request<void>("DELETE", "/v2/batches/{batchUuid}/internationaltransfers/{itemUuid}", {
      pathParams: { batchUuid, itemUuid },
    });
  }

  // ---- cards --------------------------------------------------------------

  /** `GET /v1/cards` - View list of cards. */
  getListofCards(): Promise<CardsResponse> {
    return this.request<CardsResponse>("GET", "/v1/cards");
  }

  /** `POST /v1/cards` - Create a new debit card. */
  createNewCard(body: NewCardRequest): Promise<NewCardResponse> {
    return this.request<NewCardResponse>("POST", "/v1/cards", { body });
  }

  /** `POST /v1/cards/{cardId}/block` - Block a card. */
  async blockCard(cardId: number): Promise<void> {
    await this.request<void>("POST", "/v1/cards/{cardId}/block", { pathParams: { cardId } });
  }

  /** `POST /v1/cards/{cardId}/unblock` - Unblock a card. */
  async unblockCard(cardId: number): Promise<void> {
    await this.request<void>("POST", "/v1/cards/{cardId}/unblock", { pathParams: { cardId } });
  }

  /** `GET /v1/cards/{cardId}/transactions` - List card transactions. */
  getListofCardTransactions(cardId: number, limit?: number, offset?: number): Promise<TransactionsV1Response[]> {
    return this.request<TransactionsV1Response[]>("GET", "/v1/cards/{cardId}/transactions", {
      pathParams: { cardId },
      query: { limit, offset },
    });
  }

  // ---- direct debits ------------------------------------------------------

  /** `GET /v1/directdebits` - Get all DD payments associated with a mandate. */
  getDirectDebitsForMandateUuid(mandateUuid: string): Promise<DirectDebitsResponse> {
    return this.request<DirectDebitsResponse>("GET", "/v1/directdebits", { query: { mandateUuid } });
  }

  /** `GET /v1/directdebits/{directDebitUuid}` - Get the details of a direct debit. */
  getDirectDebitByUuid(directDebitUuid: string): Promise<DirectDebit> {
    return this.request<DirectDebit>("GET", "/v1/directdebits/{directDebitUuid}", {
      pathParams: { directDebitUuid },
    });
  }

  /** `POST /v1/directdebits/{directDebitUuid}/reject` - Reject a direct debit payment. */
  async rejectDirectDebit(directDebitUuid: string): Promise<void> {
    await this.request<void>("POST", "/v1/directdebits/{directDebitUuid}/reject", {
      pathParams: { directDebitUuid },
    });
  }

  /** `GET /v1/mandates` - List all direct debit mandates. */
  getDirectDebitMandates(): Promise<MandatesResponse> {
    return this.request<MandatesResponse>("GET", "/v1/mandates");
  }

  /** `GET /v1/mandates/{mandateUuid}` - Get direct debit mandate details. */
  getMandate(mandateUuid: string): Promise<Mandate> {
    return this.request<Mandate>("GET", "/v1/mandates/{mandateUuid}", { pathParams: { mandateUuid } });
  }

  /** `POST /v1/mandates/{mandateUuid}` - Update a mandate alias. */
  async updateMandateAlias(mandateUuid: string, alias?: string): Promise<void> {
    await this.request<void>("POST", "/v1/mandates/{mandateUuid}", {
      pathParams: { mandateUuid },
      body: alias === undefined ? undefined : { alias },
    });
  }

  /** `POST /v1/mandates/{mandateUuid}/activate` - Activate a mandate. */
  async activateMandate(mandateUuid: string): Promise<void> {
    await this.request<void>("POST", "/v1/mandates/{mandateUuid}/activate", {
      pathParams: { mandateUuid },
    });
  }

  /** `POST /v1/mandates/{mandateUuid}/cancel` - Cancel a mandate. */
  async cancelMandateByUuid(mandateUuid: string): Promise<void> {
    await this.request<void>("POST", "/v1/mandates/{mandateUuid}/cancel", {
      pathParams: { mandateUuid },
    });
  }

  // ---- payees -------------------------------------------------------------

  /** `GET /v1/payees` - List all payee bank accounts. */
  getPayees(): Promise<PayeeBankAccountsResponse> {
    return this.request<PayeeBankAccountsResponse>("GET", "/v1/payees");
  }

  // ---- users --------------------------------------------------------------

  /** `GET /v1/user/{userId}` - Returns details of a specific user. */
  getUser(userId: number): Promise<User> {
    return this.request<User>("GET", "/v1/user/{userId}", { pathParams: { userId } });
  }

  /** `GET /v1/users` - Returns list of all users on the account. */
  getUsers(): Promise<User[]> {
    return this.request<User[]>("GET", "/v1/users");
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK:
 * one entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/accounts", operationId: "getAccounts" },
  { method: "POST", path: "/v1/accounts", operationId: "addAccount" },
  { method: "GET", path: "/v1/accounts/{ican}", operationId: "getAccountById" },
  { method: "GET", path: "/v1/accounts/{ican}/transactions", operationId: "getTransactionsByAccountIdv1" },
  { method: "GET", path: "/v1/accounts/{ican}/transactions/filter", operationId: "getTransactionsByAccountIdFiltered" },
  { method: "POST", path: "/v1/apps", operationId: "createApiApplication" },
  { method: "POST", path: "/v1/apps/accesstokens", operationId: "authenticate" },
  { method: "GET", path: "/v1/aspsps", operationId: "getListOfAspsps" },
  { method: "GET", path: "/v1/batches", operationId: "getBatches" },
  { method: "POST", path: "/v1/batches", operationId: "createBatchPayment" },
  { method: "DELETE", path: "/v1/batches/{batchUuid}", operationId: "cancelBatchPayment" },
  { method: "GET", path: "/v1/batches/{batchUuid}", operationId: "getDetailsSingleBatch" },
  { method: "PUT", path: "/v1/batches/{batchUuid}", operationId: "submitBatch" },
  { method: "GET", path: "/v1/batches/{batchUuid}/approvals", operationId: "getListofApproversForBatch" },
  { method: "GET", path: "/v1/batches/{batchUuid}/banktransfers", operationId: "getItemsBatchBankTransfer" },
  { method: "POST", path: "/v1/batches/{batchUuid}/banktransfers", operationId: "addBankTransferBatchPayment" },
  { method: "DELETE", path: "/v1/batches/{batchUuid}/banktransfers/{itemUuid}", operationId: "deleteBankTransferBatchPayment" },
  { method: "GET", path: "/v1/batches/{batchUuid}/internaltransfers", operationId: "getItemsBatchInternalTrasnfer" },
  { method: "POST", path: "/v1/batches/{batchUuid}/internaltransfers", operationId: "addInternalTransferBatchPayment" },
  { method: "DELETE", path: "/v1/batches/{batchUuid}/internaltransfers/{itemUuid}", operationId: "deleteInternalTransferBatchPayment" },
  { method: "GET", path: "/v1/cards", operationId: "getListofCards" },
  { method: "POST", path: "/v1/cards", operationId: "createNewCard" },
  { method: "POST", path: "/v1/cards/{cardId}/block", operationId: "blockCard" },
  { method: "GET", path: "/v1/cards/{cardId}/transactions", operationId: "getListofCardTransactions" },
  { method: "POST", path: "/v1/cards/{cardId}/unblock", operationId: "unblockCard" },
  { method: "GET", path: "/v1/directdebits", operationId: "getDirectDebitsForMandateUuid" },
  { method: "GET", path: "/v1/directdebits/{directDebitUuid}", operationId: "getDirectDebitByUuid" },
  { method: "POST", path: "/v1/directdebits/{directDebitUuid}/reject", operationId: "rejectDirectDebit" },
  { method: "GET", path: "/v1/mandates", operationId: "getDirectDebitMandates" },
  { method: "GET", path: "/v1/mandates/{mandateUuid}", operationId: "getMandate" },
  { method: "POST", path: "/v1/mandates/{mandateUuid}", operationId: "updateMandateAlias" },
  { method: "POST", path: "/v1/mandates/{mandateUuid}/activate", operationId: "activateMandate" },
  { method: "POST", path: "/v1/mandates/{mandateUuid}/cancel", operationId: "cancelMandateByUuid" },
  { method: "GET", path: "/v1/payees", operationId: "getPayees" },
  { method: "POST", path: "/v1/paymentrequests", operationId: "newPaymentRequest" },
  { method: "GET", path: "/v1/payments/{paymentUuid}", operationId: "getPaymentDetails" },
  { method: "GET", path: "/v1/user/{userId}", operationId: "getUser" },
  { method: "GET", path: "/v1/users", operationId: "getUsers" },
  { method: "GET", path: "/v2/batches/{batchUuid}/internationaltransfers", operationId: "getItemsBatchInternationalTransfer" },
  { method: "POST", path: "/v2/batches/{batchUuid}/internationaltransfers", operationId: "addInternationalTransferBatchPayment" },
  { method: "DELETE", path: "/v2/batches/{batchUuid}/internationaltransfers/{itemUuid}", operationId: "deleteInternationalTransferBatchPayment" },
  { method: "GET", path: "/v3/accounts/{ican}/transactions", operationId: "getTransactionsByAccountIdv3" },
];
