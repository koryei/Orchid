/**
 * Zero-dependency TypeScript SDK for the Ticketmaster Publish API
 * (`apisguru-apis-ticketmaster.com-publish-v2-openapi`).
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
  { method: "POST", path: "/publish/v2/attractions", operationId: "publishAttraction" },
  { method: "PATCH", path: "/publish/v2/attractions/{id}", operationId: "patchAttraction" },
  { method: "POST", path: "/publish/v2/attractions/{id}/videos", operationId: "publishAttractionVideos" },
  { method: "POST", path: "/publish/v2/entitlements", operationId: "publishEntitlements" },
  { method: "POST", path: "/publish/v2/events", operationId: "publishEvent" },
  { method: "PATCH", path: "/publish/v2/events/{id}", operationId: "patchEvent" },
  { method: "POST", path: "/publish/v2/events/{id}/videos", operationId: "publishEventVideos" },
  { method: "POST", path: "/publish/v2/extensions", operationId: "publishExtension" },
  { method: "POST", path: "/publish/v2/venues", operationId: "publishVenue" },
  { method: "PATCH", path: "/publish/v2/venues/{id}", operationId: "patchVenue" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Arbitrary JSON object payload accepted by the publish endpoints. */
export type JsonObject = Record<string, unknown>;

/** Multi-lingual field map, e.g. `{ "en-us": "name" }`. */
export type MultilingualField = Record<string, string>;

/** Source of an entity, extension, entitlement or video. */
export interface Source {
  id?: string;
  name?: string;
}

/** Status of an ingestion result. */
export type IngestionStatus = "Error" | "SuccessWarning" | "Success";

/** Result returned by every publish endpoint. */
export interface IngestionResult {
  id?: string;
  status: IngestionStatus;
  ignoredProperties?: Record<string, unknown>;
  invalidProperties?: Record<string, unknown>;
  invalidValues?: Record<string, unknown>;
  missingProperties?: Record<string, unknown>;
  unknownProperties?: Record<string, unknown>;
}

/** Entity type accepted by the publish endpoints. */
export type EntityType = "event" | "venue" | "attraction";

/** Image attached to an entity. */
export interface Image {
  url?: string;
  ratio?: "16_9" | "3_2" | "4_3";
  width?: number;
  height?: number;
  fallback?: boolean;
  domains?: string[];
  attribution?: string;
}

/** Attraction entity published through `POST /publish/v2/attractions`. */
export interface Attraction {
  type: EntityType;
  names?: MultilingualField;
  descriptions?: MultilingualField;
  additionalInfos?: MultilingualField;
  url?: string;
  version?: number;
  source?: Source;
  images?: Image[];
  classifications?: JsonObject[];
  relationships?: JsonObject[];
  references?: Record<string, string>;
  active?: boolean;
  test?: boolean;
  discoverable?: boolean;
}

/** Venue entity published through `POST /publish/v2/venues`. */
export interface Venue {
  type: EntityType;
  names?: MultilingualField;
  descriptions?: MultilingualField;
  additionalInfos?: MultilingualField;
  address?: JsonObject;
  city?: JsonObject;
  country?: JsonObject;
  state?: JsonObject;
  location?: { latitude?: number; longitude?: number };
  timezone?: string;
  currency?: string;
  postalCode?: string;
  url?: string;
  version?: number;
  images?: Image[];
  markets?: JsonObject[];
  dma?: JsonObject[];
  social?: JsonObject;
  source?: Source;
  active?: boolean;
  test?: boolean;
  discoverable?: boolean;
}

/** Event entity published through `POST /publish/v2/events`. */
export interface Event {
  type: EntityType;
  names?: MultilingualField;
  descriptions?: MultilingualField;
  additionalInfos?: MultilingualField;
  infos?: MultilingualField;
  pleaseNotes?: MultilingualField;
  url?: string;
  units?: string;
  version?: number;
  dates?: JsonObject;
  sales?: JsonObject;
  place?: JsonObject;
  promoter?: JsonObject;
  priceRanges?: JsonObject[];
  attractions?: Attraction[];
  venue?: Venue;
  images?: Image[];
  classifications?: JsonObject[];
  relationships?: JsonObject[];
  references?: Record<string, string>;
  publicVisibility?: { visible?: boolean; startDateTime?: string; endDateTime?: string };
  active?: boolean;
  test?: boolean;
  discoverable?: boolean;
}

