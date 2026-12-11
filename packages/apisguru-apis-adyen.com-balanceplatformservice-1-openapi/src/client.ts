/**
 * Zero-dependency TypeScript SDK for the Adyen Configuration API
 * (Balance Platform Service v1).
 *
 * Transport is built exclusively from Web Standards: fetch, URL, URLSearchParams,
 * Headers and AbortController.
 */
import {
  DEFAULT_BASE_URL,
  RETRYABLE_STATUS,
  assertSafeHeaders,
  assertSafePath,
  backoffDelay,
  buildQuery,
  fillPath,
  parseBody,
  parseRetryAfter,
  sanitizeJson,
  sleep,
} from "./transport";
import type {
  AccountHolder,
  AccountHolderInfo,
  AccountHolderUpdateRequest,
  BalanceAccount,
  BalanceAccountInfo,
  BalanceAccountUpdateRequest,
  BalancePlatform,
  BalancePlatformClientConfig,
  BankAccountIdentificationValidationRequest,
  Document,
  HttpMethod,
  LegalEntity,
  LegalEntityInfo,
  LegalEntityInfoRequiredType,
  PaginatedAccountHoldersResponse,
  PaginatedBalanceAccountsResponse,
  PaginatedPaymentInstrumentsResponse,
  PaginationQuery,
  PaymentInstrument,
  PaymentInstrumentGroup,
  PaymentInstrumentGroupInfo,
  PaymentInstrumentInfo,
  PaymentInstrumentRevealInfo,
  PaymentInstrumentUpdateRequest,
  QueryParams,
  RequestOptions,
  TransactionRule,
  TransactionRuleInfo,
  TransactionRuleResponse,
  TransactionRulesResponse,
  TransferInstrument,
  TransferInstrumentInfo,
  UpdatePaymentInstrument,
  VoidResponse,
} from "./models";

export type * from "./models";

export {
  DEFAULT_BASE_URL,
  RETRYABLE_STATUS,
  backoffDelay,
  buildQuery,
  fillPath,
  parseBody,
  parseRetryAfter,
  sleep,
} from "./transport";

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** Error thrown for every non-2xx response. */
export class BalancePlatformApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BalancePlatformApiError";
    this.status = status;
    this.body = body;
  }
}

// ---------------------------------------------------------------------------
// Endpoint manifest
// ---------------------------------------------------------------------------

/** A single OpenAPI operation together with the SDK method implementing it. */
export interface OperationDescriptor {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly sdkMethod: string;
}

function operation(
  method: HttpMethod,
  path: string,
  operationId: string,
  sdkMethod: string
): OperationDescriptor {
  return { method, path, operationId, sdkMethod };
}

