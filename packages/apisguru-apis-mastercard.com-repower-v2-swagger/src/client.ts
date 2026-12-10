/**
 * Zero-dependency TypeScript SDK for the Mastercard rePower API
 * (`apisguru-apis-mastercard.com-repower-v2-swagger`).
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
  { method: "POST", path: "/repower/v2/repower", operationId: "repowerPost2" },
  { method: "POST", path: "/repower/v2/repowerreversal", operationId: "repowerReversalPost2" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Amount value plus ISO 4217 numeric currency code. */
export interface Amount {
  readonly Value: string;
  readonly Currency: string;
}

/** Card acceptor (merchant) block. */
export interface CardAcceptor {
  readonly Name: string;
  readonly City: string;
  readonly State: string;
  readonly Country: string;
  readonly PostalCode?: string;
}

/** Request payload of `POST /repower/v2/repower`. */
export interface RepowerRequest {
  readonly ICA: string;
  readonly ProcessorId: string;
  readonly RoutingAndTransitNumber: string;
  readonly MerchantType: string;
  readonly Channel: string;
  readonly LocalTime: string;
  readonly LocalDate: string;
  readonly TransactionReference: string;
  readonly CardNumber: string;
  readonly TransactionAmount?: Amount;
  readonly TransactionFee?: Amount;
  readonly CardAcceptor?: CardAcceptor;
  readonly CardSequenceNumber?: string;
  readonly ICCEMVData?: string;
  readonly POSCardDataTerminalInputCapabilityIndicator?: string;
  readonly PaymentInitiationChannel?: string;
  readonly PaymentPosEntryMode?: string;
  readonly ReceiverTrack2Data?: string;
  readonly AdditionalSenderInformation?: string;
}

/** Envelope of the rePower transfer request body. */
export interface RepowerRequestBody {
  readonly RepowerRequest: RepowerRequest;
}

/** Transaction response block. */
export interface TransactionResponse {
  readonly Code?: string;
  readonly Description?: string;
}

/** One transaction entry of the transaction history. */
export interface Transaction {
  readonly Type?: string;
  readonly SystemTraceAuditNumber?: string;
  readonly NetworkReferenceNumber?: string;
  readonly SettlementDate?: string;
  readonly SubmitDateTime?: string;
  readonly Response?: TransactionResponse;
}

/** Transaction history container. */
export interface TransactionHistory {
  readonly Transaction?: readonly Transaction[];
}

/** Account balance value plus currency. */
export interface AccountBalance {
  readonly Value?: string;
  readonly Currency?: string;
}

/** Response payload of `POST /repower/v2/repower`. */
export interface RepowerResponse {
  readonly RequestId?: string;
  readonly TransactionReference?: string;
  readonly TransactionHistory?: TransactionHistory;
  readonly AccountBalance?: AccountBalance | string;
  readonly PersonPresentIndicator?: string;
  readonly ICCEMVData?: string;
  readonly PANMappingFileInformation?: string;
}

/** Envelope of the rePower transfer response body. */
export interface RepowerResponseBody {
  readonly Repower: RepowerResponse;
}

/** Request payload of `POST /repower/v2/repowerreversal`. */
export interface RepowerReversalRequest {
  readonly ICA: string;
  readonly TransactionReference: string;
  readonly ReversalReason: string;
}

/** Envelope of the rePower reversal request body. */
export interface RepowerReversalRequestBody {
  readonly RepowerReversalRequest: RepowerReversalRequest;
}

/** Response payload of `POST /repower/v2/repowerreversal`. */
export interface RepowerReversalResponse {
  readonly RequestId?: string;
  readonly OriginalRequestId?: string;
  readonly TransactionReference?: string;
  readonly TransactionHistory?: TransactionHistory;
}

/** Envelope of the rePower reversal response body. */
export interface RepowerReversalResponseBody {
  readonly RepowerReversal: RepowerReversalResponse;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Wire media type used for request and response bodies (default `application/xml`). */
  contentType?: "application/xml" | "application/json";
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

const DEFAULT_BASE_URL = "https://api.mastercard.com";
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

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toXml(value: unknown, tag = "root"): string {
  if (value === null || value === undefined) {
    return `<${tag}/>`;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => toXml(entry, tag)).join("");
  }
  if (typeof value === "object") {
    const inner = Object.entries(value as Record<string, unknown>)
      .map(([key, entry]) => toXml(entry, key))
      .join("");
    return `<${tag}>${inner}</${tag}>`;
  }
  return `<${tag}>${escapeXml(String(value))}</${tag}>`;
}

function parseJsonBody(text: string, ok: boolean): unknown {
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
 * Typed client for the Mastercard rePower API.
 *
 * @example
 * const client = new OrchidClient();
 * const result = await client.repower({ RepowerRequest: { ICA: "009674" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly contentType: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.contentType = options.contentType ?? "application/xml";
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /repower/v2/repower` — load funds onto an eligible prepaid card. */
  async repower(
    body: RepowerRequestBody,
    options: RequestOptions = {}
  ): Promise<RepowerResponseBody> {
    return this.request<RepowerResponseBody>("POST", "/repower/v2/repower", body, options);
  }

  /** `POST /repower/v2/repowerreversal` — reverse a previously submitted rePower transfer. */
  async repowerReversal(
    body: RepowerReversalRequestBody,
    options: RequestOptions = {}
  ): Promise<RepowerReversalResponseBody> {
    return this.request<RepowerReversalResponseBody>(
      "POST",
      "/repower/v2/repowerreversal",
      body,
      options
    );
  }

  private serialize(body: unknown): string {
    if (this.contentType === "application/json") {
      return JSON.stringify(body);
    }
    const envelope = body as Record<string, unknown>;
    const [tag, payload] = Object.entries(envelope)[0] ?? ["root", body];
    return toXml(payload, tag);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = this.serialize(body);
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
        headers.set("Content-Type", this.contentType);
        headers.set("Accept", this.contentType);

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseJsonBody(text, response.ok);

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
