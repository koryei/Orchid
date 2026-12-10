/**
 * Zero-dependency TypeScript SDK for the Adyen Configuration API (Balance
 * Platform Service v2).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import {
  FORBIDDEN_JSON_KEYS,
  TokenRefresher,
  assertSafeHeader,
  assertSafePathParam,
  redactUrl,
  sanitizeJsonValue,
} from "./security";

export {
  FORBIDDEN_JSON_KEYS,
  TokenRefresher,
  assertSafeHeader,
  assertSafePathParam,
  findHostileInput,
  redactUrl,
  sanitizeJsonValue,
} from "./security";

export type { HardeningLimits } from "./security";

/** Loose JSON object shape used for free-form Adyen payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Values of the `method` field of one operation, as declared by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** A single OpenAPI operation descriptor. */
export interface OperationDescriptor extends EndpointSpec {
  readonly method: HttpMethod;
  /** Name of the SDK method that implements this operation. */
  readonly sdkMethod: string;
  readonly summary: string;
  readonly tag: string;
}

/** Configuration for {@link BalancePlatformClient}. */
export interface BalancePlatformClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Access token source; concurrent callers share a single refresh. */
  accessToken?: () => Promise<string>;
  /** Lifetime of a cached access token in milliseconds. */
  tokenTtlMs?: number;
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
export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/bcl/v2";

/** Status codes retried with backoff before failing. */
export const RETRYABLE_STATUS_CODES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Upper bound for a single retry delay, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2_000;

const RETRYABLE_STATUS = RETRYABLE_STATUS_CODES;

const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;

function normalizeBaseUrl(input: string): string {
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("baseUrl must use the http or https protocol");
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("baseUrl must not embed credentials");
  }
  if (CONTROL_CHARACTER_PATTERN.test(input)) {
    throw new Error("baseUrl must not contain control characters");
  }
  return input.replace(/\/+$/, "");
}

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