/** Every operation exposed by this SDK, in OpenAPI declaration order. */
export const SDK_OPERATIONS: readonly OperationDescriptor[] = [
  operation("POST", "/accountHolders", "post-accountHolders", "createAccountHolder"),
  operation("GET", "/accountHolders/{id}", "get-accountHolders-id", "getAccountHolder"),
  operation("PATCH", "/accountHolders/{id}", "patch-accountHolders-id", "updateAccountHolder"),
  operation("GET", "/accountHolders/{id}/balanceAccounts", "get-accountHolders-id-balanceAccounts", "getAllBalanceAccountsOfAccountHolder"),
  operation("POST", "/balanceAccounts", "post-balanceAccounts", "createBalanceAccount"),
  operation("GET", "/balanceAccounts/{id}", "get-balanceAccounts-id", "getBalanceAccount"),
  operation("PATCH", "/balanceAccounts/{id}", "patch-balanceAccounts-id", "updateBalanceAccount"),
  operation("GET", "/balanceAccounts/{id}/paymentInstruments", "get-balanceAccounts-id-paymentInstruments", "getAllPaymentInstrumentsForBalanceAccount"),
  operation("GET", "/balancePlatforms/{id}", "get-balancePlatforms-id", "getBalancePlatform"),
  operation("GET", "/balancePlatforms/{id}/accountHolders", "get-balancePlatforms-id-accountHolders", "getAllAccountHoldersUnderBalancePlatform"),
  operation("POST", "/documents", "post-documents", "uploadDocumentForVerificationChecks"),
  operation("DELETE", "/documents/{id}", "delete-documents-id", "deleteDocument"),
  operation("GET", "/documents/{id}", "get-documents-id", "getDocument"),
  operation("PATCH", "/documents/{id}", "patch-documents-id", "updateDocument"),
  operation("POST", "/legalEntities", "post-legalEntities", "createLegalEntity"),
  operation("GET", "/legalEntities/{id}", "get-legalEntities-id", "getLegalEntity"),
  operation("PATCH", "/legalEntities/{id}", "patch-legalEntities-id", "updateLegalEntity"),
  operation("POST", "/paymentInstrumentGroups", "post-paymentInstrumentGroups", "createPaymentInstrumentGroup"),
  operation("GET", "/paymentInstrumentGroups/{id}", "get-paymentInstrumentGroups-id", "getPaymentInstrumentGroup"),
  operation("GET", "/paymentInstrumentGroups/{id}/transactionRules", "get-paymentInstrumentGroups-id-transactionRules", "getAllTransactionRulesForPaymentInstrumentGroup"),
  operation("POST", "/paymentInstruments", "post-paymentInstruments", "createPaymentInstrument"),
  operation("GET", "/paymentInstruments/{id}", "get-paymentInstruments-id", "getPaymentInstrument"),
  operation("PATCH", "/paymentInstruments/{id}", "patch-paymentInstruments-id", "updatePaymentInstrument"),
  operation("GET", "/paymentInstruments/{id}/reveal", "get-paymentInstruments-id-reveal", "getPanOfPaymentInstrument"),
  operation("GET", "/paymentInstruments/{id}/transactionRules", "get-paymentInstruments-id-transactionRules", "getAllTransactionRulesForPaymentInstrument"),
  operation("POST", "/transactionRules", "post-transactionRules", "createTransactionRule"),
  operation("DELETE", "/transactionRules/{transactionRuleId}", "delete-transactionRules-transactionRuleId", "deleteTransactionRule"),
  operation("GET", "/transactionRules/{transactionRuleId}", "get-transactionRules-transactionRuleId", "getTransactionRule"),
  operation("PATCH", "/transactionRules/{transactionRuleId}", "patch-transactionRules-transactionRuleId", "updateTransactionRule"),
  operation("POST", "/transferInstruments", "post-transferInstruments", "createTransferInstrument"),
  operation("DELETE", "/transferInstruments/{id}", "delete-transferInstruments-id", "deleteTransferInstrument"),
  operation("GET", "/transferInstruments/{id}", "get-transferInstruments-id", "getTransferInstrument"),
  operation("PATCH", "/transferInstruments/{id}", "patch-transferInstruments-id", "updateTransferInstrument"),
  operation("POST", "/validateBankAccountIdentification", "post-validateBankAccountIdentification", "validateBankAccountIdentification"),
];

/** One entry of the {@link SDK_ENDPOINTS} manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal `{ method, path, operationId }` manifest required by every Orchid SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = SDK_OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

interface CallOptions {
  body?: unknown;
  query?: QueryParams;
  pathParams?: Record<string, string>;
  request?: RequestOptions;
}

/**
 * Client for the Adyen Configuration API v1.
 *
 * All transport concerns (timeouts, abort signals, retries with backoff) live in
 * the private `request` method so each endpoint method stays a thin, fully typed
 * wrapper.
 */
