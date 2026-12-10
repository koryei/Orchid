/**
 * Zero-dependency TypeScript SDK for the Mastercard Payment Account Reference
 * Inquiry API (`apisguru-apis-mastercard.com-paymentaccountreferenceinquiryapi-1.1-swagger`).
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
  {
    method: "POST",
    path: "/par/paymentaccountreference/1/0/getPaymentAccountReference",
    operationId: "postParPaymentaccountreference10GetPaymentAccountReference",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JWE-style encrypted payload accepted by the inquiry endpoint. */
export interface EncryptedPayloadData {
  /** Hex-encoded encrypted payload containing the Primary Account Number (PAN). */
  encryptedData: string;
  /** One-time AES key encrypted with the Mastercard public key. */
  encryptedKey: string;
  /** Initialization vector, exactly 16 bytes (32 hex characters). */
  iv?: string;
  /** OAEP hashing algorithm: `SHA256` or `SHA512`; omitted means PKCS#1 v1.5. */
  oaepHashingAlgorithm?: string;
  /** Fingerprint of the Mastercard public key used to encrypt the ephemeral AES key. */
  publicKeyFingerprint: string;
}

/** Encrypted payload returned by the inquiry endpoint. */
export interface EncryptedPayloadOut {
  /** Hex-encoded encrypted JSON object (AES-CBC + PKCS#7 padding). */
  encryptedData: string;
  /** One-time AES key encrypted with the Mastercard public key. */
  encryptedKey: string;
  /** Initialization vector, exactly 16 bytes (32 hex characters). */
  iv?: string;
  /** OAEP hashing algorithm used: `SHA256` or `SHA512`. */
  oaepHashingAlgorithm?: string;
  /** Fingerprint of the Mastercard public key used to encrypt the ephemeral AES key. */
  publicKeyFingerprint: string;
}

/** Request body of `POST /par/paymentaccountreference/1/0/getPaymentAccountReference`. */
export interface GetPaymentAccountReferenceRequest {
  /** The id of the request submitted. */
  requestId: string;
  /** Encrypted payload wrapping the PAN. */
  encryptedPayload: EncryptedPayloadData;
}

/** Response body of `POST /par/paymentaccountreference/1/0/getPaymentAccountReference`. */
export interface GetPaymentAccountReferenceResponse {
  /** The id of the response sent. */
  responseId?: string;
  /** Encrypted payload wrapping the PAR. */
  encryptedPayload?: EncryptedPayloadOut;
}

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

const DEFAULT_BASE_URL = "https://sandbox.mastercard.com";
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

function isHex(value: string): boolean {
  return value.length > 0 && value.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(value);
}

function validateRequest(body: GetPaymentAccountReferenceRequest): void {
  if (typeof body.requestId !== "string" || body.requestId.length === 0) {
    throw new Error("requestId is required");
  }
  const payload = body.encryptedPayload;
  if (payload === undefined || payload === null) {
    throw new Error("encryptedPayload is required");
  }
  if (!isHex(payload.encryptedData)) {
    throw new Error("encryptedPayload.encryptedData must be hex-encoded");
  }
  if (!isHex(payload.encryptedKey)) {
    throw new Error("encryptedPayload.encryptedKey must be hex-encoded");
  }
  if (payload.publicKeyFingerprint.length === 0 || payload.publicKeyFingerprint.length > 64) {
    throw new Error("encryptedPayload.publicKeyFingerprint must be 1..64 characters");
  }
  if (payload.iv !== undefined && payload.iv.length !== 32) {
    throw new Error("encryptedPayload.iv must be exactly 32 hex characters");
  }
  if (
    payload.oaepHashingAlgorithm !== undefined &&
    payload.oaepHashingAlgorithm !== "SHA256" &&
    payload.oaepHashingAlgorithm !== "SHA512"
  ) {
    throw new Error("encryptedPayload.oaepHashingAlgorithm must be SHA256 or SHA512");
  }
}

/**
 * Typed client for the Mastercard Payment Account Reference Inquiry API.
 *
 * @example
 * const client = new OrchidClient();
 * const par = await client.getPaymentAccountReference({ requestId: "123456", encryptedPayload });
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

  /**
   * `POST /par/paymentaccountreference/1/0/getPaymentAccountReference` —
   * submit an encrypted PAN to obtain the PAR linked to the account.
   */
  async getPaymentAccountReference(
    body: GetPaymentAccountReferenceRequest,
    options: RequestOptions = {}
  ): Promise<GetPaymentAccountReferenceResponse> {
    validateRequest(body);
    const request: GetPaymentAccountReferenceRequest = {
      requestId: body.requestId,
      encryptedPayload: {
        publicKeyFingerprint: body.encryptedPayload.publicKeyFingerprint,
        encryptedKey: body.encryptedPayload.encryptedKey,
        encryptedData: body.encryptedPayload.encryptedData,
        ...(body.encryptedPayload.iv === undefined ? {} : { iv: body.encryptedPayload.iv }),
        ...(body.encryptedPayload.oaepHashingAlgorithm === undefined
          ? {}
          : { oaepHashingAlgorithm: body.encryptedPayload.oaepHashingAlgorithm }),
      },
    };
    return this.request<GetPaymentAccountReferenceResponse>(
      "POST",
      "/par/paymentaccountreference/1/0/getPaymentAccountReference",
      request,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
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
