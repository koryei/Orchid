/**
 * Zero-dependency TypeScript SDK for The Plaid API
 * (`apisguru-apis-plaid.com-2020-09-14_1.345.1-openapi`).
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
  { method: "POST", path: "/accounts/balance/get", operationId: "accountsBalanceGet" },
  { method: "POST", path: "/accounts/get", operationId: "accountsGet" },
  { method: "POST", path: "/application/get", operationId: "applicationGet" },
  { method: "POST", path: "/asset_report/audit_copy/create", operationId: "assetReportAuditCopyCreate" },
  { method: "POST", path: "/asset_report/audit_copy/get", operationId: "assetReportAuditCopyGet" },
  { method: "POST", path: "/asset_report/audit_copy/remove", operationId: "assetReportAuditCopyRemove" },
  { method: "POST", path: "/asset_report/create", operationId: "assetReportCreate" },
  { method: "POST", path: "/asset_report/filter", operationId: "assetReportFilter" },
  { method: "POST", path: "/asset_report/get", operationId: "assetReportGet" },
  { method: "POST", path: "/asset_report/pdf/get", operationId: "assetReportPdfGet" },
  { method: "POST", path: "/asset_report/refresh", operationId: "assetReportRefresh" },
  { method: "POST", path: "/asset_report/remove", operationId: "assetReportRemove" },
  { method: "POST", path: "/auth/get", operationId: "authGet" },
  { method: "POST", path: "/bank_transfer/balance/get", operationId: "bankTransferBalanceGet" },
  { method: "POST", path: "/bank_transfer/cancel", operationId: "bankTransferCancel" },
  { method: "POST", path: "/bank_transfer/create", operationId: "bankTransferCreate" },
  { method: "POST", path: "/bank_transfer/event/list", operationId: "bankTransferEventList" },
  { method: "POST", path: "/bank_transfer/event/sync", operationId: "bankTransferEventSync" },
  { method: "POST", path: "/bank_transfer/get", operationId: "bankTransferGet" },
  { method: "POST", path: "/bank_transfer/list", operationId: "bankTransferList" },
  { method: "POST", path: "/bank_transfer/migrate_account", operationId: "bankTransferMigrateAccount" },
  { method: "POST", path: "/bank_transfer/sweep/get", operationId: "bankTransferSweepGet" },
  { method: "POST", path: "/bank_transfer/sweep/list", operationId: "bankTransferSweepList" },
  { method: "POST", path: "/beta/credit/v1/bank_employment/get", operationId: "creditBankEmploymentGet" },
  { method: "POST", path: "/beta/transactions/rules/v1/create", operationId: "transactionsRulesCreate" },
  { method: "POST", path: "/beta/transactions/rules/v1/list", operationId: "transactionsRulesList" },
  { method: "POST", path: "/beta/transactions/rules/v1/remove", operationId: "transactionsRulesRemove" },
  { method: "POST", path: "/beta/transactions/v1/enhance", operationId: "transactionsEnhance" },
  { method: "POST", path: "/categories/get", operationId: "categoriesGet" },
  { method: "POST", path: "/credit/asset_report/freddie_mac/get", operationId: "creditAssetReportFreddieMacGet" },
  { method: "POST", path: "/credit/audit_copy_token/create", operationId: "creditAuditCopyTokenCreate" },
  { method: "POST", path: "/credit/audit_copy_token/remove", operationId: "creditReportAuditCopyRemove" },
  { method: "POST", path: "/credit/audit_copy_token/update", operationId: "creditAuditCopyTokenUpdate" },
  { method: "POST", path: "/credit/bank_income/get", operationId: "creditBankIncomeGet" },
  { method: "POST", path: "/credit/bank_income/pdf/get", operationId: "creditBankIncomePdfGet" },
  { method: "POST", path: "/credit/bank_income/refresh", operationId: "creditBankIncomeRefresh" },
  { method: "POST", path: "/credit/employment/get", operationId: "creditEmploymentGet" },
  { method: "POST", path: "/credit/freddie_mac/reports/get", operationId: "creditFreddieMacReportsGet" },
  { method: "POST", path: "/credit/payroll_income/get", operationId: "creditPayrollIncomeGet" },
  { method: "POST", path: "/credit/payroll_income/precheck", operationId: "creditPayrollIncomePrecheck" },
  { method: "POST", path: "/credit/payroll_income/refresh", operationId: "creditPayrollIncomeRefresh" },
  { method: "POST", path: "/credit/relay/create", operationId: "creditRelayCreate" },
  { method: "POST", path: "/credit/relay/get", operationId: "creditRelayGet" },
  { method: "POST", path: "/credit/relay/refresh", operationId: "creditRelayRefresh" },
  { method: "POST", path: "/credit/relay/remove", operationId: "creditRelayRemove" },
  { method: "POST", path: "/credit/sessions/get", operationId: "creditSessionsGet" },
  { method: "POST", path: "/dashboard_user/get", operationId: "dashboardUserGet" },
  { method: "POST", path: "/dashboard_user/list", operationId: "dashboardUserList" },
  { method: "POST", path: "/deposit_switch/alt/create", operationId: "depositSwitchAltCreate" },
  { method: "POST", path: "/deposit_switch/create", operationId: "depositSwitchCreate" },
  { method: "POST", path: "/deposit_switch/get", operationId: "depositSwitchGet" },
  { method: "POST", path: "/deposit_switch/token/create", operationId: "depositSwitchTokenCreate" },
  { method: "POST", path: "/employers/search", operationId: "employersSearch" },
  { method: "POST", path: "/employment/verification/get", operationId: "employmentVerificationGet" },
  { method: "POST", path: "/fdx/notifications", operationId: "fdxNotifications" },
  { method: "POST", path: "/identity/get", operationId: "identityGet" },
  { method: "POST", path: "/identity/match", operationId: "identityMatch" },
  { method: "POST", path: "/identity_verification/create", operationId: "identityVerificationCreate" },
  { method: "POST", path: "/identity_verification/get", operationId: "identityVerificationGet" },
  { method: "POST", path: "/identity_verification/list", operationId: "identityVerificationList" },
  { method: "POST", path: "/identity_verification/retry", operationId: "identityVerificationRetry" },
  { method: "POST", path: "/income/verification/create", operationId: "incomeVerificationCreate" },
  { method: "POST", path: "/income/verification/documents/download", operationId: "incomeVerificationDocumentsDownload" },
  { method: "POST", path: "/income/verification/paystubs/get", operationId: "incomeVerificationPaystubsGet" },
  { method: "POST", path: "/income/verification/precheck", operationId: "incomeVerificationPrecheck" },
  { method: "POST", path: "/income/verification/taxforms/get", operationId: "incomeVerificationTaxformsGet" },
  { method: "POST", path: "/institutions/get", operationId: "institutionsGet" },
  { method: "POST", path: "/institutions/get_by_id", operationId: "institutionsGetById" },
  { method: "POST", path: "/institutions/search", operationId: "institutionsSearch" },
  { method: "POST", path: "/investments/holdings/get", operationId: "investmentsHoldingsGet" },
  { method: "POST", path: "/investments/transactions/get", operationId: "investmentsTransactionsGet" },
  { method: "POST", path: "/item/access_token/invalidate", operationId: "itemAccessTokenInvalidate" },
  { method: "POST", path: "/item/activity/list", operationId: "itemActivityList" },
  { method: "POST", path: "/item/application/list", operationId: "itemApplicationList" },
  { method: "POST", path: "/item/application/scopes/update", operationId: "itemApplicationScopesUpdate" },
  { method: "POST", path: "/item/get", operationId: "itemGet" },
  { method: "POST", path: "/item/import", operationId: "itemImport" },
  { method: "POST", path: "/item/public_token/create", operationId: "itemCreatePublicToken" },
  { method: "POST", path: "/item/public_token/exchange", operationId: "itemPublicTokenExchange" },
  { method: "POST", path: "/item/remove", operationId: "itemRemove" },
  { method: "POST", path: "/item/webhook/update", operationId: "itemWebhookUpdate" },
  { method: "POST", path: "/liabilities/get", operationId: "liabilitiesGet" },
  { method: "POST", path: "/link/oauth/correlation_id/exchange", operationId: "linkOauthCorrelationIdExchange" },
  { method: "POST", path: "/link/token/create", operationId: "linkTokenCreate" },
  { method: "POST", path: "/link/token/get", operationId: "linkTokenGet" },
  { method: "POST", path: "/link_delivery/create", operationId: "linkDeliveryCreate" },
  { method: "POST", path: "/link_delivery/get", operationId: "linkDeliveryGet" },
  { method: "POST", path: "/partner/customer/create", operationId: "partnerCustomerCreate" },
  { method: "POST", path: "/partner/customer/enable", operationId: "partnerCustomerEnable" },
  { method: "POST", path: "/partner/customer/get", operationId: "partnerCustomerGet" },
  { method: "POST", path: "/partner/customer/oauth_institutions/get", operationId: "partnerCustomerOauthInstitutionsGet" },
  { method: "POST", path: "/partner/customer/remove", operationId: "partnerCustomerRemove" },
  { method: "POST", path: "/payment_initiation/consent/create", operationId: "paymentInitiationConsentCreate" },
  { method: "POST", path: "/payment_initiation/consent/get", operationId: "paymentInitiationConsentGet" },
  { method: "POST", path: "/payment_initiation/consent/payment/execute", operationId: "paymentInitiationConsentPaymentExecute" },
  { method: "POST", path: "/payment_initiation/consent/revoke", operationId: "paymentInitiationConsentRevoke" },
  { method: "POST", path: "/payment_initiation/payment/create", operationId: "paymentInitiationPaymentCreate" },
  { method: "POST", path: "/payment_initiation/payment/get", operationId: "paymentInitiationPaymentGet" },
  { method: "POST", path: "/payment_initiation/payment/list", operationId: "paymentInitiationPaymentList" },
  { method: "POST", path: "/payment_initiation/payment/reverse", operationId: "paymentInitiationPaymentReverse" },
  { method: "POST", path: "/payment_initiation/payment/token/create", operationId: "createPaymentToken" },
  { method: "POST", path: "/payment_initiation/recipient/create", operationId: "paymentInitiationRecipientCreate" },
  { method: "POST", path: "/payment_initiation/recipient/get", operationId: "paymentInitiationRecipientGet" },
  { method: "POST", path: "/payment_initiation/recipient/list", operationId: "paymentInitiationRecipientList" },
  { method: "POST", path: "/payment_profile/create", operationId: "paymentProfileCreate" },
  { method: "POST", path: "/payment_profile/get", operationId: "paymentProfileGet" },
  { method: "POST", path: "/payment_profile/remove", operationId: "paymentProfileRemove" },
  { method: "POST", path: "/processor/apex/processor_token/create", operationId: "processorApexProcessorTokenCreate" },
  { method: "POST", path: "/processor/auth/get", operationId: "processorAuthGet" },
  { method: "POST", path: "/processor/balance/get", operationId: "processorBalanceGet" },
  { method: "POST", path: "/processor/bank_transfer/create", operationId: "processorBankTransferCreate" },
  { method: "POST", path: "/processor/identity/get", operationId: "processorIdentityGet" },
  { method: "POST", path: "/processor/signal/decision/report", operationId: "processorSignalDecisionReport" },
  { method: "POST", path: "/processor/signal/evaluate", operationId: "processorSignalEvaluate" },
  { method: "POST", path: "/processor/signal/return/report", operationId: "processorSignalReturnReport" },
  { method: "POST", path: "/processor/stripe/bank_account_token/create", operationId: "processorStripeBankAccountTokenCreate" },
  { method: "POST", path: "/processor/token/create", operationId: "processorTokenCreate" },
  { method: "POST", path: "/sandbox/bank_transfer/fire_webhook", operationId: "sandboxBankTransferFireWebhook" },
  { method: "POST", path: "/sandbox/bank_transfer/simulate", operationId: "sandboxBankTransferSimulate" },
  { method: "POST", path: "/sandbox/income/fire_webhook", operationId: "sandboxIncomeFireWebhook" },
  { method: "POST", path: "/sandbox/item/fire_webhook", operationId: "sandboxItemFireWebhook" },
  { method: "POST", path: "/sandbox/item/reset_login", operationId: "sandboxItemResetLogin" },
  { method: "POST", path: "/sandbox/item/set_verification_status", operationId: "sandboxItemSetVerificationStatus" },
  { method: "POST", path: "/sandbox/oauth/select_accounts", operationId: "sandboxOauthSelectAccounts" },
  { method: "POST", path: "/sandbox/payment_profile/reset_login", operationId: "sandboxPaymentProfileResetLogin" },
  { method: "POST", path: "/sandbox/processor_token/create", operationId: "sandboxProcessorTokenCreate" },
  { method: "POST", path: "/sandbox/public_token/create", operationId: "sandboxPublicTokenCreate" },
  { method: "POST", path: "/sandbox/transfer/fire_webhook", operationId: "sandboxTransferFireWebhook" },
  { method: "POST", path: "/sandbox/transfer/repayment/simulate", operationId: "sandboxTransferRepaymentSimulate" },
  { method: "POST", path: "/sandbox/transfer/simulate", operationId: "sandboxTransferSimulate" },
  { method: "POST", path: "/sandbox/transfer/sweep/simulate", operationId: "sandboxTransferSweepSimulate" },
  { method: "POST", path: "/sandbox/transfer/test_clock/advance", operationId: "sandboxTransferTestClockAdvance" },
  { method: "POST", path: "/sandbox/transfer/test_clock/create", operationId: "sandboxTransferTestClockCreate" },
  { method: "POST", path: "/sandbox/transfer/test_clock/get", operationId: "sandboxTransferTestClockGet" },
  { method: "POST", path: "/sandbox/transfer/test_clock/list", operationId: "sandboxTransferTestClockList" },
  { method: "POST", path: "/signal/decision/report", operationId: "signalDecisionReport" },
  { method: "POST", path: "/signal/evaluate", operationId: "signalEvaluate" },
  { method: "POST", path: "/signal/prepare", operationId: "signalPrepare" },
  { method: "POST", path: "/signal/return/report", operationId: "signalReturnReport" },
  { method: "POST", path: "/transactions/enrich", operationId: "transactionsEnrich" },
  { method: "POST", path: "/transactions/get", operationId: "transactionsGet" },
  { method: "POST", path: "/transactions/recurring/get", operationId: "transactionsRecurringGet" },
  { method: "POST", path: "/transactions/refresh", operationId: "transactionsRefresh" },
  { method: "POST", path: "/transactions/sync", operationId: "transactionsSync" },
  { method: "POST", path: "/transfer/authorization/create", operationId: "transferAuthorizationCreate" },
  { method: "POST", path: "/transfer/cancel", operationId: "transferCancel" },
  { method: "POST", path: "/transfer/capabilities/get", operationId: "transferCapabilitiesGet" },
  { method: "POST", path: "/transfer/configuration/get", operationId: "transferConfigurationGet" },
  { method: "POST", path: "/transfer/create", operationId: "transferCreate" },
  { method: "POST", path: "/transfer/event/list", operationId: "transferEventList" },
  { method: "POST", path: "/transfer/event/sync", operationId: "transferEventSync" },
  { method: "POST", path: "/transfer/get", operationId: "transferGet" },
  { method: "POST", path: "/transfer/intent/create", operationId: "transferIntentCreate" },
  { method: "POST", path: "/transfer/intent/get", operationId: "transferIntentGet" },
  { method: "POST", path: "/transfer/list", operationId: "transferList" },
  { method: "POST", path: "/transfer/metrics/get", operationId: "transferMetricsGet" },
  { method: "POST", path: "/transfer/migrate_account", operationId: "transferMigrateAccount" },
  { method: "POST", path: "/transfer/originator/create", operationId: "transferOriginatorCreate" },
  { method: "POST", path: "/transfer/originator/get", operationId: "transferOriginatorGet" },
  { method: "POST", path: "/transfer/originator/list", operationId: "transferOriginatorList" },
  { method: "POST", path: "/transfer/questionnaire/create", operationId: "transferQuestionnaireCreate" },
  { method: "POST", path: "/transfer/recurring/cancel", operationId: "transferRecurringCancel" },
  { method: "POST", path: "/transfer/recurring/create", operationId: "transferRecurringCreate" },
  { method: "POST", path: "/transfer/recurring/get", operationId: "transferRecurringGet" },
  { method: "POST", path: "/transfer/recurring/list", operationId: "transferRecurringList" },
  { method: "POST", path: "/transfer/refund/cancel", operationId: "transferRefundCancel" },
  { method: "POST", path: "/transfer/refund/create", operationId: "transferRefundCreate" },
  { method: "POST", path: "/transfer/refund/get", operationId: "transferRefundGet" },
  { method: "POST", path: "/transfer/repayment/list", operationId: "transferRepaymentList" },
  { method: "POST", path: "/transfer/repayment/return/list", operationId: "transferRepaymentReturnList" },
  { method: "POST", path: "/transfer/sweep/get", operationId: "transferSweepGet" },
  { method: "POST", path: "/transfer/sweep/list", operationId: "transferSweepList" },
  { method: "POST", path: "/user/create", operationId: "userCreate" },
  { method: "POST", path: "/wallet/create", operationId: "walletCreate" },
  { method: "POST", path: "/wallet/get", operationId: "walletGet" },
  { method: "POST", path: "/wallet/list", operationId: "walletList" },
  { method: "POST", path: "/wallet/transaction/execute", operationId: "walletTransactionExecute" },
  { method: "POST", path: "/wallet/transaction/get", operationId: "walletTransactionGet" },
  { method: "POST", path: "/wallet/transaction/list", operationId: "walletTransactionList" },
  { method: "POST", path: "/watchlist_screening/entity/create", operationId: "watchlistScreeningEntityCreate" },
  { method: "POST", path: "/watchlist_screening/entity/get", operationId: "watchlistScreeningEntityGet" },
  { method: "POST", path: "/watchlist_screening/entity/history/list", operationId: "watchlistScreeningEntityHistoryList" },
  { method: "POST", path: "/watchlist_screening/entity/hit/list", operationId: "watchlistScreeningEntityHitList" },
  { method: "POST", path: "/watchlist_screening/entity/list", operationId: "watchlistScreeningEntityList" },
  { method: "POST", path: "/watchlist_screening/entity/program/get", operationId: "watchlistScreeningEntityProgramGet" },
  { method: "POST", path: "/watchlist_screening/entity/program/list", operationId: "watchlistScreeningEntityProgramList" },
  { method: "POST", path: "/watchlist_screening/entity/review/create", operationId: "watchlistScreeningEntityReviewCreate" },
  { method: "POST", path: "/watchlist_screening/entity/review/list", operationId: "watchlistScreeningEntityReviewList" },
  { method: "POST", path: "/watchlist_screening/entity/update", operationId: "watchlistScreeningEntityUpdate" },
  { method: "POST", path: "/watchlist_screening/individual/create", operationId: "watchlistScreeningIndividualCreate" },
  { method: "POST", path: "/watchlist_screening/individual/get", operationId: "watchlistScreeningIndividualGet" },
  { method: "POST", path: "/watchlist_screening/individual/history/list", operationId: "watchlistScreeningIndividualHistoryList" },
  { method: "POST", path: "/watchlist_screening/individual/hit/list", operationId: "watchlistScreeningIndividualHitList" },
  { method: "POST", path: "/watchlist_screening/individual/list", operationId: "watchlistScreeningIndividualList" },
  { method: "POST", path: "/watchlist_screening/individual/program/get", operationId: "watchlistScreeningIndividualProgramGet" },
  { method: "POST", path: "/watchlist_screening/individual/program/list", operationId: "watchlistScreeningIndividualProgramList" },
  { method: "POST", path: "/watchlist_screening/individual/review/create", operationId: "watchlistScreeningIndividualReviewCreate" },
  { method: "POST", path: "/watchlist_screening/individual/review/list", operationId: "watchlistScreeningIndividualReviewList" },
  { method: "POST", path: "/watchlist_screening/individual/update", operationId: "watchlistScreeningIndividualUpdate" },
  { method: "POST", path: "/webhook_verification_key/get", operationId: "webhookVerificationKeyGet" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON value returned by most Plaid endpoints. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object payload accepted as a request body. */