export class BalancePlatformClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BalancePlatformClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    assertSafePath(path);
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin || url.pathname !== `${prefix}${relative}`) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    url.search = buildQuery(query).replace(/^\?/, "");
    return url.toString();
  }

  private async request<T>(method: HttpMethod, path: string, options: CallOptions = {}): Promise<T> {
    const target = fillPath(path, options.pathParams ?? {});
    const url = this.buildUrl(target, options.query);
    const payload =
      options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));
    const external = options.request?.signal ?? this.signal;
    const extraHeaders = options.request?.headers ?? {};
    assertSafeHeaders(extraHeaders);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = backoffDelay(attempt, parseRetryAfter(response.headers.get("Retry-After")));
          await sleep(delay, external);
          continue;
        }
        throw new BalancePlatformApiError(
          `HTTP ${response.status} for ${method} ${target}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof BalancePlatformApiError || attempt >= this.maxRetries) {
          throw error;
        }
        if (external?.aborted === true) {
          throw error;
        }
        await sleep(backoffDelay(attempt, null), external);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  // -- Account holders ------------------------------------------------------

  createAccountHolder(body: AccountHolderInfo, request?: RequestOptions): Promise<AccountHolder> {
    return this.request<AccountHolder>("POST", "/accountHolders", { body, request });
  }

  getAccountHolder(id: string, request?: RequestOptions): Promise<AccountHolder> {
    return this.request<AccountHolder>("GET", "/accountHolders/{id}", {
      pathParams: { id },
      request,
    });
  }

  updateAccountHolder(
    id: string,
    body: AccountHolderUpdateRequest,
    request?: RequestOptions
  ): Promise<AccountHolder> {
    return this.request<AccountHolder>("PATCH", "/accountHolders/{id}", {
      pathParams: { id },
      body,
      request,
    });
  }

  getAllBalanceAccountsOfAccountHolder(
    id: string,
    query?: PaginationQuery,
    request?: RequestOptions
  ): Promise<PaginatedBalanceAccountsResponse> {
    return this.request<PaginatedBalanceAccountsResponse>(
      "GET",
      "/accountHolders/{id}/balanceAccounts",
      { pathParams: { id }, query, request }
    );
  }

  // -- Balance accounts -----------------------------------------------------

  createBalanceAccount(body: BalanceAccountInfo, request?: RequestOptions): Promise<BalanceAccount> {
    return this.request<BalanceAccount>("POST", "/balanceAccounts", { body, request });
  }

  getBalanceAccount(id: string, request?: RequestOptions): Promise<BalanceAccount> {
    return this.request<BalanceAccount>("GET", "/balanceAccounts/{id}", {
      pathParams: { id },
      request,
    });
  }

  updateBalanceAccount(
    id: string,
    body: BalanceAccountUpdateRequest,
    request?: RequestOptions
  ): Promise<BalanceAccount> {
    return this.request<BalanceAccount>("PATCH", "/balanceAccounts/{id}", {
      pathParams: { id },
      body,
      request,
    });
  }

  getAllPaymentInstrumentsForBalanceAccount(
    id: string,
    query?: PaginationQuery,
    request?: RequestOptions
  ): Promise<PaginatedPaymentInstrumentsResponse> {
    return this.request<PaginatedPaymentInstrumentsResponse>(
      "GET",
      "/balanceAccounts/{id}/paymentInstruments",
      { pathParams: { id }, query, request }
    );
  }

  // -- Platform -------------------------------------------------------------

  getBalancePlatform(id: string, request?: RequestOptions): Promise<BalancePlatform> {
    return this.request<BalancePlatform>("GET", "/balancePlatforms/{id}", {
      pathParams: { id },
      request,
    });
  }

  getAllAccountHoldersUnderBalancePlatform(
    id: string,
    query?: PaginationQuery,
    request?: RequestOptions
  ): Promise<PaginatedAccountHoldersResponse> {
    return this.request<PaginatedAccountHoldersResponse>(
      "GET",
      "/balancePlatforms/{id}/accountHolders",
      { pathParams: { id }, query, request }
    );
  }

  // -- Documents ------------------------------------------------------------

  uploadDocumentForVerificationChecks(body: Document, request?: RequestOptions): Promise<Document> {
    return this.request<Document>("POST", "/documents", { body, request });
  }

  deleteDocument(id: string, request?: RequestOptions): Promise<VoidResponse> {
    return this.request<VoidResponse>("DELETE", "/documents/{id}", {
      pathParams: { id },
      request,
    });
  }

  getDocument(id: string, request?: RequestOptions): Promise<Document> {
    return this.request<Document>("GET", "/documents/{id}", { pathParams: { id }, request });
  }

  updateDocument(id: string, body: Document, request?: RequestOptions): Promise<Document> {
    return this.request<Document>("PATCH", "/documents/{id}", {
      pathParams: { id },
      body,
      request,
    });
  }

  // -- Legal entities -------------------------------------------------------

  createLegalEntity(
    body: LegalEntityInfoRequiredType,
    request?: RequestOptions
  ): Promise<LegalEntity> {
    return this.request<LegalEntity>("POST", "/legalEntities", { body, request });
  }

  getLegalEntity(id: string, request?: RequestOptions): Promise<LegalEntity> {
    return this.request<LegalEntity>("GET", "/legalEntities/{id}", {
      pathParams: { id },
      request,
    });
  }

  updateLegalEntity(
    id: string,
    body: LegalEntityInfo,
    request?: RequestOptions
  ): Promise<LegalEntity> {
    return this.request<LegalEntity>("PATCH", "/legalEntities/{id}", {
      pathParams: { id },
      body,
      request,
    });
  }

  // -- Payment instrument groups -------------------------------------------

  createPaymentInstrumentGroup(
    body: PaymentInstrumentGroupInfo,
    request?: RequestOptions
  ): Promise<PaymentInstrumentGroup> {
    return this.request<PaymentInstrumentGroup>("POST", "/paymentInstrumentGroups", {
      body,
      request,
    });
  }

  getPaymentInstrumentGroup(id: string, request?: RequestOptions): Promise<PaymentInstrumentGroup> {
    return this.request<PaymentInstrumentGroup>("GET", "/paymentInstrumentGroups/{id}", {
      pathParams: { id },
      request,
    });
  }

  getAllTransactionRulesForPaymentInstrumentGroup(
    id: string,
    request?: RequestOptions
  ): Promise<TransactionRulesResponse> {
    return this.request<TransactionRulesResponse>(
      "GET",
      "/paymentInstrumentGroups/{id}/transactionRules",
      { pathParams: { id }, request }
    );
  }

  // -- Payment instruments --------------------------------------------------

  createPaymentInstrument(
    body: PaymentInstrumentInfo,
    request?: RequestOptions
  ): Promise<PaymentInstrument> {
    return this.request<PaymentInstrument>("POST", "/paymentInstruments", { body, request });
  }

  getPaymentInstrument(id: string, request?: RequestOptions): Promise<PaymentInstrument> {
    return this.request<PaymentInstrument>("GET", "/paymentInstruments/{id}", {
      pathParams: { id },
      request,
    });
  }

  updatePaymentInstrument(
    id: string,
    body: PaymentInstrumentUpdateRequest,
    request?: RequestOptions
  ): Promise<UpdatePaymentInstrument> {
    return this.request<UpdatePaymentInstrument>("PATCH", "/paymentInstruments/{id}", {
      pathParams: { id },
      body,
      request,
    });
  }

  getPanOfPaymentInstrument(
    id: string,
    request?: RequestOptions
  ): Promise<PaymentInstrumentRevealInfo> {
    return this.request<PaymentInstrumentRevealInfo>("GET", "/paymentInstruments/{id}/reveal", {
      pathParams: { id },
      request,
    });
  }

  getAllTransactionRulesForPaymentInstrument(
    id: string,
    request?: RequestOptions
  ): Promise<TransactionRulesResponse> {
    return this.request<TransactionRulesResponse>(
      "GET",
      "/paymentInstruments/{id}/transactionRules",
      { pathParams: { id }, request }
    );
  }

  // -- Transaction rules ----------------------------------------------------

  createTransactionRule(
    body: TransactionRuleInfo,
    request?: RequestOptions
  ): Promise<TransactionRule> {
    return this.request<TransactionRule>("POST", "/transactionRules", { body, request });
  }

  deleteTransactionRule(
    transactionRuleId: string,
    request?: RequestOptions
  ): Promise<TransactionRule> {
    return this.request<TransactionRule>("DELETE", "/transactionRules/{transactionRuleId}", {
      pathParams: { transactionRuleId },
      request,
    });
  }

  getTransactionRule(
    transactionRuleId: string,
    request?: RequestOptions
  ): Promise<TransactionRuleResponse> {
    return this.request<TransactionRuleResponse>("GET", "/transactionRules/{transactionRuleId}", {
      pathParams: { transactionRuleId },
      request,
    });
  }

  updateTransactionRule(
    transactionRuleId: string,
    body: TransactionRuleInfo,
    request?: RequestOptions
  ): Promise<TransactionRule> {
    return this.request<TransactionRule>("PATCH", "/transactionRules/{transactionRuleId}", {
      pathParams: { transactionRuleId },
      body,
      request,
    });
  }

  // -- Transfer instruments -------------------------------------------------

  createTransferInstrument(
    body: TransferInstrumentInfo,
    request?: RequestOptions
  ): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("POST", "/transferInstruments", { body, request });
  }

  deleteTransferInstrument(id: string, request?: RequestOptions): Promise<void> {
    return this.request<void>("DELETE", "/transferInstruments/{id}", {
      pathParams: { id },
      request,
    });
  }

  getTransferInstrument(id: string, request?: RequestOptions): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("GET", "/transferInstruments/{id}", {
      pathParams: { id },
      request,
    });
  }

  updateTransferInstrument(
    id: string,
    body: TransferInstrumentInfo,
    request?: RequestOptions
  ): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("PATCH", "/transferInstruments/{id}", {
      pathParams: { id },
      body,
      request,
    });
  }

  // -- Bank account validation ----------------------------------------------

  validateBankAccountIdentification(
    body: BankAccountIdentificationValidationRequest,
    request?: RequestOptions
  ): Promise<VoidResponse> {
    return this.request<VoidResponse>("POST", "/validateBankAccountIdentification", {
      body,
      request,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: BalancePlatformClientConfig = {}): BalancePlatformClient {
  return new BalancePlatformClient(config);
}

// ---------------------------------------------------------------------------
// Convenience helpers
// ---------------------------------------------------------------------------

/** Options accepted by {@link collectPages}. */
export interface PaginationOptions {
  /** The number of items requested per page, maximum 100. */
  limit?: number;
  /** The number of items to skip before the first page. */
  offset?: number;
  /** Safety cap on the number of pages fetched. */
  maxPages?: number;
}

/**
 * Creates a client that authenticates with the `X-API-Key` header, matching the
 * `ApiKeyAuth` security scheme of the OpenAPI document.
 */
export function withApiKey(
  apiKey: string,
  config: BalancePlatformClientConfig = {}
): BalancePlatformClient {
  return new BalancePlatformClient({
    ...config,
    headers: { ...config.headers, "X-API-Key": apiKey },
  });
}

/**
 * Creates a client that authenticates with HTTP Basic credentials, matching the
 * `BasicAuth` security scheme of the OpenAPI document.
 */
export function withBasicAuth(
  username: string,
  password: string,
  config: BalancePlatformClientConfig = {}
): BalancePlatformClient {
  return new BalancePlatformClient({
    ...config,
    headers: { ...config.headers, Authorization: `Basic ${btoa(`${username}:${password}`)}` },
  });
}

/**
 * Follows the `hasNext` flag of a paginated list endpoint until the last page is
 * reached (or `maxPages` is exhausted) and returns every page in request order.
 */
export async function collectPages<T extends { hasNext?: boolean }>(
  fetchPage: (query: PaginationQuery) => Promise<T>,
  options: PaginationOptions = {}
): Promise<T[]> {
  const limit = options.limit ?? 10;
  const maxPages = options.maxPages ?? 100;
  let offset = options.offset ?? 0;
  const pages: T[] = [];
  for (let index = 0; index < maxPages; index += 1) {
    const page = await fetchPage({ limit, offset });
    pages.push(page);
    if (page.hasNext !== true) {
      return pages;
    }
    offset += limit;
  }
  return pages;
}
