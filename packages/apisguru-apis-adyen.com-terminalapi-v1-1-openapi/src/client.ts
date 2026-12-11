/**
 * Zero-dependency TypeScript SDK for the Adyen Terminal API (v1).
 *
 * The Terminal API is a Sale-to-POI message protocol: every operation is a
 * POST of a request message that answers with the matching response message.
 * Transport uses only Web Standards: fetch, URL, Headers and AbortController.
 * Every endpoint is one row of {@link ROUTES}, served by one shared request
 * function, which keeps the shipped bundle tiny.
 */
import {
  SecurityError,
  assertSafeBaseUrl,
  resolveUrl,
  sanitizeHeaders,
  sanitizeJson,
  summarizeBody,
} from "./security";
import type {
  AdminRequest,
  AdminResponse,
  BalanceInquiryRequest,
  BalanceInquiryResponse,
  CardAcquisitionRequest,
  CardAcquisitionResponse,
  CardReaderAPDURequest,
  CardReaderAPDUResponse,
  DiagnosisRequest,
  DiagnosisResponse,
  DisplayRequest,
  DisplayResponse,
  EnableServiceRequest,
  EnableServiceResponse,
  EndpointSpec,
  GetTotalsRequest,
  GetTotalsResponse,
  InputRequest,
  InputResponse,
  JsonObject,
  LoginRequest,
  LoginResponse,
  LogoutRequest,
  LogoutResponse,
  LoyaltyRequest,
  LoyaltyResponse,
  PaymentRequest,
  PaymentResponse,
  PrintRequest,
  PrintResponse,
  ReconciliationRequest,
  ReconciliationResponse,
  RequestOptions,
  ReversalRequest,
  ReversalResponse,
  StoredValueRequest,
  StoredValueResponse,
  TerminalApiClientConfig,
  TransactionStatusRequest,
  TransactionStatusResponse,
} from "./types";

export * from "./types";

/** Error thrown for every non-2xx response. */
export class TerminalApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TerminalApiError";
    this.status = status;
    this.body = body;
  }
}

export { SecurityError };

export const DEFAULT_BASE_URL = "https://terminal-api-test.adyen.com/sync";

/** Statuses worth retrying: rate limiting and transient upstream failures. */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Base retry delay in milliseconds, scaled linearly by the attempt number. */
const RETRY_BASE_MS = 50;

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

/** Honours `Retry-After` when present and sane, else backs off linearly. */
function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : RETRY_BASE_MS * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** True when a caller supplied signal has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Every operation of the Terminal API: method name = path, case-insensitively. */
const ROUTES =
  "admin balanceInquiry cardAcquisition cardReaderAPDU diagnosis display enableService getTotals input login logout loyalty payment print reconciliation reversal storedValue transactionStatus".split(
    " "
  );

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Adyen Terminal API v1.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint stays a table row. Hostile input is rejected up
 * front: headers are checked for injection, paths are normalized against the
 * configured origin, and payloads are bounded and pollution-free.
 */
export class TerminalApiClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TerminalApiClientConfig = {}) {
    this.baseUrl = assertSafeBaseUrl((config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, ""))
      .toString()
      .replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers ?? {}),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveUrl(this.baseUrl, path);
  }

  /** Sends one JSON message to `path`, retrying transient failures. */
  async send<T>(path: string, body: JsonObject, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(sanitizeJson(body));
    const extra = sanitizeHeaders(options?.headers ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      // A caller that already cancelled must not spend a request.
      if (isAborted(external)) {
        throw lastError ?? new Error("Request aborted by the caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extra)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        const detail = summarizeBody(parsed);
        throw new TerminalApiError(
          `HTTP ${response.status} for POST ${path}${detail ? `: ${detail}` : ""}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TerminalApiError || error instanceof SecurityError) {
          throw error;
        }
        // A cancelled request must never be retried.
        if (isAborted(external)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/**
 * Typed surface of {@link TerminalApiClient}: one method per Terminal API
 * operation. Declared as an interface so the 18 signatures are erased at
 * build time; the runtime implementations are installed from {@link ROUTES}.
 */
export interface TerminalApiClient {
  admin(body: AdminRequest, options?: RequestOptions): Promise<AdminResponse>;
  balanceInquiry(
    body: BalanceInquiryRequest,
    options?: RequestOptions
  ): Promise<BalanceInquiryResponse>;
  cardAcquisition(
    body: CardAcquisitionRequest,
    options?: RequestOptions
  ): Promise<CardAcquisitionResponse>;
  cardReaderAPDU(
    body: CardReaderAPDURequest,
    options?: RequestOptions
  ): Promise<CardReaderAPDUResponse>;
  diagnosis(body: DiagnosisRequest, options?: RequestOptions): Promise<DiagnosisResponse>;
  display(body: DisplayRequest, options?: RequestOptions): Promise<DisplayResponse>;
  enableService(
    body: EnableServiceRequest,
    options?: RequestOptions
  ): Promise<EnableServiceResponse>;
  getTotals(body: GetTotalsRequest, options?: RequestOptions): Promise<GetTotalsResponse>;
  input(body: InputRequest, options?: RequestOptions): Promise<InputResponse>;
  login(body: LoginRequest, options?: RequestOptions): Promise<LoginResponse>;
  logout(body: LogoutRequest, options?: RequestOptions): Promise<LogoutResponse>;
  loyalty(body: LoyaltyRequest, options?: RequestOptions): Promise<LoyaltyResponse>;
  payment(body: PaymentRequest, options?: RequestOptions): Promise<PaymentResponse>;
  print(body: PrintRequest, options?: RequestOptions): Promise<PrintResponse>;
  reconciliation(
    body: ReconciliationRequest,
    options?: RequestOptions
  ): Promise<ReconciliationResponse>;
  reversal(body: ReversalRequest, options?: RequestOptions): Promise<ReversalResponse>;
  storedValue(body: StoredValueRequest, options?: RequestOptions): Promise<StoredValueResponse>;
  transactionStatus(
    body: TransactionStatusRequest,
    options?: RequestOptions
  ): Promise<TransactionStatusResponse>;
}

type RouteHandler = (
  this: TerminalApiClient,
  body: JsonObject,
  options?: RequestOptions
) => Promise<unknown>;

for (const route of ROUTES) {
  const path = `/${route.toLowerCase()}`;
  SDK_ENDPOINTS.push({ method: "POST", path, operationId: `post${path.replace("/", "-")}` });
  (TerminalApiClient.prototype as unknown as Record<string, RouteHandler>)[route] = function (
    body,
    options
  ) {
    return this.send(path, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: TerminalApiClientConfig = {}): TerminalApiClient {
  return new TerminalApiClient(config);
}
