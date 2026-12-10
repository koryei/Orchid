/**
 * Zero-dependency TypeScript SDK for the NBG UK Open Banking Account and
 * Transaction API v3.1.5 (`apisguru-apis-nbg.gr-v3.1.5-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/account-access-consents", operationId: "createAccountAccessConsent" },
  {
    method: "DELETE",
    path: "/account-access-consents/{consentId}",
    operationId: "deleteAccountAccessConsent",
  },
  {
    method: "GET",
    path: "/account-access-consents/{consentId}",
    operationId: "getAccountAccessConsent",
  },
  { method: "GET", path: "/accounts", operationId: "getAccounts" },
  { method: "GET", path: "/accounts/{accountId}", operationId: "getAccount" },
  { method: "GET", path: "/accounts/{accountId}/balances", operationId: "getBalances" },
  { method: "GET", path: "/accounts/{accountId}/beneficiaries", operationId: "getBeneficiaries" },
  { method: "GET", path: "/accounts/{accountId}/parties", operationId: "getAccountParties" },
  { method: "GET", path: "/accounts/{accountId}/party", operationId: "getAccountParty" },
  {
    method: "GET",
    path: "/accounts/{accountId}/scheduled-payments",
    operationId: "getScheduledPayments",
  },
  { method: "GET", path: "/accounts/{accountId}/standing-orders", operationId: "getStandingOrders" },
  { method: "GET", path: "/accounts/{accountId}/statements", operationId: "getStatements" },
  {
    method: "GET",
    path: "/accounts/{accountId}/statements/{statementId}",
    operationId: "getStatement",
  },
  {
    method: "GET",
    path: "/accounts/{accountId}/statements/{statementId}/file",
    operationId: "getStatementFile",
  },
  {
    method: "GET",
    path: "/accounts/{accountId}/statements/{statementId}/transactions",
    operationId: "getStatementTransactions",
  },
  { method: "GET", path: "/accounts/{accountId}/transactions", operationId: "getTransactions" },
  { method: "GET", path: "/party", operationId: "getParty" },
  { method: "POST", path: "/sandbox", operationId: "createSandbox" },
  { method: "PUT", path: "/sandbox", operationId: "importSandbox" },
  { method: "DELETE", path: "/sandbox/{sandboxId}", operationId: "deleteSandbox" },
  { method: "GET", path: "/sandbox/{sandboxId}", operationId: "exportSandbox" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Monetary amount with its ISO 4217 currency. */
export interface OBActiveOrHistoricCurrencyAndAmount {
  readonly Amount: string;
  readonly Currency: string;
}

/** Pagination links of a UK Open Banking payload. */
export interface Links {
  readonly Self: string;
  readonly First?: string | null;
  readonly Prev?: string | null;
  readonly Next?: string | null;
  readonly Last?: string | null;
}

/** Meta data of a UK Open Banking payload. */
export interface Meta {
  readonly TotalPages?: number | null;
  readonly FirstAvailableDateTime?: string | null;
  readonly LastAvailableDateTime?: string | null;
}

/** Envelope carrying a single data object plus links and meta. */
export interface OBEnvelope<T> {
  readonly Data: T;
  readonly Links?: Links;
  readonly Meta?: Meta;
  readonly Risk?: Record<string, unknown>;
}

/** Permissions requested when creating an account access consent. */
export type OBExternalPermissions1Code =
  | "ReadAccountsBasic"
  | "ReadAccountsDetail"
  | "ReadBalances"
  | "ReadBeneficiariesBasic"
  | "ReadBeneficiariesDetail"
  | "ReadDirectDebits"
  | "ReadOffers"
  | "ReadPAN"
  | "ReadParty"
  | "ReadPartyPSU"
  | "ReadProducts"
  | "ReadScheduledPaymentsBasic"
  | "ReadScheduledPaymentsDetail"
  | "ReadStandingOrdersBasic"
  | "ReadStandingOrdersDetail"
  | "ReadStatementsBasic"
  | "ReadStatementsDetail"
  | "ReadTransactionsBasic"
  | "ReadTransactionsCredits"
  | "ReadTransactionsDebits"
  | "ReadTransactionsDetail";

/** Status of a consent resource. */
export type OBExternalRequestStatus1Code =
  | "Authorised"
  | "AwaitingAuthorisation"
  | "Rejected"
  | "Revoked";

