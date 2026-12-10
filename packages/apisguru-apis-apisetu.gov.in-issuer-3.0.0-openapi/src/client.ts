/**
 * Zero-dependency TypeScript SDK for the DigiLocker Issuer Pull APIs
 * (`apisguru-apis-apisetu.gov.in-issuer-3.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the Pull Doc Request API. */
export const PULL_DOC_PATH = "/Your Pull DOC Request API Path";

/** Path of the Pull URI Request API. */
export const PULL_URI_PATH = "/Your Pull URI Request API Path";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: PULL_DOC_PATH, operationId: "Pull Doc" },
  { method: "POST", path: PULL_URI_PATH, operationId: "Pull Uri" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Attributes shared by both issuer request envelopes. */
export interface RequestEnvelope {
  /** API version. */
  ver: string;
  /** Timestamp used to decode the `keyHash` element. */
  ts: string;
  /** Transaction id. */
  txn: string;
  /** User id issued to the Digital Locker application. */
  orgId: string;
  /** Desired certificate format: `xml`, `pdf` or `both`. */
  format: string;
}

/** Document identity sent with a Pull Doc request. */
export interface PullDocDetails {
  /** URI identifying the document uniquely. */
  URI: string;
  /** 36 character DigiLocker Id of the user account. */
  DigiLockerId: string;
  /** Aadhaar number of the user accessing the document. */
  UID: string;
  /** Name of the user as in Aadhaar. */
  FullName: string;
  /** Date of birth as in Aadhaar (`DD-MM-YYYY`). */
  DOB: string;
}

/** Body of `POST /Your Pull DOC Request API Path`. */
export interface PullDocRequest extends RequestEnvelope {
  DocDetails: PullDocDetails;
}

/** Search criteria sent with a Pull URI request. */
export interface PullUriDetails {
  /** Document type being searched. */
  DocType: string;
  /** 36 character DigiLocker Id of the user account. */
  DigiLockerId: string;
  /** Aadhaar number of the user searching for the document. */
  UID: string;
  /** Name of the user as in Aadhaar. */
  FullName: string;
  /** Date of birth as in Aadhaar (`DD-MM-YYYY`). */
  DOB: string;
  /** Base64 encoded JPEG photograph as on Aadhaar. */
  Photo: string;
  /** User defined search parameter 1. */
  UDF1: string;
  /** User defined search parameter 2. */
  UDF2: string;
  /** User defined search parameter 3. */
  UDF3: string;
  /** Further user defined search parameter. */
  UDFn: string;
}

/** Body of `POST /Your Pull URI Request API Path`. */
export interface PullUriRequest extends RequestEnvelope {
  DocDetails: PullUriDetails;
}

/** Raw XML response returned by an issuer endpoint. */
export interface XmlResponse {
  /** HTTP status code of the response. */
  readonly status: number;
  /** Value of the `Content-Type` response header. */
  readonly contentType: string;
  /** Response body as text (XML per the OpenAPI document). */
  readonly body: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://apisetu.gov.in/issuer/v3`. */
  baseUrl?: string;
  /** Value of the `x-digilocker-hmac` header (Base64 HMAC-SHA256 of the body). */
  hmac?: string;
  /** Value of the `Content-Type` header (default `application/xml`). */
  contentType?: string;
  /** Value of the `Accept` header (default `application/xml`). */
  accept?: string;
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

/** Error thrown for non-2xx responses or transport failures. */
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

const DEFAULT_BASE_URL = "https://apisetu.gov.in/issuer/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&apos;";
    }
  });
}

function attributes(entries: readonly (readonly [string, string])[]): string {
  return entries.map(([key, value]) => ` ${key}="${escapeXml(value)}"`).join("");
}

function elements(entries: readonly (readonly [string, string])[]): string {
  return entries.map(([key, value]) => `<${key}>${escapeXml(value)}</${key}>`).join("");
}

function envelopeAttributes(request: RequestEnvelope): readonly (readonly [string, string])[] {
  return [
    ["ver", request.ver],
    ["ts", request.ts],
    ["txn", request.txn],
    ["orgId", request.orgId],
    ["format", request.format],
  ];
}

/** Serialize a Pull Doc request body to the XML expected by the issuer API. */
export function serializePullDocRequest(request: PullDocRequest): string {
  const details = elements([
    ["URI", request.DocDetails.URI],
    ["DigiLockerId", request.DocDetails.DigiLockerId],
    ["UID", request.DocDetails.UID],
    ["FullName", request.DocDetails.FullName],
    ["DOB", request.DocDetails.DOB],
  ]);
  return `<PullDocRequest${attributes(envelopeAttributes(request))}><DocDetails>${details}</DocDetails></PullDocRequest>`;
}

/** Serialize a Pull URI request body to the XML expected by the issuer API. */
export function serializePullUriRequest(request: PullUriRequest): string {
  const details = elements([
    ["DocType", request.DocDetails.DocType],
    ["DigiLockerId", request.DocDetails.DigiLockerId],
    ["UID", request.DocDetails.UID],
    ["FullName", request.DocDetails.FullName],
    ["DOB", request.DocDetails.DOB],
    ["Photo", request.DocDetails.Photo],
    ["UDF1", request.DocDetails.UDF1],
    ["UDF2", request.DocDetails.UDF2],
    ["UDF3", request.DocDetails.UDF3],
    ["UDFn", request.DocDetails.UDFn],
  ]);
  return `<PullURIRequest${attributes(envelopeAttributes(request))}><DocDetails>${details}</DocDetails></PullURIRequest>`;
}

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

/**
 * Typed client for the DigiLocker Issuer Pull APIs.
 *
 * @example
 * const client = new OrchidClient({ hmac: signedHmac });
 * const uri = await client.pullUri({
 *   ver: "3.0", ts: "2024-01-01T00:00:00Z", txn: "txn-1", orgId: "org-1", format: "xml",
 *   DocDetails: { DocType: "INCER", DigiLockerId: "123e4567-e89b-12d3-a456-426655440000", UID: "123412341234",
 *     FullName: "Sunil", DOB: "09-08-1989", Photo: "", UDF1: "1333", UDF2: "2016", UDF3: "", UDFn: "" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly hmac: string | undefined;
  private readonly contentType: string;
  private readonly accept: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.hmac = options.hmac;
    this.contentType = options.contentType ?? "application/xml";
    this.accept = options.accept ?? "application/xml";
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
   * `POST /Your Pull DOC Request API Path` — return the certificate data for a
   * known document URI.
   */
  pullDoc(request: PullDocRequest, options: RequestOptions = {}): Promise<XmlResponse> {
    return this.send(PULL_DOC_PATH, serializePullDocRequest(request), options);
  }

  /**
   * `POST /Your Pull URI Request API Path` — search the issuer repository and
   * return the URI plus certificate data matching the search criteria.
   */
  pullUri(request: PullUriRequest, options: RequestOptions = {}): Promise<XmlResponse> {
    return this.send(PULL_URI_PATH, serializePullUriRequest(request), options);
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Content-Type", sanitizeHeaderValue(this.contentType));
    headers.set("Accept", sanitizeHeaderValue(this.accept));
    if (this.hmac !== undefined) {
      headers.set("x-digilocker-hmac", sanitizeHeaderValue(this.hmac));
    }
    return headers;
  }

  private async send(path: string, payload: string, options: RequestOptions): Promise<XmlResponse> {
    const url = this.buildUrl(path);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers: this.buildHeaders(),
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return {
            status: response.status,
            contentType: response.headers.get("Content-Type") ?? "application/xml",
            body: text,
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, text);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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
