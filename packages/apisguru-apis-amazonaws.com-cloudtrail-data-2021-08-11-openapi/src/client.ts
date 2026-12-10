/**
 * Zero-dependency TypeScript SDK for the AWS CloudTrail Data Service
 * (`apisguru-apis-amazonaws.com-cloudtrail-data-2021-08-11-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/PutAuditEvents#channelArn", operationId: "PutAuditEvents" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An event from a source outside of AWS that you want CloudTrail to log. */
export interface AuditEvent {
  /** The content of the audit event (`userIdentity`, `userAgent`, `eventSource`, ...). */
  readonly eventData: string;
  /** base64-SHA256 checksum used to verify the event payload CloudTrail received. */
  readonly eventDataChecksum?: string;
  /** The original event ID from the source event. */
  readonly id: string;
}

/** Request payload for {@link CloudTrailDataClient.putAuditEvents}. */
export interface PutAuditEventsRequest {
  /** Between 1 and 100 events (up to 1 MB) to ingest. */
  readonly auditEvents: readonly AuditEvent[];
}

/** A successfully ingested event. */
export interface AuditEventResultEntry {
  /** The event ID assigned by CloudTrail. */
  readonly eventID: string;
  /** The original event ID from the source event. */
  readonly id: string;
}

/** An event that could not be ingested, with the reason why. */
export interface ResultErrorEntry {
  readonly errorCode: string;
  readonly errorMessage: string;
  readonly id: string;
}

/** Response of the `PutAuditEvents` operation. */
export interface PutAuditEventsResponse {
  readonly failed: readonly ResultErrorEntry[];
  readonly successful: readonly AuditEventResultEntry[];
}

/** Parameters accepted by {@link CloudTrailDataClient.putAuditEvents}. */
export interface PutAuditEventsParams {
  /** ARN or ID (the ARN suffix) of the channel. */
  readonly channelArn: string;
  /** Events to ingest (1-100 entries). */
  readonly auditEvents: readonly AuditEvent[];
  /** External ID required when the channel resource policy defines one. */
  readonly externalId?: string;
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link CloudTrailDataClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional CloudTrail Data endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_AUDIT_EVENTS = 100;

function defaultBaseUrl(region: string): string {
  return `https://cloudtrail-data.${region}.amazonaws.com`;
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

function assertAuditEvents(auditEvents: readonly AuditEvent[]): void {
  if (auditEvents.length < 1 || auditEvents.length > MAX_AUDIT_EVENTS) {
    throw new RangeError(`auditEvents must contain between 1 and ${MAX_AUDIT_EVENTS} entries`);
  }
  for (const event of auditEvents) {
    if (typeof event.id !== "string" || event.id.length === 0) {
      throw new TypeError("auditEvents entries require a non-empty id");
    }
    if (typeof event.eventData !== "string" || event.eventData.length === 0) {
      throw new TypeError("auditEvents entries require a non-empty eventData");
    }
  }
}

/**
 * Typed client for the AWS CloudTrail Data Service.
 *
 * @example
 * const client = new CloudTrailDataClient({ region: "eu-west-1" });
 * const result = await client.putAuditEvents({ channelArn: "arn:aws:cloudtrail:eu-west-1:1:channel/c", auditEvents });
 */
export class CloudTrailDataClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The OpenAPI path carries a `#channelArn` URI-template marker; it is dropped
   * from the request target because `channelArn` travels as a query parameter.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /PutAuditEvents#channelArn` - ingest application events into CloudTrail Lake. */
  async putAuditEvents(
    params: PutAuditEventsParams,
    options: RequestOptions = {}
  ): Promise<PutAuditEventsResponse> {
    if (typeof params.channelArn !== "string" || params.channelArn.length === 0) {
      throw new TypeError("channelArn is required");
    }
    assertAuditEvents(params.auditEvents);
    const body: PutAuditEventsRequest = { auditEvents: params.auditEvents };
    const headers: Record<string, string> = { ...options.headers, ...params.headers };
    return this.request<PutAuditEventsResponse>(
      "POST",
      "/PutAuditEvents#channelArn",
      { channelArn: params.channelArn, externalId: params.externalId },
      body,
      headers,
      options.signal
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    extraHeaders: Readonly<Record<string, string>>,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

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
        signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new CloudTrailDataClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudTrailDataClient {
  return new CloudTrailDataClient(options);
}