/** Consent creation payload (`OBReadConsent1`). */
export interface OBReadConsent1 {
  readonly Data: {
    readonly Permissions: readonly OBExternalPermissions1Code[];
    readonly ExpirationDateTime?: string | null;
    readonly TransactionFromDateTime?: string | null;
    readonly TransactionToDateTime?: string | null;
  };
  readonly Risk: Record<string, unknown>;
}

/** Consent response payload (`OBReadConsentResponse1`). */
export interface OBReadConsentResponse1 {
  readonly Data: {
    readonly ConsentId: string;
    readonly CreationDateTime: string;
    readonly Status: OBExternalRequestStatus1Code;
    readonly StatusUpdateDateTime: string;
    readonly Permissions: readonly OBExternalPermissions1Code[];
    readonly ExpirationDateTime?: string | null;
    readonly TransactionFromDateTime?: string | null;
    readonly TransactionToDateTime?: string | null;
  };
  readonly Risk?: Record<string, unknown>;
  readonly Links?: Links;
  readonly Meta?: Meta;
}

/** Cash account identification (`OBCashAccount5`). */
export interface OBCashAccount5 {
  readonly SchemeName: string;
  readonly Identification: string;
  readonly Name?: string | null;
  readonly SecondaryIdentification?: string | null;
}

/** Account resource (`OBAccount6`). */
export interface OBAccount6 {
  readonly AccountId: string;
  readonly Currency: string;
  readonly AccountType: "Business" | "Personal";
  readonly AccountSubType:
    | "ChargeCard"
    | "CreditCard"
    | "CurrentAccount"
    | "EMoney"
    | "Loan"
    | "Mortgage"
    | "PrePaidCard"
    | "Savings";
  readonly Description?: string | null;
  readonly Nickname?: string | null;
  readonly OpeningDate?: string | null;
  readonly Account?: readonly OBCashAccount5[] | null;
  readonly Servicer?: Record<string, unknown>;
}

/** `OBReadAccount5` response. */
export type OBReadAccount5 = OBEnvelope<{ readonly Account?: readonly OBAccount6[] | null }>;

/** `OBReadBalance1` response. */
export type OBReadBalance1 = OBEnvelope<{ readonly Balance: readonly Record<string, unknown>[] }>;

/** `OBReadBeneficiary5` response. */
export type OBReadBeneficiary5 = OBEnvelope<{
  readonly Beneficiary?: readonly Record<string, unknown>[] | null;
}>;

/** `OBReadParty2` response. */
export type OBReadParty2 = OBEnvelope<{ readonly Party?: Record<string, unknown> }>;

/** `OBReadParty3` response. */
export type OBReadParty3 = OBEnvelope<{ readonly Party?: readonly Record<string, unknown>[] | null }>;

/** `OBReadScheduledPayment3` response. */
export type OBReadScheduledPayment3 = OBEnvelope<{
  readonly ScheduledPayment?: readonly Record<string, unknown>[] | null;
}>;

/** `OBReadStandingOrder6` response. */
export type OBReadStandingOrder6 = OBEnvelope<{
  readonly StandingOrder?: readonly Record<string, unknown>[] | null;
}>;

/** `OBReadStatement2` response. */
export type OBReadStatement2 = OBEnvelope<{
  readonly Statement?: readonly Record<string, unknown>[] | null;
}>;

/** `OBReadTransaction6` response. */
export type OBReadTransaction6 = OBEnvelope<{
  readonly Transaction?: readonly Record<string, unknown>[] | null;
}>;

/** Sandbox creation payload (`SandboxRequest`). */
export interface SandboxRequest {
  readonly sandboxId: string;
}

/** Sandbox model (`Sandbox`). */
export interface Sandbox {
  readonly sandboxId: string;
  readonly users?: readonly Record<string, unknown>[] | null;
}

/** Error payload (`ErrorResponse`). */
export interface ErrorResponse {
  readonly errorMessage?: string | null;
}

/** Constructor options for {@link NbgAccountInfoClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Default `sandbox-id` header applied to every request. */
  sandboxId?: string;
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
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
}

/** Query filters accepted by the statement listing. */
export interface StatementQuery {
  readonly fromStatementDateTime?: string;
  readonly toStatementDateTime?: string;
}

