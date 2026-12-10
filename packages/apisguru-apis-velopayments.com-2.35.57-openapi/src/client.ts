/**
 * Zero-dependency TypeScript SDK for the Velo Payments APIs
 * (`apisguru-apis-velopayments.com-2.35.57-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type EndpointTuple = readonly [method: string, path: string, operationId: string];

const ENDPOINT_TABLE: readonly EndpointTuple[] = [
  ["POST", "/v1/authenticate", "veloAuth"],
  ["GET", "/v1/deltas/fundings", "listFundingAuditDeltas"],
  ["GET", "/v1/deltas/payments", "listPaymentChanges"],
  ["GET", "/v1/fundings/{fundingId}", "getFundingByIdV1"],
  ["POST", "/v1/logout", "logout"],
  ["POST", "/v1/password/reset", "resetPassword"],
  ["GET", "/v1/paymentChannelRules", "listPaymentChannelRulesV1"],
  ["GET", "/v1/paymentaudit/fundings", "getFundingsV1"],
  ["GET", "/v1/paymentaudit/payoutStatistics", "getPayoutStatsV1"],
  ["POST", "/v1/payments/{paymentId}/withdraw", "withdrawPayment"],
  ["GET", "/v1/payorLinks", "payorLinksV1"],
  ["POST", "/v1/payorLinks", "createPayorLinks"],
  ["GET", "/v1/payors/{payorId}", "getPayorByIdV1"],
  ["POST", "/v1/payors/{payorId}/applications", "payorCreateApplicationV1"],
  ["POST", "/v1/payors/{payorId}/applications/{applicationId}/keys", "payorCreateApiKeyV1"],
  ["GET", "/v1/payors/{payorId}/branding", "payorGetBranding"],
  ["POST", "/v1/payors/{payorId}/branding/logos", "payorAddPayorLogoV1"],
  ["POST", "/v1/payors/{payorId}/reminderEmailsUpdate", "payorEmailOptOut"],
  ["POST", "/v1/sourceAccounts/{sourceAccountId}/notifications", "setNotificationsRequest"],
  ["GET", "/v1/supportedCountries", "listSupportedCountriesV1"],
  ["POST", "/v1/validate", "validateAccessToken"],
  ["GET", "/v1/webhooks", "listWebhooksV1"],
  ["POST", "/v1/webhooks", "createWebhookV1"],
  ["GET", "/v1/webhooks/{webhookId}", "getWebhookV1"],
  ["POST", "/v1/webhooks/{webhookId}", "updateWebhookV1"],
  ["POST", "/v1/webhooks/{webhookId}/ping", "pingWebhookV1"],
  ["GET", "/v2/currencies", "listSupportedCurrenciesV2"],
  ["GET", "/v2/fundingAccounts", "getFundingAccountsV2"],
  ["POST", "/v2/fundingAccounts", "createFundingAccountV2"],
  ["GET", "/v2/fundingAccounts/{fundingAccountId}", "getFundingAccountV2"],
  ["GET", "/v2/payors/{payorId}", "getPayorByIdV2"],
  ["GET", "/v2/sourceAccounts", "getSourceAccountsV2"],
  ["GET", "/v2/sourceAccounts/{sourceAccountId}", "getSourceAccountV2"],
  ["POST", "/v2/sourceAccounts/{sourceAccountId}/fundingRequest", "createFundingRequestV2"],
  ["POST", "/v2/sourceAccounts/{sourceAccountId}/transfers", "transferFundsV2"],
  ["GET", "/v2/supportedCountries", "listSupportedCountriesV2"],
  ["GET", "/v2/users", "listUsers"],
  ["POST", "/v2/users/invite", "inviteUser"],
  ["POST", "/v2/users/registration/sms", "registerSms"],
  ["GET", "/v2/users/self", "getSelf"],
  ["POST", "/v2/users/self/mfa/unregister", "unregisterMFAForSelf"],
  ["POST", "/v2/users/self/password", "updatePasswordSelf"],
  ["POST", "/v2/users/self/password/validate", "validatePasswordSelf"],
  ["POST", "/v2/users/self/userDetailsUpdate", "userDetailsUpdateForSelf"],
  ["DELETE", "/v2/users/{userId}", "deleteUserByIdV2"],
  ["GET", "/v2/users/{userId}", "getUserByIdV2"],
  ["POST", "/v2/users/{userId}/disable", "disableUserV2"],
  ["POST", "/v2/users/{userId}/enable", "enableUserV2"],
  ["POST", "/v2/users/{userId}/mfa/unregister", "unregisterMFA"],
  ["POST", "/v2/users/{userId}/roleUpdate", "roleUpdate"],
  ["POST", "/v2/users/{userId}/tokens", "resendToken"],
  ["POST", "/v2/users/{userId}/unlock", "unlockUserV2"],
  ["POST", "/v2/users/{userId}/userDetailsUpdate", "userDetailsUpdate"],
  ["GET", "/v3/payees", "listPayeesV3"],
  ["POST", "/v3/payees", "createPayeeV3"],
  ["GET", "/v3/payees/batch/{batchId}", "queryBatchStatusV3"],
  ["GET", "/v3/payees/deltas", "listPayeeChangesV3"],
  ["GET", "/v3/payees/payors/{payorId}/invitationStatus", "getPayeesInvitationStatusV3"],
  ["DELETE", "/v3/payees/{payeeId}", "deletePayeeByIdV3"],
  ["GET", "/v3/payees/{payeeId}", "getPayeeByIdV3"],
  ["POST", "/v3/payees/{payeeId}/invite", "resendPayeeInviteV3"],
  ["POST", "/v3/payees/{payeeId}/payeeDetailsUpdate", "payeeDetailsUpdateV3"],
  ["POST", "/v3/payees/{payeeId}/remoteIdUpdate", "payeeRemoteIdUpdateV3"],
  ["GET", "/v3/paymentaudit/payments", "listPaymentsAuditV3"],
  ["GET", "/v3/paymentaudit/payments/{paymentId}", "getPaymentDetailsV3"],
  ["GET", "/v3/paymentaudit/payouts", "getPayoutsForPayorV3"],
  ["GET", "/v3/paymentaudit/payouts/{payoutId}", "getPaymentsForPayout_PA_V3"],
  ["GET", "/v3/paymentaudit/transactions", "exportTransactionsCSVV3"],
  ["POST", "/v3/payouts", "submitPayoutV3"],
  ["DELETE", "/v3/payouts/{payoutId}", "withdrawPayoutV3"],
  ["GET", "/v3/payouts/{payoutId}", "getPayoutSummaryV3"],
  ["POST", "/v3/payouts/{payoutId}", "instructPayoutV3"],
  ["GET", "/v3/payouts/{payoutId}/payments", "getPaymentsForPayoutV3"],
  ["POST", "/v3/payouts/{payoutId}/quote", "createQuoteForPayoutV3"],
  ["DELETE", "/v3/payouts/{payoutId}/schedule", "deschedulePayout"],
  ["POST", "/v3/payouts/{payoutId}/schedule", "scheduleForPayout"],
  ["GET", "/v3/sourceAccounts", "getSourceAccountsV3"],
  ["DELETE", "/v3/sourceAccounts/{sourceAccountId}", "deleteSourceAccountV3"],
  ["GET", "/v3/sourceAccounts/{sourceAccountId}", "getSourceAccountV3"],
  ["POST", "/v3/sourceAccounts/{sourceAccountId}/fundingRequest", "createFundingRequestV3"],
  ["POST", "/v3/sourceAccounts/{sourceAccountId}/notifications", "setNotificationsRequestV3"],
  ["POST", "/v3/sourceAccounts/{sourceAccountId}/transfers", "transferFundsV3"],
  ["GET", "/v4/payees", "listPayeesV4"],
  ["POST", "/v4/payees", "v4CreatePayee"],
  ["GET", "/v4/payees/batch/{batchId}", "queryBatchStatusV4"],
  ["GET", "/v4/payees/deltas", "listPayeeChangesV4"],
  ["GET", "/v4/payees/payors/{payorId}/invitationStatus", "getPayeesInvitationStatusV4"],
  ["DELETE", "/v4/payees/{payeeId}", "deletePayeeByIdV4"],
  ["GET", "/v4/payees/{payeeId}", "getPayeeByIdV4"],
  ["POST", "/v4/payees/{payeeId}/invite", "resendPayeeInviteV4"],
  ["POST", "/v4/payees/{payeeId}/payeeDetailsUpdate", "payeeDetailsUpdateV4"],
  ["POST", "/v4/payees/{payeeId}/remoteIdUpdate", "payeeRemoteIdUpdateV4"],
  ["GET", "/v4/paymentaudit/fundings", "getFundingsV4"],
  ["GET", "/v4/paymentaudit/payments", "listPaymentsAuditV4"],
  ["GET", "/v4/paymentaudit/payments/{paymentId}", "getPaymentDetailsV4"],
  ["GET", "/v4/paymentaudit/payoutStatistics", "getPayoutStatsV4"],
  ["GET", "/v4/paymentaudit/payouts", "getPayoutsForPayorV4"],
  ["GET", "/v4/paymentaudit/payouts/{payoutId}", "getPaymentsForPayoutV4"],
  ["GET", "/v4/paymentaudit/transactions", "exportTransactionsCSVV4"],
  ["GET", "/v4/payments/deltas", "listPaymentChangesV4"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Scalar accepted as a path parameter. */
