/**
 * Zero-dependency TypeScript SDK for the Mastercard MDES Customer Service API
 * (`apisguru-apis-mastercard.com-mdes-2.0.7-swagger`).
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
  { method: "POST", path: "/accountholdermessaging", operationId: "accountHolderMessaging" },
  { method: "POST", path: "/search", operationId: "search" },
  { method: "GET", path: "/systemstatus", operationId: "systemStatus" },
  { method: "POST", path: "/token/activate", operationId: "tokenActivate" },
  { method: "POST", path: "/token/activationmethods", operationId: "tokenActivationMethods" },
  { method: "POST", path: "/token/comments", operationId: "tokenComments" },
  { method: "POST", path: "/token/delete", operationId: "tokenDelete" },
  { method: "POST", path: "/token/resendactivationcode", operationId: "tokenResendActivationCode" },
  { method: "POST", path: "/token/resetmobilepin", operationId: "tokenResetMobilePin" },
  { method: "POST", path: "/token/statushistory", operationId: "tokenStatusHistory" },
  { method: "POST", path: "/token/suspend", operationId: "tokenSuspend" },
  { method: "POST", path: "/token/unsuspend", operationId: "tokenUnsuspend" },
  { method: "POST", path: "/token/update", operationId: "tokenUpdate" },
  { method: "POST", path: "/transactions", operationId: "transactions" },
  { method: "POST", path: "/updatetokenassurance", operationId: "updateTokenAssurance" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON object request payload or response body. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Caller supplied information about the customer-service representative. */
export interface AuditInfo {
  UserId: string;
  UserName: string;
  Organization: string;
  Phone?: string;
}

/** Token reference returned by token lifecycle operations. */
export interface SimpleTokenReference {
  TokenUniqueReference: string;
  CommentId?: string;
}

/** Body of `POST /accountholdermessaging`. */
export interface AccountHolderMessagingRequest {
  TokenUniqueReference: string;
  MessageIdentifier: string;
  IssuerApplicationMessageDisplay: string;
  MessageText: string;
  MessageExpiration: string;
  MessageLanguageCode: string;
  AuditInfo: AuditInfo;
}

/** Body of `POST /search`. */
export interface SearchRequest {
  AccountPan?: string;
  AlternateAccountIdentifier?: string;
  AuditInfo: AuditInfo;
  CommentId?: string;
  ExcludeDeletedIndicator?: "true" | "false";
  PaymentAppInstanceId?: string;
  Token?: string;
  TokenUniqueReference?: string;
}

/** Body of `POST /token/activate`. */
export interface TokenActivateRequest {
  AccountPan?: string;
  AuditInfo: AuditInfo;
  CommentText?: string;
  PaymentAppInstanceId?: string;
  ReasonCode: string;
  TokenUniqueReference?: string;
}

/** Body of `POST /token/activationmethods`. */
export interface TokenActivationMethodsRequest {
  AuditInfo?: AuditInfo;
  TokenUniqueReference: string;
}

/** Body of `POST /token/comments`. */
export interface TokenCommentsRequest {
  AuditInfo?: AuditInfo;
  TokenUniqueReference: string;
}

/** Body of `POST /token/delete`. */
export interface TokenDeleteRequest {
  AuditInfo: AuditInfo;
  CommentText?: string;
  ReasonCode: string;
  TokenUniqueReference: string;
}

/** Body of `POST /token/resendactivationcode`. */
export interface TokenResendActivationCodeRequest {
  ActivationMethodId: string;
  AuditInfo: AuditInfo;
  TokenUniqueReference: string;
}

/** Body of `POST /token/resetmobilepin`. */
export interface TokenResetMobilePinRequest {
  AuditInfo: AuditInfo;
  CommentText?: string;
  ReasonCode: string;
  TokenUniqueReference: string;
}

/** Body of `POST /token/statushistory`. */
export interface TokenStatusHistoryRequest {
  AuditInfo?: AuditInfo;
  TokenUniqueReference: string;
}

/** Body of `POST /token/suspend`. */
export interface TokenSuspendRequest {
  AuditInfo: AuditInfo;
  CommentText?: string;
  ReasonCode: string;
  TokenUniqueReference: string;
}

/** Body of `POST /token/unsuspend`. */
export interface TokenUnsuspendRequest {
  AuditInfo: AuditInfo;
  CommentText?: string;
  ReasonCode: string;
  TokenUniqueReference: string;
}

/** Body of `POST /token/update`. */
export interface TokenUpdateRequest {
  AccountPanSequenceNumber?: string;
  AuditInfo: AuditInfo;
  CommentText?: string;
  CurrentAccountPan?: string;
  ExpirationDate?: string;
  IssuerProductConfigurationId?: string;
  NewAccountPan?: string;
  TokenUniqueReference?: string;
  UpdateWalletProviderIndicator?: string;
}

/** Body of `POST /transactions`. */
export interface TransactionsRequest {
  AuditInfo: AuditInfo;
  TokenUniqueReference: string;
}

/** Body of `POST /updatetokenassurance`. */
export interface UpdateTokenAssuranceRequest {
  AuditInfo: AuditInfo;
  CommentText?: string;
  TokenUniqueReference: string;
}

/** Wire envelope for `POST /accountholdermessaging`. */
export type AccountHolderMessagingBody = { AccountHolderMessagingRequest: AccountHolderMessagingRequest };

/** Wire envelope for `POST /search`. */
export type SearchBody = { SearchRequest: SearchRequest };

