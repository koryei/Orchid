/**
 * Shared runtime for the Adyen Terminal API (v1) SDK: the retrying transport,
 * the endpoint table and the generic request function.
 *
 * The Terminal API is a Sale-to-POI message protocol: every operation is a
 * POST of a request message that answers with the matching response message.
 * Transport uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import * as Api from "./models";
import {
  SecurityError,
  assertSafeBaseUrl,
  resolveUrl,
  sanitizeHeaders,
  sanitizeJson,
  summarizeBody,
} from "./security";
import type { EndpointSpec, JsonObject, RequestOptions, TerminalApiClientConfig } from "./models";

export { SecurityError };
export * from "./models";

/** Base URL of the documented test environment. */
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
export const ROUTES: readonly string[] =
  "admin balanceInquiry cardAcquisition cardReaderAPDU diagnosis display enableService getTotals input login logout loyalty payment print reconciliation reversal storedValue transactionStatus".split(
    " "
  );

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ROUTES.map((route) => {
  const path = `/${route.toLowerCase()}`;
  return { method: "POST", path, operationId: `post${path.replace("/", "-")}` };
});

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

/** One installed operation method. */
export type RouteHandler = (
  this: TerminalApiClient,
  body: JsonObject,
  options?: RequestOptions
) => Promise<unknown>;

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
    installRoutes(this);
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
 * operation. Declared as an interface so the signatures are erased at build
 * time; the runtime implementations are installed from {@link ROUTES}.
 */
export interface TerminalApiClient {
  admin(body: Api.AdminRequest, options?: RequestOptions): Promise<Api.AdminResponse>;
  balanceInquiry(
    body: Api.BalanceInquiryRequest,
    options?: RequestOptions
  ): Promise<Api.BalanceInquiryResponse>;
  cardAcquisition(
    body: Api.CardAcquisitionRequest,
    options?: RequestOptions
  ): Promise<Api.CardAcquisitionResponse>;
  cardReaderAPDU(
    body: Api.CardReaderAPDURequest,
    options?: RequestOptions
  ): Promise<Api.CardReaderAPDUResponse>;
  diagnosis(body: Api.DiagnosisRequest, options?: RequestOptions): Promise<Api.DiagnosisResponse>;
  display(body: Api.DisplayRequest, options?: RequestOptions): Promise<Api.DisplayResponse>;
  enableService(
    body: Api.EnableServiceRequest,
    options?: RequestOptions
  ): Promise<Api.EnableServiceResponse>;
  getTotals(body: Api.GetTotalsRequest, options?: RequestOptions): Promise<Api.GetTotalsResponse>;
  input(body: Api.InputRequest, options?: RequestOptions): Promise<Api.InputResponse>;
  login(body: Api.LoginRequest, options?: RequestOptions): Promise<Api.LoginResponse>;
  logout(body: Api.LogoutRequest, options?: RequestOptions): Promise<Api.LogoutResponse>;
  loyalty(body: Api.LoyaltyRequest, options?: RequestOptions): Promise<Api.LoyaltyResponse>;
  payment(body: Api.PaymentRequest, options?: RequestOptions): Promise<Api.PaymentResponse>;
  print(body: Api.PrintRequest, options?: RequestOptions): Promise<Api.PrintResponse>;
  reconciliation(
    body: Api.ReconciliationRequest,
    options?: RequestOptions
  ): Promise<Api.ReconciliationResponse>;
  reversal(body: Api.ReversalRequest, options?: RequestOptions): Promise<Api.ReversalResponse>;
  storedValue(
    body: Api.StoredValueRequest,
    options?: RequestOptions
  ): Promise<Api.StoredValueResponse>;
  transactionStatus(
    body: Api.TransactionStatusRequest,
    options?: RequestOptions
  ): Promise<Api.TransactionStatusResponse>;
}

/**
 * Installs one method per Terminal API operation on a client, so the 18
 * operations stay a table instead of 18 hand-written methods.
 */
export function installRoutes(
  target: TerminalApiClient,
  routes: readonly string[] = ROUTES
): void {
  const slots = target as unknown as Record<string, RouteHandler>;
  for (const route of routes) {
    const path = `/${route.toLowerCase()}`;
    slots[route] = function (body, options) {
      return this.send(path, body, options);
    };
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TerminalApiClientConfig = {}): TerminalApiClient {
  return new TerminalApiClient(config);
}