export type JsonObject = { [key: string]: JsonValue };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Plaid `client_id`, sent as the `PLAID-CLIENT-ID` header when set. */
  clientId?: string;
  /** Plaid `secret`, sent as the `PLAID-SECRET` header when set. */
  secret?: string;
  /** Plaid API version, sent as the `Plaid-Version` header when set. */
  plaidVersion?: string;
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

const DEFAULT_BASE_URL = "https://production.plaid.com";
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
 * Typed client for The Plaid API.
 *
 * @example
 * const client = new OrchidClient({ clientId, secret });
 * const accounts = await client.call("accountsGet", { access_token });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly clientId: string | undefined;
  private readonly secret: string | undefined;
  private readonly plaidVersion: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.clientId = options.clientId;
    this.secret = options.secret;
    this.plaidVersion = options.plaidVersion;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Invoke any operation of {@link SDK_ENDPOINTS} by its operation id.
   *
   * @param operationId OpenAPI `operationId`.
   * @param body JSON request body (default `{}`).
   * @param options Per-call abort signal.
   */
  async call<T = JsonValue>(
    operationId: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, body, options);
  }

  /** Invoke an operation addressed by HTTP method and OpenAPI path template. */
  async callPath<T = JsonValue>(
    method: string,
    path: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const upper = method.toUpperCase();
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.method === upper && entry.path === path);
    if (!endpoint) {
      throw new Error(`Unknown endpoint: ${upper} ${path}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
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
        headers.set("Content-Type", "application/json");
        if (this.clientId !== undefined) {
          headers.set("PLAID-CLIENT-ID", sanitizeHeaderValue(this.clientId));
        }
        if (this.secret !== undefined) {
          headers.set("PLAID-SECRET", sanitizeHeaderValue(this.secret));
        }
        if (this.plaidVersion !== undefined) {
          headers.set("Plaid-Version", sanitizeHeaderValue(this.plaidVersion));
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
