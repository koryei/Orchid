/**
 * Zero-dependency TypeScript SDK for the Google Docs API v1
 * (`apisguru-apis-googleapis.com-docs-v1-openapi`).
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
  { method: "POST", path: "/v1/documents", operationId: "docs.documents.create" },
  { method: "GET", path: "/v1/documents/{documentId}", operationId: "docs.documents.get" },
  {
    method: "POST",
    path: "/v1/documents/{documentId}:batchUpdate",
    operationId: "docs.documents.batchUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any bag of query parameters (interfaces without an index signature included). */
export type QueryParams = object;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** `suggestionsViewMode` values accepted by `documents.get`. */
export type SuggestionsViewMode =
  | "DEFAULT_FOR_CURRENT_ACCESS"
  | "SUGGESTIONS_INLINE"
  | "PREVIEW_SUGGESTIONS_ACCEPTED"
  | "PREVIEW_WITHOUT_SUGGESTIONS";

/** `alt` values accepted by every operation. */
export type AltFormat = "json" | "media" | "proto";

/**
 * Common Google API system parameters shared by all three operations.
 * `$.xgafv` is exposed as `xgafv` because the raw name is not a valid identifier.
 */
export interface CommonQuery {
  readonly xgafv?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: AltFormat;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

/** Query parameters of `documents.get`. */
export interface GetDocumentQuery extends CommonQuery {
  readonly suggestionsViewMode?: SuggestionsViewMode;
}

/** A magnitude in a single direction in the specified units. */
export interface Dimension {
  readonly magnitude?: number;
  readonly unit?: "UNIT_UNSPECIFIED" | "PT";
}

/** A particular location in the document. */
export interface Location {
  readonly index?: number;
  readonly segmentId?: string;
}

/** A contiguous range of text. */
export interface Range {
  readonly startIndex?: number;
  readonly endIndex?: number;
  readonly segmentId?: string;
}

/** An RGB color. */
export interface RgbColor {
  readonly red?: number;
  readonly green?: number;
  readonly blue?: number;
}

/** A color that is either fully opaque or fully transparent. */
export interface OptionalColor {
  readonly color?: { readonly rgbColor?: RgbColor };
}

/** A hyperlink destination. */
export interface Link {
  readonly url?: string;
  readonly headingId?: string;
  readonly bookmarkId?: string;
}

/** Represents the styling that can be applied to text. */
export interface TextStyle {
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly underline?: boolean;
  readonly strikethrough?: boolean;
  readonly smallCaps?: boolean;
  readonly baselineOffset?: "BASELINE_OFFSET_UNSPECIFIED" | "NONE" | "SUPERSCRIPT" | "SUBSCRIPT";
  readonly fontSize?: Dimension;
  readonly foregroundColor?: OptionalColor;
  readonly backgroundColor?: OptionalColor;
  readonly link?: Link;
  readonly weightedFontFamily?: { readonly fontFamily?: string; readonly weight?: number };
}

/** A run of text that shares one styling. */
export interface TextRun {
  readonly content?: string;
  readonly textStyle?: TextStyle;
  readonly suggestedInsertionIds?: readonly string[];
  readonly suggestedDeletionIds?: readonly string[];
}

/** One component of a paragraph. */
export interface ParagraphElement {
  readonly startIndex?: number;
  readonly endIndex?: number;
  readonly textRun?: TextRun;
  readonly inlineObjectElement?: { readonly inlineObjectId?: string };
  readonly footnoteReference?: { readonly footnoteId?: string; readonly footnoteNumber?: string };
  readonly pageBreak?: Record<string, unknown>;
  readonly columnBreak?: Record<string, unknown>;
  readonly horizontalRule?: Record<string, unknown>;
  readonly equation?: Record<string, unknown>;
  readonly autoText?: Record<string, unknown>;
  readonly person?: Record<string, unknown>;
  readonly richLink?: Record<string, unknown>;
}

/** A paragraph, optionally part of a list. */
export interface Paragraph {
  readonly elements?: readonly ParagraphElement[];
  readonly paragraphStyle?: Record<string, unknown>;
  readonly bullet?: { readonly listId?: string; readonly nestingLevel?: number };
  readonly positionedObjectIds?: readonly string[];
}

/** A structural element of the document body. */
export interface StructuralElement {
  readonly startIndex?: number;
  readonly endIndex?: number;
  readonly paragraph?: Paragraph;
  readonly sectionBreak?: Record<string, unknown>;
  readonly table?: Record<string, unknown>;
  readonly tableOfContents?: Record<string, unknown>;
}

/** The main document body. */
export interface Body {
  readonly content?: readonly StructuralElement[];
}

/** Provides control over how write requests are executed. */
export interface WriteControl {
  readonly requiredRevisionId?: string;
  readonly targetRevisionId?: string;
}

/** A Google Docs document as returned by the API. */
export interface Document {
  readonly documentId?: string;
  readonly title?: string;
  readonly revisionId?: string;
  readonly suggestionsViewMode?: SuggestionsViewMode;
  readonly body?: Body;
  readonly documentStyle?: Record<string, unknown>;
  readonly headers?: Record<string, Record<string, unknown>>;
  readonly footers?: Record<string, Record<string, unknown>>;
  readonly footnotes?: Record<string, Record<string, unknown>>;
  readonly inlineObjects?: Record<string, Record<string, unknown>>;
  readonly lists?: Record<string, Record<string, unknown>>;
  readonly namedRanges?: Record<string, Record<string, unknown>>;
  readonly namedStyles?: Record<string, unknown>;
  readonly positionedObjects?: Record<string, Record<string, unknown>>;
  readonly suggestedDocumentStyleChanges?: Record<string, Record<string, unknown>>;
  readonly suggestedNamedStylesChanges?: Record<string, Record<string, unknown>>;
}

/**
 * Payload accepted by `documents.create`. The API only honours `title`; any
 * other field is forwarded verbatim and ignored server-side.
 */
export interface DocumentInput {
  readonly title?: string;
  readonly [field: string]: unknown;
}

/** Inserts text at the specified location. */
export interface InsertTextRequest {
  readonly text?: string;
  readonly location?: Location;
  readonly endOfSegmentLocation?: { readonly segmentId?: string };
}

/** Criteria matching a specific string of text. */
export interface SubstringMatchCriteria {
  readonly text?: string;
  readonly matchCase?: boolean;
}

/**
 * A single update to apply to a document. Every property is one member of the
 * `Request` oneof; unknown future members stay addressable through the index
 * signature and are forwarded to the API unchanged.
 */
export interface BatchUpdateRequest {
  readonly insertText?: InsertTextRequest;
  readonly deleteContentRange?: { readonly range?: Range };
  readonly replaceAllText?: {
    readonly containsText?: SubstringMatchCriteria;
    readonly replaceText?: string;
  };
  readonly createParagraphBullets?: { readonly range?: Range; readonly bulletPreset?: string };
  readonly updateTextStyle?: {
    readonly range?: Range;
    readonly textStyle?: TextStyle;
    readonly fields?: string;
  };
  readonly updateParagraphStyle?: {
    readonly range?: Range;
    readonly paragraphStyle?: Record<string, unknown>;
    readonly fields?: string;
  };
  readonly insertInlineImage?: {
    readonly uri?: string;
    readonly location?: Location;
    readonly objectSize?: Record<string, unknown>;
  };
  readonly insertTable?: {
    readonly rows?: number;
    readonly columns?: number;
    readonly location?: Location;
  };
  readonly [requestKind: string]: unknown;
}

/** Request message for `documents.batchUpdate`. */
export interface BatchUpdateDocumentRequest {
  readonly requests?: readonly BatchUpdateRequest[];
  readonly writeControl?: WriteControl;
}

/** Response message from `documents.batchUpdate`. */
export interface BatchUpdateDocumentResponse {
  readonly documentId?: string;
  readonly replies?: readonly Record<string, unknown>[];
  readonly writeControl?: WriteControl;
}

/** Constructor options for {@link GoogleDocsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** API key sent as `X-Goog-Api-Key` (and `key` query parameter). */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://docs.googleapis.com";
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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Google Docs API v1.
 *
 * @example
 * const client = new GoogleDocsClient({ accessToken: token });
 * const doc = await client.getDocument("1abc...");
 */
export class GoogleDocsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: QueryParams = {}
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
    const entries = Object.entries(query) as [string, QueryValue][];
    for (const [key, value] of entries) {
      if (value !== undefined && value !== null && value !== "") {
        const name = key === "xgafv" ? "$.xgafv" : key;
        url.searchParams.set(name, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** `POST /v1/documents` — creates a blank document with the given title. */
  async createDocument(
    document: DocumentInput = {},
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Document> {
    return this.request<Document>("POST", "/v1/documents", {}, query, document, options);
  }

  /** `GET /v1/documents/{documentId}` — gets the latest version of a document. */
  async getDocument(
    documentId: string,
    query: GetDocumentQuery = {},
    options: RequestOptions = {}
  ): Promise<Document> {
    return this.request<Document>(
      "GET",
      "/v1/documents/{documentId}",
      { documentId },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/documents/{documentId}:batchUpdate` — applies updates atomically. */
  async batchUpdateDocument(
    documentId: string,
    request: BatchUpdateDocumentRequest,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<BatchUpdateDocumentResponse> {
    return this.request<BatchUpdateDocumentResponse>(
      "POST",
      "/v1/documents/{documentId}:batchUpdate",
      { documentId },
      query,
      request,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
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

/** Convenience factory mirroring `new GoogleDocsClient(options)`. */
export function createClient(options: ClientOptions = {}): GoogleDocsClient {
  return new GoogleDocsClient(options);
}
