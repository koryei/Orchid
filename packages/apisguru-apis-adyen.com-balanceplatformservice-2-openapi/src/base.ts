/**
 * Shared runtime platform: base URL validation, query serialization, path
 * filling, retry math, and the single generic request function.
 */
import {
  FORBIDDEN_JSON_KEYS,
  TokenRefresher,
  assertSafeHeader,
  assertSafePathParam,
  redactUrl,
  sanitizeJsonValue,
} from "./security";
import type {
  AccountHolder,
  AccountHolderInfo,
  AccountHolderUpdateRequest,
  BalanceAccount,
  BalanceAccountInfo,
  BalanceAccountUpdateRequest,
  BalancePlatform,
  BalancePlatformClientConfig,
  BalanceSweepConfigurationsResponse,
  BankAccountIdentificationValidationRequest,
  CapitalGrantAccount,
  CreateSweepConfigurationV2,
  GetNetworkTokenResponse,
  GetTaxFormResponse,
  GrantOffer,
  GrantOffers,
  HttpMethod,
  JsonObject,
  ListNetworkTokensResponse,
  PaginatedAccountHoldersResponse,
  PaginatedBalanceAccountsResponse,
  PaginatedGetCardOrderItemResponse,
  PaginatedGetCardOrderResponse,
  PaginatedPaymentInstrumentsResponse,
  PaymentInstrument,
  PaymentInstrumentGroup,
  PaymentInstrumentGroupInfo,
  PaymentInstrumentInfo,
  PaymentInstrumentRevealInfo,
  PaymentInstrumentRevealRequest,
  PaymentInstrumentRevealResponse,
  PaymentInstrumentUpdateRequest,
  PinChangeRequest,
  PinChangeResponse,
  PublicKeyResponse,
  RequestOptions,
  RevealPinRequest,
  RevealPinResponse,
  SweepConfigurationV2,
  TransactionRule,
  TransactionRuleInfo,
  TransactionRuleResponse,
  TransactionRulesResponse,
  TransferRouteRequest,
  TransferRouteResponse,
  UpdateNetworkTokenRequest,
  UpdatePaymentInstrument,
  UpdateSweepConfigurationV2,
} from "./models";

/** Base URL of the documented test environment. */
export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/bcl/v2";

/** Status codes retried with backoff before failing. */
export const RETRYABLE_STATUS_CODES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Upper bound for a single retry delay, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2_000;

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

/** Arguments accepted by the generic request function. */
export interface CallOptions {
  body?: JsonObject;
  query?: Record<string, unknown>;
  pathParams?: Record<string, string>;
  request?: RequestOptions;
}

/**
 * Transport core shared by every endpoint: URL building, headers, timeouts,
 * abort signals, token refresh, and retry with backoff.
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

  /** Sends one request and returns the parsed response body. */
  async request<T>(method: HttpMethod, path: string, options: CallOptions = {}): Promise<T> {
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
        if (RETRYABLE_STATUS_CODES.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BalancePlatformApiError(
          `HTTP ${response.status} for ${method} ${target}`,
          response.status,
          parsed
        );
      } catch (error) {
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
    throw new Error(`Request to ${redactUrl(url)} failed`);
  }
}

/**
 * Typed SDK method surface.
 *
 * Merges with {@link BalancePlatformClient}; the methods themselves are
 * installed at runtime from the endpoint table, so the surface always matches
 * the manifest.
 */
