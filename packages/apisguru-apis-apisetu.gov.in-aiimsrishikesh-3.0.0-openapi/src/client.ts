/**
 * Zero-dependency TypeScript SDK for the AIIMS Rishikesh certificate API
 * (`apisguru-apis-apisetu.gov.in-aiimsrishikesh-3.0.0-openapi`).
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
  { method: "POST", path: "/dgcer/certificate", operationId: "dgcer" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** DigiLocker consent artifact attached to a certificate pull. */
export interface ConsentArtifact {
  readonly consent: {
    readonly consentId: string;
    readonly timestamp: string;
    readonly dataConsumer: { readonly id: string };
    readonly dataProvider: { readonly id: string };
    readonly purpose: { readonly description: string };
    readonly user: {
      readonly idType: string;
      readonly idNumber: string;
      readonly mobile: string;
      readonly email: string;
    };
    readonly data: { readonly id: string };
    readonly permission: {
      readonly access: string;
      readonly dateRange: { readonly from: string; readonly to: string };
      readonly frequency: { readonly unit: string; readonly value: number; readonly repeats: number };
    };
  };
  readonly signature: { readonly signature: string };
}

/** Lookup fields used by the degree/diploma certificate endpoint. */
export interface DgcerCertificateParameters {
  readonly RROLL: string;
  readonly FullName: string;
}

/** Request body of `POST /dgcer/certificate`. */
export interface DgcerCertificateRequest {
  readonly txnId: string;
  readonly format: "pdf";
  readonly certificateParameters?: DgcerCertificateParameters;
  readonly consentArtifact?: ConsentArtifact;
}

/** Decoded response of `POST /dgcer/certificate`. */
export interface CertificateDocument {
  readonly contentType: string;
  readonly bytes: Uint8Array;
  readonly json: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscriber API key sent as the `X-APISETU-APIKEY` header. */
  apiKey?: string;
  /** Subscriber client id sent as the `X-APISETU-CLIENTID` header. */
  clientId?: string;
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

/** Raw HTTP response returned by the internal transport. */
interface RawResponse {
  readonly status: number;
  readonly contentType: string;
  readonly bytes: Uint8Array;
  readonly text: string;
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

const DEFAULT_BASE_URL = "https://apisetu.gov.in/aiimsrishikesh/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ACCEPT_HEADER = "application/pdf, application/json";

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

function parseJsonText(text: string, contentType: string): unknown {
  if (text.length === 0 || !contentType.includes("json")) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function parseErrorBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the AIIMS Rishikesh certificate API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APISETU_APIKEY });
 * const doc = await client.dgcerCertificate({
 *   txnId: crypto.randomUUID(),
 *   format: "pdf",
 *   certificateParameters: { RROLL: "M20XXXX1", FullName: "Sunil Kumar" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly clientId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.clientId = options.clientId;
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

  /** `POST /dgcer/certificate` — pull a Degree/Diploma certificate for a student. */
  async dgcerCertificate(
    params: DgcerCertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateDocument> {
    const response = await this.request("POST", "/dgcer/certificate", {
      body: params,
      signal: options.signal,
    });
    return {
      contentType: response.contentType,
      bytes: response.bytes,
      json: parseJsonText(response.text, response.contentType),
    };
  }

  private async request(
    method: string,
    path: string,
    options: RequestOptions & { body?: unknown; query?: Record<string, QueryValue> }
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, options.query);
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
        headers.set("Accept", ACCEPT_HEADER);
        if (this.apiKey) {
          headers.set("X-APISETU-APIKEY", sanitizeHeaderValue(this.apiKey));
        }
        if (this.clientId) {
          headers.set("X-APISETU-CLIENTID", sanitizeHeaderValue(this.clientId));
        }
        let bodyText: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const bytes = new Uint8Array(await response.arrayBuffer());
        const text = new TextDecoder().decode(bytes);
        const contentType = response.headers.get("Content-Type") ?? "";

        if (response.ok) {
          return { status: response.status, contentType, bytes, text };
        }

        const errorBody = parseErrorBody(text, contentType);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, errorBody);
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