/** A single JSON-patch style change of an augmentation payload. */
export interface Change {
  op: "add" | "remove" | "replace" | "move" | "copy" | "test";
  path: string;
  from?: string;
  value?: JsonObject;
}

/** Augmentation payload applied by the PATCH endpoints. */
export interface AugmentationData {
  changes: Change[];
  relatedEntityId: string;
  relatedEntityType: EntityType;
  source: string;
  versionNumber: number;
  score?: number;
}

/** Licensing information of a video. */
export interface LicensingInformation {
  license: string;
  regionRestriction?: { allowed?: string[] };
}

/** Video payload accepted by the attraction/event video endpoints. */
export interface Video {
  url: string;
  source: Source;
  licensingInformation: LicensingInformation;
  embedUrl?: string;
}

/** Entitlement payload accepted by `POST /publish/v2/entitlements`. */
export interface Entitlement {
  data: JsonObject;
  relatedEntityType: EntityType;
  source: "ticketmaster";
  relatedEntityId?: string;
  relatedEntitySource?: Source;
  versionNumber?: number;
}

/** Extension payload accepted by `POST /publish/v2/extensions`. */
export interface ExtensionData {
  data: JsonObject;
  relatedEntityType: EntityType;
  source: string;
  type: string;
  relatedEntityId?: string;
  relatedEntitySource?: Source;
  versionNumber?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Correlation id sent as `TMPS-Correlation-Id` (required by the API). */
  correlationId?: string;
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
  /** Overrides the client correlation id for this call. */
  correlationId?: string;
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

const DEFAULT_BASE_URL = "https://www.ticketmaster.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CORRELATION_HEADER = "TMPS-Correlation-Id";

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

/** Fill `{param}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      return match;
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Ticketmaster Publish API.
 *
 * @example
 * const client = new OrchidClient({ correlationId: "corr-1" });
 * const result = await client.publishVenue({ type: "venue", names: { "en-us": "Hall" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly correlationId: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.correlationId = options.correlationId ?? "orchid-sdk";
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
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
    return url;
  }

  /** `POST /publish/v2/attractions` — publish an attraction. */
  publishAttraction(body: Attraction, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>("POST", "/publish/v2/attractions", body, options);
  }

  /** `PATCH /publish/v2/attractions/{id}` — apply an augmentation patch on an attraction. */
  patchAttraction(id: string, body: AugmentationData, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>(
      "PATCH",
      fillPath("/publish/v2/attractions/{id}", { id }),
      body,
      options
    );
  }

  /** `POST /publish/v2/attractions/{id}/videos` — publish a video on an attraction. */
  publishAttractionVideos(id: string, body: Video, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>(
      "POST",
      fillPath("/publish/v2/attractions/{id}/videos", { id }),
      body,
      options
    );
  }

  /** `POST /publish/v2/entitlements` — publish entitlements on an entity. */
  publishEntitlements(body: Entitlement, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>("POST", "/publish/v2/entitlements", body, options);
  }

  /** `POST /publish/v2/events` — publish an event. */
  publishEvent(body: Event, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>("POST", "/publish/v2/events", body, options);
  }

  /** `PATCH /publish/v2/events/{id}` — apply an augmentation patch on an event. */
  patchEvent(id: string, body: AugmentationData, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>("PATCH", fillPath("/publish/v2/events/{id}", { id }), body, options);
  }

  /** `POST /publish/v2/events/{id}/videos` — publish a video on an event. */
  publishEventVideos(id: string, body: Video, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>(
      "POST",
      fillPath("/publish/v2/events/{id}/videos", { id }),
      body,
      options
    );
  }

  /** `POST /publish/v2/extensions` — publish an extension on an entity. */
  publishExtension(body: ExtensionData, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>("POST", "/publish/v2/extensions", body, options);
  }

  /** `POST /publish/v2/venues` — publish a venue. */
  publishVenue(body: Venue, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>("POST", "/publish/v2/venues", body, options);
  }

  /** `PATCH /publish/v2/venues/{id}` — apply an augmentation patch on a venue. */
  patchVenue(id: string, body: AugmentationData, options: RequestOptions = {}): Promise<IngestionResult> {
    return this.request<IngestionResult>("PATCH", fillPath("/publish/v2/venues/{id}", { id }), body, options);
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
        headers.set(CORRELATION_HEADER, sanitizeHeaderValue(options.correlationId ?? this.correlationId));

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