export type PathValue = string | number;

/** Per-call parameters. */
export interface CallParams {
  /** Values substituted into the `{name}` placeholders of the path. */
  path?: Record<string, PathValue>;
  /** Query-string parameters (undefined, null and "" are dropped). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Multipart form body, used instead of `body` when provided. */
  form?: FormData;
  /** Extra per-call headers. */
  headers?: Record<string, string>;
  /** Cancellation signal for the whole call. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Basic credentials (API key and secret) sent as `Authorization: Basic ...`. */
  basicAuth?: { username: string; password: string };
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

const DEFAULT_BASE_URL = "https://api.sandbox.velopayments.com";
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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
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
 * Typed client for the Velo Payments APIs.
 *
 * Every operation of the OpenAPI document is reachable either through
 * {@link OrchidClient.call} (by `operationId`) or {@link OrchidClient.request}
 * (by method and path template).
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.VELO_TOKEN });
 * const payees = await client.call("listPayeesV4", { query: { payorId } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly basicAuth: { username: string; password: string } | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams?: Record<string, PathValue>, query?: Record<string, QueryValue>): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (match, name: string) => {
      const value = pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name} (${match})`);
      }
      return encodeURIComponent(String(value));
    });
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Unresolved path parameter in ${resolved}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** Invoke an operation by its `operationId`. */
  async call<T = unknown>(operationId: string, params: CallParams = {}): Promise<T> {
    const endpoint = ENDPOINT_INDEX.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Invoke an operation by HTTP method and path template. */
  async request<T = unknown>(method: string, pathTemplate: string, params: CallParams = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, params.path, params.query);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        } else if (this.basicAuth !== undefined && !headers.has("Authorization")) {
          const raw = `${this.basicAuth.username}:${this.basicAuth.password}`;
          headers.set("Authorization", `Basic ${btoa(sanitizeHeaderValue(raw))}`);
        }
        headers.set("Accept", "application/json");

        let payload: BodyInit | undefined;
        if (params.form !== undefined) {
          payload = params.form;
        } else if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(params.body);
        }

        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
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