export interface BalancePlatformClient {
  createAccountHolder(body: AccountHolderInfo, request?: RequestOptions): Promise<AccountHolder>;
  getAccountHolder(id: string, request?: RequestOptions): Promise<AccountHolder>;
  updateAccountHolder(
    id: string,
    body: AccountHolderUpdateRequest,
    request?: RequestOptions
  ): Promise<AccountHolder>;
  getAllBalanceAccountsOfAccountHolder(
    id: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedBalanceAccountsResponse>;
  getTaxForm(
    id: string,
    query: { formType: "US1099k" | "US1099nec"; year: number },
    request?: RequestOptions
  ): Promise<GetTaxFormResponse>;
  createBalanceAccount(body: BalanceAccountInfo, request?: RequestOptions): Promise<BalanceAccount>;
  getAllSweepsForBalanceAccount(
    balanceAccountId: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<BalanceSweepConfigurationsResponse>;
  createSweep(
    balanceAccountId: string,
    body: CreateSweepConfigurationV2,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2>;
  deleteSweep(balanceAccountId: string, sweepId: string, request?: RequestOptions): Promise<void>;
  getSweep(
    balanceAccountId: string,
    sweepId: string,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2>;
  updateSweep(
    balanceAccountId: string,
    sweepId: string,
    body: UpdateSweepConfigurationV2,
    request?: RequestOptions
  ): Promise<SweepConfigurationV2>;
  getBalanceAccount(id: string, request?: RequestOptions): Promise<BalanceAccount>;
  updateBalanceAccount(
    id: string,
    body: BalanceAccountUpdateRequest,
    request?: RequestOptions
  ): Promise<BalanceAccount>;
  getPaymentInstrumentsLinkedToBalanceAccount(
    id: string,
    query?: { offset?: number; limit?: number; status?: string },
    request?: RequestOptions
  ): Promise<PaginatedPaymentInstrumentsResponse>;
  getBalancePlatform(id: string, request?: RequestOptions): Promise<BalancePlatform>;
  getAllAccountHoldersUnderBalancePlatform(
    id: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedAccountHoldersResponse>;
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
  ): Promise<PaginatedGetCardOrderResponse>;
  getCardOrderItems(
    id: string,
    query?: { offset?: number; limit?: number },
    request?: RequestOptions
  ): Promise<PaginatedGetCardOrderItemResponse>;
  getGrantAccount(id: string, request?: RequestOptions): Promise<CapitalGrantAccount>;
  getAllAvailableGrantOffers(
    query: { accountHolderId: string },
    request?: RequestOptions
  ): Promise<GrantOffers>;
  getGrantOffer(grantOfferId: string, request?: RequestOptions): Promise<GrantOffer>;
  getNetworkToken(
    networkTokenId: string,
    request?: RequestOptions
  ): Promise<GetNetworkTokenResponse>;
  updateNetworkToken(
    networkTokenId: string,
    body: UpdateNetworkTokenRequest,
    request?: RequestOptions
  ): Promise<void>;
  createPaymentInstrumentGroup(
    body: PaymentInstrumentGroupInfo,
    request?: RequestOptions
  ): Promise<PaymentInstrumentGroup>;
  getPaymentInstrumentGroup(
    id: string,
    request?: RequestOptions
  ): Promise<PaymentInstrumentGroup>;
  getAllTransactionRulesForPaymentInstrumentGroup(
    id: string,
    request?: RequestOptions
  ): Promise<TransactionRulesResponse>;
  createPaymentInstrument(
    body: PaymentInstrumentInfo,
    request?: RequestOptions
  ): Promise<PaymentInstrument>;
  revealDataOfPaymentInstrument(
    body: PaymentInstrumentRevealRequest,
    request?: RequestOptions
  ): Promise<PaymentInstrumentRevealResponse>;
  getPaymentInstrument(id: string, request?: RequestOptions): Promise<PaymentInstrument>;
  updatePaymentInstrument(
    id: string,
    body: PaymentInstrumentUpdateRequest,
    request?: RequestOptions
  ): Promise<UpdatePaymentInstrument>;
  listNetworkTokens(id: string, request?: RequestOptions): Promise<ListNetworkTokensResponse>;
  getPanOfPaymentInstrument(
    id: string,
    request?: RequestOptions
  ): Promise<PaymentInstrumentRevealInfo>;
  getAllTransactionRulesForPaymentInstrument(
    id: string,
    request?: RequestOptions
  ): Promise<TransactionRulesResponse>;
  changeCardPin(body: PinChangeRequest, request?: RequestOptions): Promise<PinChangeResponse>;
  revealCardPin(body: RevealPinRequest, request?: RequestOptions): Promise<RevealPinResponse>;
  getPublicKey(
    query?: { purpose?: string; format?: string },
    request?: RequestOptions
  ): Promise<PublicKeyResponse>;
  createTransactionRule(
    body: TransactionRuleInfo,
    request?: RequestOptions
  ): Promise<TransactionRule>;
  deleteTransactionRule(
    transactionRuleId: string,
    request?: RequestOptions
  ): Promise<TransactionRule>;
  getTransactionRule(
    transactionRuleId: string,
    request?: RequestOptions
  ): Promise<TransactionRuleResponse>;
  updateTransactionRule(
    transactionRuleId: string,
    body: TransactionRuleInfo,
    request?: RequestOptions
  ): Promise<TransactionRule>;
  calculateTransferRoutes(
    body: TransferRouteRequest,
    request?: RequestOptions
  ): Promise<TransferRouteResponse>;
  validateBankAccountIdentification(
    body: BankAccountIdentificationValidationRequest,
    request?: RequestOptions
  ): Promise<void>;
}