/** Query filters accepted by the transaction listing. */
export interface TransactionQuery {
  readonly fromBookingDateTime?: string;
  readonly toBookingDateTime?: string;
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

const DEFAULT_BASE_URL = "https://apis.nbg.gr/sandbox/uk.openbanking.accountinfo/oauth2/v3.1.5";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

interface SendOptions {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the NBG UK Open Banking Account and Transaction API.
 *
 * @example
 * const client = new NbgAccountInfoClient({ accessToken, sandboxId });
 * const accounts = await client.getAccounts();
 */
export class NbgAccountInfoClient {
  readonly baseUrl: string;
  readonly sandboxId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.sandboxId = options.sandboxId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /account-access-consents` — create an account access consent. */
  async createAccountAccessConsent(
    body: OBReadConsent1,
    options: RequestOptions = {}
  ): Promise<OBReadConsentResponse1> {
    return this.requestJson<OBReadConsentResponse1>("POST", "/account-access-consents", {
      body,
      ...options,
    });
  }

  /** `DELETE /account-access-consents/{consentId}` — revoke a consent. */
  async deleteAccountAccessConsent(
    consentId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/account-access-consents/{consentId}", {
      pathParams: { consentId },
      ...options,
    });
  }

  /** `GET /account-access-consents/{consentId}` — read a consent. */
  async getAccountAccessConsent(
    consentId: string,
    options: RequestOptions = {}
  ): Promise<OBReadConsentResponse1> {
    return this.requestJson<OBReadConsentResponse1>(
      "GET",
      "/account-access-consents/{consentId}",
      { pathParams: { consentId }, ...options }
    );
  }

  /** `GET /accounts` — list accounts. */
  async getAccounts(options: RequestOptions = {}): Promise<OBReadAccount5> {
    return this.requestJson<OBReadAccount5>("GET", "/accounts", options);
  }

  /** `GET /accounts/{accountId}` — read one account. */
  async getAccount(accountId: string, options: RequestOptions = {}): Promise<OBReadAccount5> {
    return this.requestJson<OBReadAccount5>("GET", "/accounts/{accountId}", {
      pathParams: { accountId },
      ...options,
    });
  }

  /** `GET /accounts/{accountId}/balances` — balances of one account. */
  async getBalances(accountId: string, options: RequestOptions = {}): Promise<OBReadBalance1> {
    return this.requestJson<OBReadBalance1>("GET", "/accounts/{accountId}/balances", {
      pathParams: { accountId },
      ...options,
    });
  }

  /** `GET /accounts/{accountId}/beneficiaries` — beneficiaries of one account. */
  async getBeneficiaries(
    accountId: string,
    options: RequestOptions = {}
  ): Promise<OBReadBeneficiary5> {
    return this.requestJson<OBReadBeneficiary5>("GET", "/accounts/{accountId}/beneficiaries", {
      pathParams: { accountId },
      ...options,
    });
  }

  /** `GET /accounts/{accountId}/parties` — parties of one account. */
  async getAccountParties(accountId: string, options: RequestOptions = {}): Promise<OBReadParty3> {
    return this.requestJson<OBReadParty3>("GET", "/accounts/{accountId}/parties", {
      pathParams: { accountId },
      ...options,
    });
  }

  /** `GET /accounts/{accountId}/party` — party of one account. */
  async getAccountParty(accountId: string, options: RequestOptions = {}): Promise<OBReadParty2> {
    return this.requestJson<OBReadParty2>("GET", "/accounts/{accountId}/party", {
      pathParams: { accountId },
      ...options,
    });
  }

  /** `GET /accounts/{accountId}/scheduled-payments` — scheduled payments. */
  async getScheduledPayments(
    accountId: string,
    options: RequestOptions = {}
  ): Promise<OBReadScheduledPayment3> {
    return this.requestJson<OBReadScheduledPayment3>(
      "GET",
      "/accounts/{accountId}/scheduled-payments",
      { pathParams: { accountId }, ...options }
    );
  }

  /** `GET /accounts/{accountId}/standing-orders` — standing orders. */
  async getStandingOrders(
    accountId: string,
    options: RequestOptions = {}
  ): Promise<OBReadStandingOrder6> {
    return this.requestJson<OBReadStandingOrder6>(
      "GET",
      "/accounts/{accountId}/standing-orders",
      { pathParams: { accountId }, ...options }
    );
  }

  /** `GET /accounts/{accountId}/statements` — statements of one account. */
  async getStatements(
    accountId: string,
    query: StatementQuery = {},
    options: RequestOptions = {}
  ): Promise<OBReadStatement2> {
    return this.requestJson<OBReadStatement2>("GET", "/accounts/{accountId}/statements", {
      pathParams: { accountId },
      query: {
        fromStatementDateTime: query.fromStatementDateTime,
        toStatementDateTime: query.toStatementDateTime,
      },
      ...options,
    });
  }

  /** `GET /accounts/{accountId}/statements/{statementId}` — one statement. */
  async getStatement(
    accountId: string,
    statementId: string,
    options: RequestOptions = {}
  ): Promise<OBReadStatement2> {
    return this.requestJson<OBReadStatement2>(
      "GET",
      "/accounts/{accountId}/statements/{statementId}",
      { pathParams: { accountId, statementId }, ...options }
    );
  }

  /** `GET /accounts/{accountId}/statements/{statementId}/file` — statement PDF. */
  async getStatementFile(
    accountId: string,
    statementId: string,
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    const response = await this.send(
      "GET",
      "/accounts/{accountId}/statements/{statementId}/file",
      {
        pathParams: { accountId, statementId },
        headers: { Accept: "application/pdf", ...(options.headers ?? {}) },
        signal: options.signal,
      }
    );
    return new Uint8Array(await response.arrayBuffer());
  }

  /** `GET /accounts/{accountId}/statements/{statementId}/transactions` — statement transactions. */
  async getStatementTransactions(
    accountId: string,
    statementId: string,
    options: RequestOptions = {}
  ): Promise<OBReadTransaction6> {
    return this.requestJson<OBReadTransaction6>(
      "GET",
      "/accounts/{accountId}/statements/{statementId}/transactions",
      { pathParams: { accountId, statementId }, ...options }
    );
  }

  /** `GET /accounts/{accountId}/transactions` — transactions of one account. */
  async getTransactions(
    accountId: string,
    query: TransactionQuery = {},
    options: RequestOptions = {}
  ): Promise<OBReadTransaction6> {
    return this.requestJson<OBReadTransaction6>("GET", "/accounts/{accountId}/transactions", {
      pathParams: { accountId },
      query: {
        fromBookingDateTime: query.fromBookingDateTime,
        toBookingDateTime: query.toBookingDateTime,
      },
      ...options,
    });
  }

  /** `GET /party` — party of the consent. */
  async getParty(options: RequestOptions = {}): Promise<OBReadParty2> {
    return this.requestJson<OBReadParty2>("GET", "/party", options);
  }

  /** `POST /sandbox` — create a sandbox. */
  async createSandbox(body: SandboxRequest, options: RequestOptions = {}): Promise<Sandbox> {
    return this.requestJson<Sandbox>("POST", "/sandbox", { body, ...options });
  }

  /** `PUT /sandbox` — import a sandbox definition. */
  async importSandbox(body: Sandbox, options: RequestOptions = {}): Promise<void> {
    await this.send("PUT", "/sandbox", { body, ...options });
  }

  /** `DELETE /sandbox/{sandboxId}` — delete a sandbox. */
  async deleteSandbox(sandboxId: string, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", "/sandbox/{sandboxId}", { pathParams: { sandboxId }, ...options });
  }

  /** `GET /sandbox/{sandboxId}` — export a sandbox definition. */
  async exportSandbox(sandboxId: string, options: RequestOptions = {}): Promise<Sandbox> {
    return this.requestJson<Sandbox>("GET", "/sandbox/{sandboxId}", {
      pathParams: { sandboxId },
      ...options,
    });
  }

  private async requestJson<T>(
    method: string,
    path: string,
    options: SendOptions
  ): Promise<T> {
    const response = await this.send(method, path, options);
    const text = await response.text();
    return parseJson(text) as T;
  }

  private buildHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.accessToken) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (this.sandboxId) {
      headers.set("sandbox-id", sanitizeHeaderValue(this.sandboxId));
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    return headers;
  }

  private async send(method: string, path: string, options: SendOptions): Promise<Response> {
    const url = this.buildUrl(path, options.pathParams ?? {}, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(options.headers);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        let parsed: unknown = text;
        try {
          parsed = text.length > 0 ? JSON.parse(text) : undefined;
        } catch {
          parsed = text;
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

/** Convenience factory mirroring `new NbgAccountInfoClient(options)`. */
export function createClient(options: ClientOptions = {}): NbgAccountInfoClient {
  return new NbgAccountInfoClient(options);
}
