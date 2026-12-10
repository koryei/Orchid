/**
 * Zero-dependency TypeScript SDK for the Adyen Configuration API
 * (Balance Platform Service v1).
 *
 * Transport is built exclusively from Web Standards: fetch, URL, URLSearchParams,
 * Headers and AbortController.
 */

/** Free-form JSON object used by the Adyen request and response bodies. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of the {@link SDK_ENDPOINTS} manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** HTTP verbs used by the Configuration API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** A single OpenAPI operation descriptor. */
export interface OperationDescriptor extends EndpointSpec {
  readonly method: HttpMethod;
  /** Name of the SDK method implementing this operation. */
  readonly sdkMethod: string;
}

/** Values accepted in a query string. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | readonly (string | number)[];

/** Query string parameters of one request. */
export type QueryParams = Record<string, QueryValue>;

/** Offset/limit pagination shared by the list endpoints. */
export interface PaginationQuery {
  /** The number of items to skip. */
  offset?: number;
  /** The number of items returned per page, maximum 100. */
  limit?: number;
  [key: string]: QueryValue;
}

/** Configuration for {@link BalancePlatformClient}. */
export interface BalancePlatformClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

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

/** Base URL of the documented test environment. */
export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/bcl/v1";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const BASE_RETRY_DELAY_MS = 50;
const MAX_RETRY_DELAY_MS = 2000;

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function retryDelayMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
  }
  return Math.min(BASE_RETRY_DELAY_MS * (attempt + 1), MAX_RETRY_DELAY_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Replaces the `{param}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

/** Serializes query parameters, skipping `undefined`/`null` values. */
export function buildQuery(query?: QueryParams): string {
  if (query === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length === 0 ? "" : `?${serialized}`;
}

// ---------------------------------------------------------------------------
// Resource models
// ---------------------------------------------------------------------------

/** Response shape of endpoints that answer with an empty JSON object. */
export type VoidResponse = JsonObject;

export interface Amount extends JsonObject {
  currency: string;
  value: number;
}

export interface Balance extends JsonObject {
  currency: string;
  balance: number;
  reserved: number;
  available: number;
}

export interface Address extends JsonObject {
  city?: string;
  country: string;
  houseNumberOrName?: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
  street2?: string;
}

export interface Phone extends JsonObject {
  number: string;
  type: "Landline" | "Mobile" | string;
}

export interface ContactDetails extends JsonObject {
  email: string;
  phone: Phone;
  address: Address;
  webAddress?: string;
}

export interface AccountHolderCapability extends JsonObject {
  allowed?: boolean;
  allowedLevel?: "high" | "low" | "medium" | "notApplicable";
  enabled?: boolean;
  requested?: boolean;
  requestedLevel?: "high" | "low" | "medium" | "notApplicable";
  verificationStatus?: "invalid" | "pending" | "rejected" | "valid";
}

export interface AccountHolder extends JsonObject {
  id: string;
  legalEntityId: string;
  balancePlatform?: string;
  capabilities?: Record<string, AccountHolderCapability>;
  contactDetails?: ContactDetails;
  description?: string;
  primaryBalanceAccount?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
}

export interface AccountHolderInfo extends JsonObject {
  legalEntityId: string;
  balancePlatform?: string;
  capabilities?: Record<string, AccountHolderCapability>;
  contactDetails?: ContactDetails;
  description?: string;
  reference?: string;
  timeZone?: string;
}

export interface AccountHolderUpdateRequest extends JsonObject {
  id?: string;
  legalEntityId?: string;
  balancePlatform?: string;
  capabilities?: Record<string, AccountHolderCapability>;
  contactDetails?: ContactDetails;
  description?: string;
  primaryBalanceAccount?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
}

export interface BalanceAccount extends JsonObject {
  id: string;
  accountHolderId: string;
  balances?: Balance[];
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
}

export interface BalanceAccountInfo extends JsonObject {
  accountHolderId: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
}

export interface BalanceAccountUpdateRequest extends JsonObject {
  accountHolderId?: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  status?: "Active" | "Closed" | "Inactive" | "Suspended";
  timeZone?: string;
}

export interface BalancePlatform extends JsonObject {
  id: string;
  description?: string;
  status?: string;
}

export interface PaginatedAccountHoldersResponse extends JsonObject {
  accountHolders: AccountHolder[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedBalanceAccountsResponse extends JsonObject {
  balanceAccounts: BalanceAccount[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedPaymentInstrumentsResponse extends JsonObject {
  paymentInstruments: PaymentInstrument[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaymentInstrumentGroup extends JsonObject {
  balancePlatform: string;
  txVariant: string;
  id?: string;
  description?: string;
  reference?: string;
  properties?: Record<string, string>;
}

export interface PaymentInstrumentGroupInfo extends JsonObject {
  balancePlatform: string;
  txVariant: string;
  description?: string;
  reference?: string;
  properties?: Record<string, string>;
}

export interface PaymentInstrument extends JsonObject {
  id: string;
  balanceAccountId: string;
  issuingCountryCode: string;
  type: "bankAccount" | "card";
  card?: JsonObject;
  bankAccount?: JsonObject;
  description?: string;
  paymentInstrumentGroupId?: string;
  reference?: string;
  status?: string;
}

export interface PaymentInstrumentInfo extends JsonObject {
  balanceAccountId: string;
  issuingCountryCode: string;
  type: "bankAccount" | "card";
  card?: JsonObject;
  description?: string;
  paymentInstrumentGroupId?: string;
  reference?: string;
  status?: string;
}

export interface PaymentInstrumentUpdateRequest extends JsonObject {
  balanceAccountId?: string;
  card?: JsonObject;
  status?: string;
  statusComment?: string;
}

export interface UpdatePaymentInstrument extends PaymentInstrument {}

export interface PaymentInstrumentRevealInfo extends JsonObject {
  pan: string;
  expiration: { month?: string; year?: string };
  cvc: string;
}

export interface TransactionRule extends JsonObject {
  id?: string;
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  amount?: Amount;
  countries?: string[];
  interval?: JsonObject;
  status?: "active" | "inactive";
  startDate?: string;
  endDate?: string;
  maxTransactions?: number;
  paymentInstrumentId?: string;
  paymentInstrumentGroupId?: string;
}

export interface TransactionRuleInfo extends JsonObject {
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  amount?: Amount;
  countries?: string[];
  interval?: JsonObject;
  status?: "active" | "inactive";
  startDate?: string;
  endDate?: string;
  maxTransactions?: number;
  paymentInstrumentId?: string;
  paymentInstrumentGroupId?: string;
}

export interface TransactionRuleResponse extends JsonObject {
  transactionRule?: TransactionRule;
}

export interface TransactionRulesResponse extends JsonObject {
  transactionRules?: TransactionRule[];
}

export interface TransferInstrument extends JsonObject {
  id: string;
  legalEntityId: string;
  type: "bankAccount" | "recurringDetail";
  bankAccount: BankAccountInfo;
}

export interface TransferInstrumentInfo extends JsonObject {
  legalEntityId: string;
  type: "bankAccount" | "recurringDetail";
  bankAccount: BankAccountInfo;
}

export interface BankAccountInfo extends JsonObject {
  currencyCode: string;
  accountNumber?: string;
  accountType?: string;
  bankBicSwift?: string;
  bankCity?: string;
  bankCode?: string;
  bankName?: string;
  branchCode?: string;
  checkCode?: string;
  countryCode?: string;
  iban?: string;
}

export interface Document extends JsonObject {
  id?: string;
  type: string;
  description: string;
  owner?: JsonObject;
  attachments?: JsonObject[];
  fileName?: string;
  creationDate?: string;
  modificationDate?: string;
  number?: string;
}

export interface LegalEntity extends JsonObject {
  id: string;
  type?: "individual" | "organization";
  capabilities?: Record<string, JsonObject>;
  entityAssociations?: JsonObject[];
  individual?: JsonObject;
  organization?: JsonObject;
  reference?: string;
  transferInstruments?: JsonObject[];
}

export interface LegalEntityInfoRequiredType extends JsonObject {
  type: "individual" | "organization";
  capabilities?: Record<string, JsonObject>;
  entityAssociations?: JsonObject[];
  individual?: JsonObject;
  organization?: JsonObject;
  reference?: string;
}

export interface LegalEntityInfo extends JsonObject {
  type?: "individual" | "organization";
  capabilities?: Record<string, JsonObject>;
  entityAssociations?: JsonObject[];
  individual?: JsonObject;
  organization?: JsonObject;
  reference?: string;
}

export interface BankAccountIdentificationValidationRequest extends JsonObject {
  accountIdentification: JsonObject;
}

export interface RestServiceError extends JsonObject {
  type: string;
  errorCode: string;
  title: string;
  detail: string;
  status: number;
  instance?: string;
  requestId?: string;
  invalidFields?: JsonObject[];
}

// ---------------------------------------------------------------------------
// Endpoint manifest
// ---------------------------------------------------------------------------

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
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * {@link BalancePlatformClient.request} so each endpoint method stays a thin,
 * fully typed wrapper.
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
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    url.search = buildQuery(query).replace(/^\?/, "");
    return url.toString();
  }

  private async request<T>(method: HttpMethod, path: string, options: CallOptions = {}): Promise<T> {
    const target = fillPath(path, options.pathParams ?? {});
    const url = this.buildUrl(target, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.request?.signal ?? this.signal;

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
        for (const [key, value] of Object.entries(options.request?.headers ?? {})) {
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
          await sleep(retryDelayMs(attempt, response.headers.get("Retry-After")));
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
        await sleep(retryDelayMs(attempt, null));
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

  uploadDocumentForVerificationChecks(
    body: Document,
    request?: RequestOptions
  ): Promise<Document> {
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