function parseRetryAfter(header: string | null, now = Date.now()): number {
  if (header === null || header.trim().length === 0) {
    return 0;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(date - now, 0);
}

/**
 * Delay before retry number `attempt` (zero-based).
 *
 * A positive `Retry-After` header wins and is clamped to
 * {@link MAX_RETRY_DELAY_MS}; otherwise the delay grows linearly with attempts.
 */
export function retryDelayMs(
  attempt: number,
  baseDelayMs = 50,
  retryAfter: string | null = null,
  now = Date.now()
): number {
  const hinted = parseRetryAfter(retryAfter, now);
  if (hinted > 0) {
    return Math.min(hinted, MAX_RETRY_DELAY_MS);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Replaces `{param}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    assertSafePathParam(name, value);
    return encodeURIComponent(value);
  });
}

/** Serializes query parameters, skipping `undefined`/`null` values. */
export function buildQuery(query?: Record<string, unknown>): string {
  if (query === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_JSON_KEYS.has(key)) {
      continue;
    }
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

export interface Amount extends JsonObject {
  currency: string;
  value: number;
}

export interface Balance extends JsonObject {
  currency: string;
  balance: number;
  reserved: number;
  available: number;
  pending?: number;
}

export interface AccountHolder extends JsonObject {
  id: string;
  legalEntityId: string;
  balancePlatform?: string;
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  timeZone?: string;
  metadata?: Record<string, string>;
  primaryBalanceAccount?: string;
  capabilities?: Record<string, JsonObject>;
}

export interface AccountHolderInfo extends JsonObject {
  legalEntityId: string;
  balancePlatform?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  metadata?: Record<string, string>;
  capabilities?: Record<string, JsonObject>;
}

export interface AccountHolderUpdateRequest extends JsonObject {
  balancePlatform?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  metadata?: Record<string, string>;
  primaryBalanceAccount?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  capabilities?: Record<string, JsonObject>;
}

export interface BalanceAccount extends JsonObject {
  id: string;
  accountHolderId: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  timeZone?: string;
  balances?: Balance[];
  metadata?: Record<string, string>;
}

export interface BalanceAccountInfo extends JsonObject {
  accountHolderId: string;
  defaultCurrencyCode?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  metadata?: Record<string, string>;
}

export interface BalanceAccountUpdateRequest extends JsonObject {
  accountHolderId?: string;
  description?: string;
  reference?: string;
  timeZone?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  metadata?: Record<string, string>;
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
  balanceAccounts: JsonObject[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedPaymentInstrumentsResponse extends JsonObject {
  paymentInstruments: JsonObject[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface PaginatedGetCardOrderResponse extends JsonObject {
  hasPrevious: boolean;
  hasNext: boolean;
  cardOrders?: JsonObject[];
}

export interface PaginatedGetCardOrderItemResponse extends JsonObject {
  data: JsonObject[];
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface GetTaxFormResponse extends JsonObject {
  content: string;
  contentType?: "application/pdf";
}

export interface SweepSchedule extends JsonObject {
  type: "daily" | "weekly" | "monthly" | "balance" | "cron";
  cronExpression?: string;
}

export interface SweepCounterparty extends JsonObject {
  balanceAccountId?: string;
  transferInstrumentId?: string;
  merchantAccount?: string;
}

export interface SweepConfigurationV2 extends JsonObject {
  id: string;
  schedule: SweepSchedule;
  currency: string;
  counterparty: SweepCounterparty;
  category?: "bank" | "internal" | "platformPayment";
  description?: string;
  priorities?: Array<"crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire">;
  status?: "active" | "inactive";
  sweepAmount?: Amount;
  targetAmount?: Amount;
  triggerAmount?: Amount;
  type?: "pull" | "push";
}

export interface CreateSweepConfigurationV2 extends JsonObject {
  schedule: SweepSchedule;
  currency: string;
  counterparty: SweepCounterparty;
  category?: "bank" | "internal" | "platformPayment";
  description?: string;
  priorities?: Array<"crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire">;
  status?: "active" | "inactive";
  sweepAmount?: Amount;
  targetAmount?: Amount;
  triggerAmount?: Amount;
  type?: "pull" | "push";
}

export interface UpdateSweepConfigurationV2 extends JsonObject {
  schedule?: SweepSchedule;
  currency?: string;
  counterparty?: SweepCounterparty;
  description?: string;
  priorities?: Array<"crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire">;
  status?: "active" | "inactive";
  sweepAmount?: Amount;
  targetAmount?: Amount;
  triggerAmount?: Amount;
  type?: "pull" | "push";
}

export interface BalanceSweepConfigurationsResponse extends JsonObject {
  sweeps: SweepConfigurationV2[];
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
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  statusReason?: string;
  paymentInstrumentGroupId?: string;
  card?: JsonObject;
  bankAccount?: JsonObject;
}

export interface PaymentInstrumentInfo extends JsonObject {
  balanceAccountId: string;
  issuingCountryCode: string;
  type: "bankAccount" | "card";
  description?: string;
  reference?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  statusReason?: string;
  paymentInstrumentGroupId?: string;
  card?: JsonObject;
  bankAccount?: JsonObject;
}

export interface PaymentInstrumentUpdateRequest extends JsonObject {
  balanceAccountId?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
  statusComment?: string;
  statusReason?: string;
  card?: JsonObject;
}

export interface UpdatePaymentInstrument extends JsonObject {
  id?: string;
  balanceAccountId?: string;
  status?: "active" | "closed" | "inactive" | "suspended";
}

export interface PaymentInstrumentRevealRequest extends JsonObject {
  paymentInstrumentId: string;
  encryptedKey: string;
}

export interface PaymentInstrumentRevealResponse extends JsonObject {
  encryptedData: string;
}

export interface PaymentInstrumentRevealInfo extends JsonObject {
  pan: string;
  expiration: JsonObject;
  cvc: string;
}

export interface NetworkToken extends JsonObject {
  id?: string;
  paymentInstrumentId?: string;
  status?: "active" | "inactive" | "suspended" | "closed";
  brandVariant?: string;
  creationDate?: string;
  device?: JsonObject;
  tokenLastFour?: string;
  type?: string;
}

export interface ListNetworkTokensResponse extends JsonObject {
  networkTokens?: NetworkToken[];
}

export interface GetNetworkTokenResponse extends JsonObject {
  token: NetworkToken;
}

export interface UpdateNetworkTokenRequest extends JsonObject {
  status?: "active" | "inactive" | "suspended" | "closed";
}

export interface TransactionRulesResponse extends JsonObject {
  transactionRules?: JsonObject[];
}

export interface TransactionRuleResponse extends JsonObject {
  transactionRule?: JsonObject;
}

export interface TransactionRule extends JsonObject {
  id?: string;
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  status?: "active" | "inactive";
  outcomeType?: "enforceSCA" | "hardBlock" | "scoreBased";
  aggregationLevel?: string;
  score?: number;
  startDate?: string;
  endDate?: string;
  interval?: JsonObject;
  entityKey?: JsonObject;
  ruleRestrictions?: JsonObject;
  requestType?: "authentication" | "authorization" | "bankTransfer" | "tokenization";
}

export interface TransactionRuleInfo extends JsonObject {
  type: "allowList" | "blockList" | "maxUsage" | "velocity";
  description: string;
  reference: string;
  status?: "active" | "inactive";
  outcomeType?: "enforceSCA" | "hardBlock" | "scoreBased";
  aggregationLevel?: string;
  score?: number;
  startDate?: string;
  endDate?: string;
  interval?: JsonObject;
  entityKey?: JsonObject;
  ruleRestrictions?: JsonObject;
  requestType?: "authentication" | "authorization" | "bankTransfer" | "tokenization";
}

export interface PinChangeRequest extends JsonObject {
  paymentInstrumentId: string;
  encryptedKey: string;
  token: string;
  encryptedPinBlock: string;
}

export interface PinChangeResponse extends JsonObject {
  status: "completed" | "pending" | "unavailable";
}

export interface RevealPinRequest extends JsonObject {
  paymentInstrumentId: string;
  encryptedKey: string;
}

export interface RevealPinResponse extends JsonObject {
  encryptedPinBlock: string;
  token: string;
}

export interface PublicKeyResponse extends JsonObject {
  publicKey: string;
  publicKeyExpiryDate: string;
}

export interface TransferRouteRequest extends JsonObject {
  balancePlatform?: string;
  category?: string;
  country?: string;
  currency: string;
  counterparty?: JsonObject;
  priorities?: string[];
}

export interface TransferRouteResponse extends JsonObject {
  transferRoutes?: JsonObject[];
}

export interface BankAccountIdentificationValidationRequest extends JsonObject {
  accountIdentification: JsonObject;
}

export interface CapitalBalance extends JsonObject {
  currency: string;
  principal: number;
  fee: number;
  total: number;
}

export interface GrantLimit extends JsonObject {
  amount?: Amount;
}

export interface CapitalGrantAccount extends JsonObject {
  balances?: CapitalBalance[];
  fundingBalanceAccountId?: string;
  id?: string;
  limits?: GrantLimit[];
}

export interface GrantOffer extends JsonObject {
  accountHolderId: string;
  amount?: Amount;
  contractType?: "cashAdvance" | "loan";
  expiresAt?: string;
  fee?: JsonObject;
  id?: string;
  repayment?: JsonObject;
  startsAt?: string;
}

export interface GrantOffers extends JsonObject {
  grantOffers: GrantOffer[];
}

export interface RestServiceError extends JsonObject {
  type: string;
  errorCode: string;
  title: string;
  detail: string;
  status: number;
  instance?: string;
  requestId?: string;
  invalidFields?: Array<JsonObject>;
}

// ---------------------------------------------------------------------------
// Endpoint manifest
// ---------------------------------------------------------------------------

function operation(
  method: HttpMethod,
  path: string,
  operationId: string,
  sdkMethod: string,
  summary: string,
  tag: string
): OperationDescriptor {
  return { method, path, operationId, sdkMethod, summary, tag };
}

/** Every (method, path) pair exposed by this SDK, in OpenAPI declaration order. */
export const SDK_OPERATIONS: readonly OperationDescriptor[] = [
  operation("POST", "/accountHolders", "post-accountHolders", "createAccountHolder", "Create an account holder", "Account holders"),
  operation("GET", "/accountHolders/{id}", "get-accountHolders-id", "getAccountHolder", "Get an account holder", "Account holders"),
  operation("PATCH", "/accountHolders/{id}", "patch-accountHolders-id", "updateAccountHolder", "Update an account holder", "Account holders"),
  operation("GET", "/accountHolders/{id}/balanceAccounts", "get-accountHolders-id-balanceAccounts", "getAllBalanceAccountsOfAccountHolder", "Get all balance accounts of an account holder", "Account holders"),
  operation("GET", "/accountHolders/{id}/taxForms", "get-accountHolders-id-taxForms", "getTaxForm", "Get a tax form", "Account holders"),
  operation("POST", "/balanceAccounts", "post-balanceAccounts", "createBalanceAccount", "Create a balance account", "Balance accounts"),
  operation("GET", "/balanceAccounts/{balanceAccountId}/sweeps", "get-balanceAccounts-balanceAccountId-sweeps", "getAllSweepsForBalanceAccount", "Get all sweeps for a balance account", "Balance accounts"),
  operation("POST", "/balanceAccounts/{balanceAccountId}/sweeps", "post-balanceAccounts-balanceAccountId-sweeps", "createSweep", "Create a sweep", "Balance accounts"),
  operation("DELETE", "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", "delete-balanceAccounts-balanceAccountId-sweeps-sweepId", "deleteSweep", "Delete a sweep", "Balance accounts"),
  operation("GET", "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", "get-balanceAccounts-balanceAccountId-sweeps-sweepId", "getSweep", "Get a sweep", "Balance accounts"),
  operation("PATCH", "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", "patch-balanceAccounts-balanceAccountId-sweeps-sweepId", "updateSweep", "Update a sweep", "Balance accounts"),
  operation("GET", "/balanceAccounts/{id}", "get-balanceAccounts-id", "getBalanceAccount", "Get a balance account", "Balance accounts"),
  operation("PATCH", "/balanceAccounts/{id}", "patch-balanceAccounts-id", "updateBalanceAccount", "Update a balance account", "Balance accounts"),
  operation("GET", "/balanceAccounts/{id}/paymentInstruments", "get-balanceAccounts-id-paymentInstruments", "getPaymentInstrumentsLinkedToBalanceAccount", "Get payment instruments linked to a balance account", "Balance accounts"),
  operation("GET", "/balancePlatforms/{id}", "get-balancePlatforms-id", "getBalancePlatform", "Get a balance platform", "Platform"),
  operation("GET", "/balancePlatforms/{id}/accountHolders", "get-balancePlatforms-id-accountHolders", "getAllAccountHoldersUnderBalancePlatform", "Get all account holders under a balance platform", "Platform"),
  operation("GET", "/cardorders", "get-cardorders", "listCardOrders", "Get a list of card orders", "Card orders"),
  operation("GET", "/cardorders/{id}/items", "get-cardorders-id-items", "getCardOrderItems", "Get card order items", "Card orders"),
  operation("GET", "/grantAccounts/{id}", "get-grantAccounts-id", "getGrantAccount", "Get a grant account", "Grant accounts"),
  operation("GET", "/grantOffers", "get-grantOffers", "getAllAvailableGrantOffers", "Get all available grant offers", "Grant offers"),
  operation("GET", "/grantOffers/{grantOfferId}", "get-grantOffers-grantOfferId", "getGrantOffer", "Get a grant offer", "Grant offers"),
  operation("GET", "/networkTokens/{networkTokenId}", "get-networkTokens-networkTokenId", "getNetworkToken", "Get a network token", "Network tokens"),
  operation("PATCH", "/networkTokens/{networkTokenId}", "patch-networkTokens-networkTokenId", "updateNetworkToken", "Update a network token", "Network tokens"),
  operation("POST", "/paymentInstrumentGroups", "post-paymentInstrumentGroups", "createPaymentInstrumentGroup", "Create a payment instrument group", "Payment instrument groups"),
  operation("GET", "/paymentInstrumentGroups/{id}", "get-paymentInstrumentGroups-id", "getPaymentInstrumentGroup", "Get a payment instrument group", "Payment instrument groups"),
  operation("GET", "/paymentInstrumentGroups/{id}/transactionRules", "get-paymentInstrumentGroups-id-transactionRules", "getAllTransactionRulesForPaymentInstrumentGroup", "Get all transaction rules for a payment instrument group", "Payment instrument groups"),
  operation("POST", "/paymentInstruments", "post-paymentInstruments", "createPaymentInstrument", "Create a payment instrument", "Payment instruments"),
  operation("POST", "/paymentInstruments/reveal", "post-paymentInstruments-reveal", "revealDataOfPaymentInstrument", "Reveal the data of a payment instrument", "Payment instruments"),
  operation("GET", "/paymentInstruments/{id}", "get-paymentInstruments-id", "getPaymentInstrument", "Get a payment instrument", "Payment instruments"),
  operation("PATCH", "/paymentInstruments/{id}", "patch-paymentInstruments-id", "updatePaymentInstrument", "Update a payment instrument", "Payment instruments"),
  operation("GET", "/paymentInstruments/{id}/networkTokens", "get-paymentInstruments-id-networkTokens", "listNetworkTokens", "List network tokens", "Payment instruments"),
  operation("GET", "/paymentInstruments/{id}/reveal", "get-paymentInstruments-id-reveal", "getPanOfPaymentInstrument", "Get the PAN of a payment instrument", "Payment instruments"),
  operation("GET", "/paymentInstruments/{id}/transactionRules", "get-paymentInstruments-id-transactionRules", "getAllTransactionRulesForPaymentInstrument", "Get all transaction rules for a payment instrument", "Payment instruments"),
  operation("POST", "/pins/change", "post-pins-change", "changeCardPin", "Change a card PIN", "Manage card PIN"),
  operation("POST", "/pins/reveal", "post-pins-reveal", "revealCardPin", "Reveal a card PIN", "Manage card PIN"),
  operation("GET", "/publicKey", "get-publicKey", "getPublicKey", "Get an RSA public key", "Manage card PIN"),
  operation("POST", "/transactionRules", "post-transactionRules", "createTransactionRule", "Create a transaction rule", "Transaction rules"),
  operation("DELETE", "/transactionRules/{transactionRuleId}", "delete-transactionRules-transactionRuleId", "deleteTransactionRule", "Delete a transaction rule", "Transaction rules"),
  operation("GET", "/transactionRules/{transactionRuleId}", "get-transactionRules-transactionRuleId", "getTransactionRule", "Get a transaction rule", "Transaction rules"),
  operation("PATCH", "/transactionRules/{transactionRuleId}", "patch-transactionRules-transactionRuleId", "updateTransactionRule", "Update a transaction rule", "Transaction rules"),
  operation("POST", "/transferRoutes/calculate", "post-transferRoutes-calculate", "calculateTransferRoutes", "Calculate transfer routes", "Transfer routes"),
  operation("POST", "/validateBankAccountIdentification", "post-validateBankAccountIdentification", "validateBankAccountIdentification", "Validate a bank account", "Bank account validation"),
];

/** Minimal `{ method, path, operationId }` manifest required by every Orchid SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = SDK_OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

// ---------------------------------------------------------------------------
// Request helpers
// ---------------------------------------------------------------------------

interface CallOptions {
  body?: JsonObject;
  query?: Record<string, unknown>;
  pathParams?: Record<string, string>;
  request?: RequestOptions;
}

/**
 * Client for the Adyen Configuration API v2.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a thin wrapper.
 */
export class BalancePlatformClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokens: TokenRefresher | null;

  constructor(config: BalancePlatformClientConfig = {}) {
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
      this.defaultHeaders[name] = value;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokens =
      config.accessToken === undefined
        ? null
        : new TokenRefresher(config.accessToken, config.tokenTtlMs);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, unknown>): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const expectedPath = `${base.pathname.replace(/\/+$/, "")}${relative}`;
    const url = new URL(`${base.origin}${expectedPath}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (url.pathname !== expectedPath) {
      throw new Error("Refusing to send a request outside of the configured base path");
    }
    url.search = buildQuery(query).replace(/^\?/, "");
    return url.toString();
  }

  private async request<T>(method: HttpMethod, path: string, options: CallOptions = {}): Promise<T> {
    const target = fillPath(path, options.pathParams ?? {});
    const url = this.buildUrl(target, options.query);
    const payload =
      options.body === undefined
        ? undefined
        : JSON.stringify(sanitizeJsonValue(options.body) as JsonObject);
    const external = options.request?.signal ?? this.signal;
    const extraHeaders = options.request?.headers ?? {};
    for (const [name, value] of Object.entries(extraHeaders)) {
      assertSafeHeader(name, value);
    }
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        } else {
          external.addEventListener("abort", onAbort);
        }
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        if (this.tokens !== null) {
          headers.set("Authorization", `Bearer ${await this.tokens.getToken()}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        if (controller.signal.aborted) {
          throw new Error("Request aborted before it was sent");
        }
        const response = await Promise.race([
          this.fetchImpl(url, init),
          abortReason(controller.signal),
        ]);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokens !== null) {
          this.tokens.invalidate();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BalancePlatformApiError(
          `HTTP ${response.status} for ${method} ${target}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BalancePlatformApiError) {
          throw error;
        }
        if (external?.aborted === true) {
          throw new Error(`Request to ${redactUrl(url)} aborted by the caller`);
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, null));
          continue;
        }
        throw new Error(`Request to ${redactUrl(url)} failed after ${attempt + 1} attempts`);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  // -- Account holders ------------------------------------------------------

  createAccountHolder(body: AccountHolderInfo, request?: RequestOptions): Promise<AccountHolder> {
    return this.request<AccountHolder>("POST", "/accountHolders", { body, request });
  }

  getAccountHolder(id: string, request?: RequestOptions): Promise<AccountHolder> {
    return this.request<AccountHolder>("GET", "/accountHolders/{id}", { pathParams: { id }, request });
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
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedBalanceAccountsResponse> {
    return this.request<PaginatedBalanceAccountsResponse>(
      "GET",
      "/accountHolders/{id}/balanceAccounts",
      { pathParams: { id }, query: query as Record<string, unknown> | undefined, request }
    );
  }

  getTaxForm(
    id: string,
    query: { formType: "US1099k" | "US1099nec"; year: number },
    request?: RequestOptions
  ): Promise<GetTaxFormResponse> {
    return this.request<GetTaxFormResponse>("GET", "/accountHolders/{id}/taxForms", {
      pathParams: { id },
      query: query as unknown as Record<string, unknown>,
      request,
    });
  }

  // -- Balance accounts -----------------------------------------------------

  createBalanceAccount(body: BalanceAccountInfo, request?: RequestOptions): Promise<BalanceAccount> {
    return this.request<BalanceAccount>("POST", "/balanceAccounts", { body, request });
  }

  getAllSweepsForBalanceAccount(
    balanceAccountId: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<BalanceSweepConfigurationsResponse> {
    return this.request<BalanceSweepConfigurationsResponse>(
      "GET",
      "/balanceAccounts/{balanceAccountId}/sweeps",
      { pathParams: { balanceAccountId }, query: query as Record<string, unknown> | undefined, request }
    );
  }

  createSweep(
    balanceAccountId: string,
    body: CreateSweepConfigurationV2,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2> {
    return this.request<SweepConfigurationV2>(
      "POST",
      "/balanceAccounts/{balanceAccountId}/sweeps",
      { pathParams: { balanceAccountId }, body, request }
    );
  }

  deleteSweep(
    balanceAccountId: string,
    sweepId: string,
    request?: RequestOptions
  ): Promise<void> {
    return this.request<void>("DELETE", "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", {
      pathParams: { balanceAccountId, sweepId },
      request,
    });
  }

  getSweep(
    balanceAccountId: string,
    sweepId: string,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2> {
    return this.request<SweepConfigurationV2>(
      "GET",
      "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}",
      { pathParams: { balanceAccountId, sweepId }, request }
    );
  }

  updateSweep(
    balanceAccountId: string,
    sweepId: string,
    body: UpdateSweepConfigurationV2,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2> {
    return this.request<SweepConfigurationV2>(
      "PATCH",
      "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}",
      { pathParams: { balanceAccountId, sweepId }, body, request }
    );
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

  getPaymentInstrumentsLinkedToBalanceAccount(
    id: string,
    query?: { offset?: number; limit?: number; status?: string },
    request?: RequestOptions
  ): Promise<PaginatedPaymentInstrumentsResponse> {
    return this.request<PaginatedPaymentInstrumentsResponse>(
      "GET",
      "/balanceAccounts/{id}/paymentInstruments",
      { pathParams: { id }, query: query as Record<string, unknown> | undefined, request }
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
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedAccountHoldersResponse> {
    return this.request<PaginatedAccountHoldersResponse>(
      "GET",
      "/balancePlatforms/{id}/accountHolders",
      { pathParams: { id }, query: query as Record<string, unknown> | undefined, request }
    );
  }

  // -- Card orders ----------------------------------------------------------

  listCardOrders(
    query?: {
      id?: string;
      cardManufacturingProfileId?: string;
      status?: string;
      txVariantCode?: string;
      createdSince?: string;
      createdUntil?: string;
      lockedSince?: string;
      lockedUntil?: string;
      serviceCenter?: string;
      offset?: number;
      limit?: number;
    },
    request?: RequestOptions
  ): Promise<PaginatedGetCardOrderResponse> {
    return this.request<PaginatedGetCardOrderResponse>("GET", "/cardorders", {
      query: query as Record<string, unknown> | undefined,
      request,
    });
  }

  getCardOrderItems(
    id: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedGetCardOrderItemResponse> {
    return this.request<PaginatedGetCardOrderItemResponse>("GET", "/cardorders/{id}/items", {
      pathParams: { id },
      query: query as Record<string, unknown> | undefined,
      request,
    });
  }

  // -- Grant accounts and offers -------------------------------------------

  getGrantAccount(id: string, request?: RequestOptions): Promise<CapitalGrantAccount> {
    return this.request<CapitalGrantAccount>("GET", "/grantAccounts/{id}", {
      pathParams: { id },
      request,
    });
  }

  getAllAvailableGrantOffers(
    query: { accountHolderId: string },
    request?: RequestOptions
  ): Promise<GrantOffers> {
    return this.request<GrantOffers>("GET", "/grantOffers", {
      query: query as unknown as Record<string, unknown>,
      request,
    });
  }

  getGrantOffer(grantOfferId: string, request?: RequestOptions): Promise<GrantOffer> {
    return this.request<GrantOffer>("GET", "/grantOffers/{grantOfferId}", {
      pathParams: { grantOfferId },
      request,
    });
  }

  // -- Network tokens -------------------------------------------------------

  getNetworkToken(networkTokenId: string, request?: RequestOptions): Promise<GetNetworkTokenResponse> {
    return this.request<GetNetworkTokenResponse>("GET", "/networkTokens/{networkTokenId}", {
      pathParams: { networkTokenId },
      request,
    });
  }

  updateNetworkToken(
    networkTokenId: string,
    body: UpdateNetworkTokenRequest,
    request?: RequestOptions
  ): Promise<void> {
    return this.request<void>("PATCH", "/networkTokens/{networkTokenId}", {
      pathParams: { networkTokenId },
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

  revealDataOfPaymentInstrument(
    body: PaymentInstrumentRevealRequest,
    request?: RequestOptions
  ): Promise<PaymentInstrumentRevealResponse> {
    return this.request<PaymentInstrumentRevealResponse>("POST", "/paymentInstruments/reveal", {
      body,
      request,
    });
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

  listNetworkTokens(id: string, request?: RequestOptions): Promise<ListNetworkTokensResponse> {
    return this.request<ListNetworkTokensResponse>(
      "GET",
      "/paymentInstruments/{id}/networkTokens",
      { pathParams: { id }, request }
    );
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

  // -- Card PIN -------------------------------------------------------------

  changeCardPin(body: PinChangeRequest, request?: RequestOptions): Promise<PinChangeResponse> {
    return this.request<PinChangeResponse>("POST", "/pins/change", { body, request });
  }

  revealCardPin(body: RevealPinRequest, request?: RequestOptions): Promise<RevealPinResponse> {
    return this.request<RevealPinResponse>("POST", "/pins/reveal", { body, request });
  }

  getPublicKey(
    query?: { purpose?: string; format?: string },
    request?: RequestOptions
  ): Promise<PublicKeyResponse> {
    return this.request<PublicKeyResponse>("GET", "/publicKey", {
      query: query as Record<string, unknown> | undefined,
      request,
    });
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

  // -- Transfer routes and bank account validation -------------------------

  calculateTransferRoutes(
    body: TransferRouteRequest,
    request?: RequestOptions
  ): Promise<TransferRouteResponse> {
    return this.request<TransferRouteResponse>("POST", "/transferRoutes/calculate", {
      body,
      request,
    });
  }

  validateBankAccountIdentification(
    body: BankAccountIdentificationValidationRequest,
    request?: RequestOptions
  ): Promise<void> {
    return this.request<void>("POST", "/validateBankAccountIdentification", { body, request });
  }
}

function abortReason(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const fail = (): void => reject(new Error("Request aborted"));
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: BalancePlatformClientConfig = {}): BalancePlatformClient {
  return new BalancePlatformClient(config);
}