/** Wire envelope for `POST /token/activate`. */
export type TokenActivateBody = { TokenActivateRequest: TokenActivateRequest };

/** Wire envelope for `POST /token/activationmethods`. */
export type TokenActivationMethodsBody = { TokenActivationMethodsRequest: TokenActivationMethodsRequest };

/** Wire envelope for `POST /token/comments`. */
export type TokenCommentsBody = { TokenCommentsRequest: TokenCommentsRequest };

/** Wire envelope for `POST /token/delete`. */
export type TokenDeleteBody = { TokenDeleteRequest: TokenDeleteRequest };

/** Wire envelope for `POST /token/resendactivationcode`. */
export type TokenResendActivationCodeBody = { TokenResendActivationCodeRequest: TokenResendActivationCodeRequest };

/** Wire envelope for `POST /token/resetmobilepin`. */
export type TokenResetMobilePinBody = { TokenResetMobilePinRequest: TokenResetMobilePinRequest };

/** Wire envelope for `POST /token/statushistory`. */
export type TokenStatusHistoryBody = { TokenStatusHistoryRequest: TokenStatusHistoryRequest };

/** Wire envelope for `POST /token/suspend`. */
export type TokenSuspendBody = { TokenSuspendRequest: TokenSuspendRequest };

/** Wire envelope for `POST /token/unsuspend`. */
export type TokenUnsuspendBody = { TokenUnsuspendRequest: TokenUnsuspendRequest };

/** Wire envelope for `POST /token/update`. */
export type TokenUpdateBody = { TokenUpdateRequest: TokenUpdateRequest };

/** Wire envelope for `POST /transactions`. */
export type TransactionsBody = { TransactionsRequest: TransactionsRequest };

/** Wire envelope for `POST /updatetokenassurance`. */
export type UpdateTokenAssuranceBody = { UpdateTokenAssuranceRequest: UpdateTokenAssuranceRequest };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://api.mastercard.com/mdes/csapi/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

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

function asResponseObject(value: unknown): JsonObject {
  if (value === null || value === undefined) {
    return {};
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    const out: JsonObject = {};
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = entry;
    }
    return out;
  }
  return { value };
}

function asJsonObject(payload: unknown): JsonObject {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Request payload must be a JSON object");
  }
  const out: JsonObject = {};
  for (const [key, value] of Object.entries(payload)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/**
 * Typed client for the Mastercard MDES Customer Service API.
 *
 * @example
 * const client = new OrchidClient();
 * const status = await client.systemStatus();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not embed credentials");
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

  /** Execute an operation by HTTP method and path, normalising the payload. */
  async execute(method: string, path: string, payload?: unknown): Promise<JsonObject> {
    const upper = method.toUpperCase();
    const body = upper === "GET" || upper === "HEAD" ? undefined : asJsonObject(payload);
    return this.request(upper, path, body);
  }

  /** `POST /accountholdermessaging` — display an issuer message in the wallet. */
  async accountHolderMessaging(body: AccountHolderMessagingBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/accountholdermessaging", body, options);
  }

  /** `POST /search` — find tokens for a PAN, token, comment or payment app instance. */
  async search(body: SearchBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/search", body, options);
  }

  /** `GET /systemstatus` — overall status of the MDES platform. */
  async systemStatus(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/systemstatus", undefined, options);
  }

  /** `POST /token/activate` — activate a provisioned token. */
  async tokenActivate(body: TokenActivateBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/activate", body, options);
  }

  /** `POST /token/activationmethods` — activation methods for a pending token. */
  async tokenActivationMethods(
    body: TokenActivationMethodsBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/token/activationmethods", body, options);
  }

  /** `POST /token/comments` — comments recorded against a token. */
  async tokenComments(body: TokenCommentsBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/comments", body, options);
  }

  /** `POST /token/delete` — permanently delete a token. */
  async tokenDelete(body: TokenDeleteBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/delete", body, options);
  }

  /** `POST /token/resendactivationcode` — resend an activation code. */
  async tokenResendActivationCode(
    body: TokenResendActivationCodeBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/token/resendactivationcode", body, options);
  }

  /** `POST /token/resetmobilepin` — reset the mobile PIN of a token. */
  async tokenResetMobilePin(body: TokenResetMobilePinBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/resetmobilepin", body, options);
  }

  /** `POST /token/statushistory` — lifecycle status history of a token. */
  async tokenStatusHistory(body: TokenStatusHistoryBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/statushistory", body, options);
  }

  /** `POST /token/suspend` — suspend a token. */
  async tokenSuspend(body: TokenSuspendBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/suspend", body, options);
  }

  /** `POST /token/unsuspend` — resume a suspended token. */
  async tokenUnsuspend(body: TokenUnsuspendBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/unsuspend", body, options);
  }

  /** `POST /token/update` — update PAN mapping or product configuration. */
  async tokenUpdate(body: TokenUpdateBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/token/update", body, options);
  }

  /** `POST /transactions` — recent transactions performed by a token. */
  async transactions(body: TransactionsBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/transactions", body, options);
  }

  /** `POST /updatetokenassurance` — raise the assurance level of a token. */
  async updateTokenAssurance(body: UpdateTokenAssuranceBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/updatetokenassurance", body, options);
  }

  /** Low-level JSON request with timeout, retry and error normalisation. */
  async request(
    method: string,
    path: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const url = this.buildUrl(path);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return asResponseObject(parsed);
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
