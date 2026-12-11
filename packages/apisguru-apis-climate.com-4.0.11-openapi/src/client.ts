/**
 * Zero-dependency TypeScript SDK for the Climate FieldView Platform APIs
 * (`apisguru-apis-climate.com-4.0.11-openapi`).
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
  { method: "POST", path: "/v4/boundaries", operationId: "uploadBoundary" },
  { method: "POST", path: "/v4/boundaries/query", operationId: "fetchBoundaries" },
  { method: "GET", path: "/v4/boundaries/{boundaryId}", operationId: "fetchBoundaryById" },
  { method: "POST", path: "/v4/exports", operationId: "postExport" },
  { method: "GET", path: "/v4/exports/{exportId}/contents", operationId: "fetchExportContentsById" },
  { method: "GET", path: "/v4/exports/{exportId}/status", operationId: "fetchExportStatusById" },
  {
    method: "GET",
    path: "/v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}",
    operationId: "fetchFarmOrganizationByTypeAndId",
  },
  { method: "GET", path: "/v4/fields", operationId: "fetchFields" },
  { method: "GET", path: "/v4/fields/all", operationId: "fetchAllFields" },
  { method: "GET", path: "/v4/fields/{fieldId}", operationId: "fetchFieldById" },
  { method: "GET", path: "/v4/layers/asApplied", operationId: "get_/v4/layers/asApplied" },
  {
    method: "GET",
    path: "/v4/layers/asApplied/{activityId}/contents",
    operationId: "get_/v4/layers/asApplied/{activityId}/contents",
  },
  { method: "GET", path: "/v4/layers/asHarvested", operationId: "get_/v4/layers/asHarvested" },
  {
    method: "GET",
    path: "/v4/layers/asHarvested/{activityId}/contents",
    operationId: "get_/v4/layers/asHarvested/{activityId}/contents",
  },
  { method: "GET", path: "/v4/layers/asPlanted", operationId: "get_/v4/layers/asPlanted" },
  {
    method: "GET",
    path: "/v4/layers/asPlanted/{activityId}/contents",
    operationId: "get_/v4/layers/asPlanted/{activityId}/contents",
  },
  { method: "GET", path: "/v4/layers/scoutingObservations", operationId: "get_/v4/layers/scoutingObservations" },
  {
    method: "GET",
    path: "/v4/layers/scoutingObservations/{scoutingObservationId}",
    operationId: "get_/v4/layers/scoutingObservations/{scoutingObservationId}",
  },
  {
    method: "GET",
    path: "/v4/layers/scoutingObservations/{scoutingObservationId}/attachments",
    operationId: "get_/v4/layers/scoutingObservations/{scoutingObservationId}/attachments",
  },
  {
    method: "GET",
    path: "/v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents",
    operationId: "get_/v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents",
  },
  { method: "GET", path: "/v4/operations/all", operationId: "fetchOperations" },
  { method: "GET", path: "/v4/resourceOwners/{resourceOwnerId}", operationId: "getResourceOwner" },
  { method: "POST", path: "/v4/uploads", operationId: "postUpload" },
  { method: "POST", path: "/v4/uploads/status/query", operationId: "fetchUploadStatuses" },
  { method: "PUT", path: "/v4/uploads/{uploadId}", operationId: "chunkedUpload" },
  { method: "GET", path: "/v4/uploads/{uploadId}/status", operationId: "fetchUploadStatusById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Supplies a fresh OAuth2 access token; concurrent callers share one refresh. */
export type TokenProvider = () => Promise<string>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON-compatible value used by free-form payload properties. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Free-form metadata map attached to uploads. */
export interface Metadata {
  readonly [key: string]: JsonValue;
}

/** Area with units (units are always hectare). */
export interface Area {
  readonly q: number;
  readonly u: string;
}

/** GeoJSON point with float coordinates. */
export interface Point {
  readonly coordinates: readonly number[];
  readonly type: string;
}

/** GeoJSON geometry accepted by the boundary endpoints. */
export interface Geometry {
  readonly type: "Point" | "Polygon" | "MultiPolygon";
  readonly coordinates: readonly unknown[];
}

/** Boundary properties map. */
export interface BoundaryProperties {
  readonly area: Area;
  readonly centroid: Point;
}

/** Arbitrary boundary (GeoJSON feature). */
export interface Boundary {
  readonly id: string;
  readonly type: "Feature";
  readonly geometry: Geometry;
  readonly properties: BoundaryProperties;
}

/** A batch of boundary results. */
export interface Boundaries {
  readonly type: "FeatureCollection";
  readonly features: readonly Boundary[];
}

/** Request body for uploading a boundary geometry. */
export interface BoundaryUpload {
  readonly geometry: Geometry;
}

/** Request body for a batched boundary lookup. */
export interface BoundariesQuery {
  readonly ids: readonly string[];
}

/** Identifier of a successfully uploaded boundary. */
export interface UploadedBoundaryId {
  readonly id?: string;
}

/** Identifier of a newly created export. */
export interface CreatedExport {
  readonly id: string;
}

/** Export content types supported by the platform. */
export type ExportContentType =
  | "application/vnd.climate.acrsi.geojson"
  | "application/vnd.climate.harvest.geojson";

/** Client request to export data from a user. */
export interface ExportRequest {
  readonly contentType: ExportContentType;
  readonly definition?: { readonly [key: string]: JsonValue };
}

/** Current export processing statuses. */
export type ExportState = "PROCESSING" | "INVALID" | "EXPIRED" | "COMPLETED" | "NO_DATA";

/** Status of a previously requested export. */
export interface ExportStatus {
  readonly status: ExportState;
  readonly checksum?: string;
  readonly error?: string;
  readonly size?: number;
  readonly xNextToken?: string;
}

/** Type of a farm organization. */
export type FarmOrganizationType = "farm";

/** Logical representation of a farm organization. */
export interface FarmOrganization {
  readonly id: string;
  readonly name: string;
  readonly type: FarmOrganizationType;
}

/** Parent reference of a farm organization. */
export interface Parent {
  readonly id: string;
  readonly type: FarmOrganizationType;
}

/** Logical representation of a Field. */
export interface Field {
  readonly id: string;
  readonly name: string;
  readonly boundaryId: string;
  readonly resourceOwnerId: string;
  readonly parent: Parent;
}

/** A batch of field results. */
export interface Fields {
  readonly results: readonly Field[];
}

/** Logical representation of an operation. */
export interface Operation {
  readonly id: string;
  readonly name: string;
  readonly resourceOwnerId: string;
}

/** A batch of operation results. */
export interface Operations {
  readonly results: readonly Operation[];
}

/** Summary of an agronomic activity layer. */
export interface ActivitySummary {
  readonly id: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly length: number;
  readonly fieldIds: readonly string[];
}

/** A batch of activity summaries. */
export interface ActivityBatch {
  readonly results: readonly ActivitySummary[];
}

/** A batch of application activities. */
export type ApplicationActivities = ActivityBatch;

/** A batch of harvest activities. */
export type HarvestActivities = ActivityBatch;

/** A batch of planting activities. */
export type PlantingActivities = ActivityBatch;

/** Scouting tag attached to a scouting observation. */
export interface ScoutingTag {
  readonly code: string;
}

/** A scouting observation summary returned by the list endpoint. */
export interface ScoutingObservationSummary {
  readonly id: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly updatedAt: string;
}

/** A batch of scouting observations. */
export interface ScoutingObservations {
  readonly results: readonly ScoutingObservationSummary[];
}

/** Full scouting observation record. */
export interface ScoutingObservation {
  readonly id: string;
  readonly title: string;
  readonly note: string;
  readonly location: Geometry;
  readonly startTime: string;
  readonly endTime: string;
  readonly updatedAt: string;
  readonly fieldIds: readonly string[];
  readonly tags: readonly ScoutingTag[];
  readonly timespan: "PERMANENT" | "SEASONAL";
  readonly locationDisplayColor: string;
  readonly status: "ACTIVE" | "DELETED";
}

/** Attachment metadata of a scouting observation. */
export interface ScoutingObservationAttachment {
  readonly id: string;
  readonly updatedAt: string;
  readonly contentType: string;
  readonly length: number;
  readonly status: "ACTIVE" | "DELETED";
}

/** A batch of scouting observation attachments. */
export interface ScoutingObservationAttachments {
  readonly results: readonly ScoutingObservationAttachment[];
}

/** Content types accepted by the upload endpoint. */
export type UploadContentType =
  | "image/vnd.climate.thermal.geotiff"
  | "image/vnd.climate.ndvi.geotiff"
  | "image/vnd.climate.rgb.geotiff"
  | "image/vnd.climate.rgb-nir.geotiff"
  | "image/vnd.climate.rgb-cir.geotiff"
  | "image/vnd.climate.waterstress.geotiff"
  | "image/vnd.climate.elevation.geotiff"
  | "image/vnd.climate.raw.geotiff"
  | "application/vnd.climate.field.geojson"
  | "application/vnd.climate.rx.planting.shp"
  | "application/vnd.climate.prescription.zones.shp"
  | "application/vnd.climate.modus.xml"
  | "application/vnd.climate.stand-count.geojson"
  | "application/vnd.climate.weed-count.geojson"
  | "application/vnd.climate.as-applied.zip"
  | "application/vnd.climate.as-planted.zip"
  | "application/vnd.climate.as-harvested.zip";

/** Client request to upload data for a user. */
export interface UploadRequest {
  readonly contentType: UploadContentType;
  readonly md5: string;
  readonly length: number;
  readonly metadata?: Metadata;
}

/** Status of a single upload. */
export interface UploadStatus {
  readonly id: string;
  readonly status: "UPLOADING" | "INVALID" | "PENDING" | "INBOX" | "DECLINED" | "IMPORTING" | "SUCCESS";
}

/** A batch of upload statuses. */
export interface UploadStatuses {
  readonly results: readonly UploadStatus[];
}

/** Request body for a batched upload status lookup. */
export interface UploadStatusQuery {
  readonly ids: readonly string[];
}

/** Raw binary response returned by the download endpoints. */
export interface BinaryResponse {
  readonly status: number;
  readonly contentRange: string | null;
  readonly nextToken: string | null;
  readonly body: ArrayBuffer;
}

/** Logical representation of a resource owner. */
export interface ResourceOwner {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-Api-Key` header. */
  apiKey?: string;
  /** OAuth2 bearer access token sent as the `Authorization` header. */
  accessToken?: string;
  /** OAuth2 token provider; concurrent requests share a single-flight refresh. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Header paging controls shared by the list endpoints. */
export interface PagingParams {
  xNextToken?: string;
  xLimit?: number;
  fieldName?: string;
}

/** Filters accepted by the layer list endpoints. */
export interface LayerListParams {
  accept?: string;
  xNextToken?: string;
  xLimit?: number;
  resourceOwnerId?: string;
  occurredAfter?: string;
  occurredBefore?: string;
  updatedAfter?: string;
}

/** Headers accepted by the binary download endpoints. */
export interface DownloadParams {
  accept?: string;
  range?: string;
}

/** Headers required by the chunked upload endpoint. */
export interface ChunkedUploadParams {
  contentRange: string;
  contentType?: string;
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

const DEFAULT_BASE_URL = "https://platform.climate.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const DEFAULT_BINARY_ACCEPT = "*/*";
const MAX_JSON_DEPTH = 32;
const MAX_JSON_NODES = 20_000;
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const TRAVERSAL_PATTERN = /(?:^|[\\/])(?:\.{1,2})(?:[\\/]|$)|%2e|%2f|%5c|%252e/i;
const UNSAFE_SEGMENT_PATTERN = /[\\/\u0000-\u001f\u007f]/;
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const REDACTED = "[redacted]";

function containsCrlf(value: string): boolean {
  return /[\r\n\u0000]/.test(value);
}

function sanitizeHeaderValue(value: string): string {
  if (containsCrlf(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Replace every occurrence of a live credential with a placeholder so that
 * error messages, logs and MCP tool results can never leak a token.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      output = output.split(secret).join(REDACTED);
    }
  }
  return output;
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw signal.reason instanceof Error ? signal.reason : new Error("Request aborted");
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const cleanup = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    const onAbort = (): void => {
      cleanup();
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    if (signal) {
      if (signal.aborted) {
        cleanup();
        reject(new Error("Request aborted"));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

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

/**
 * Reject prototype-pollution payloads (`__proto__`, `constructor`,
 * `prototype`) and oversized / deeply nested JSON before anything is
 * serialised or merged into an object.
 */
export function assertSafeJson(value: unknown, label = "payload"): void {
  const bytes = JSON.stringify(value) ?? "";
  if (bytes.length > MAX_BODY_BYTES) {
    throw new Error(`Refusing oversized ${label} (${bytes.length} bytes)`);
  }
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    visited += 1;
    if (visited > MAX_JSON_NODES) {
      throw new Error(`Refusing oversized ${label} (too many nodes)`);
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error(`Refusing deeply nested ${label}`);
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node as Record<string, unknown>)) {
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          throw new Error(`Refusing unsafe key in ${label}: ${key}`);
        }
        stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
      }
    }
  }
}

function assertSafePathValue(rawKey: string, value: string): string {
  if (TRAVERSAL_PATTERN.test(value)) {
    throw new Error(`Unsafe path parameter: ${rawKey}`);
  }
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      throw new Error(`Malformed path parameter: ${rawKey}`);
    }
  })();
  if (UNSAFE_SEGMENT_PATTERN.test(decoded) || TRAVERSAL_PATTERN.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${rawKey}`);
  }
  if (decoded === "." || decoded === "..") {
    throw new Error(`Unsafe path parameter: ${rawKey}`);
  }
  return decoded;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const value = params[rawKey];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${rawKey}`);
    }
    return encodeURIComponent(assertSafePathValue(rawKey, sanitizeHeaderValue(value)));
  });
}

function parseBaseUrl(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    throw new Error("Base URL must not carry a query string or fragment");
  }
  return parsed;
}

interface SendOptions {
  query?: Record<string, QueryValue>;
  headers?: Record<string, string | undefined>;
  json?: unknown;
  body?: BodyInit;
  signal?: AbortSignal;
}

/**
 * Typed client for the Climate FieldView Platform APIs.
 *
 * Every request is pinned to the configured origin: path parameters are
 * validated and percent-encoded, header names and values are checked for
 * CRLF injection, JSON bodies are screened for prototype-pollution keys and
 * oversized/deeply nested payloads, and credentials are redacted from errors.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.CLIMATE_TOKEN });
 * const fields = await client.fetchFields({ xLimit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private token: string | undefined;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    parseBaseUrl(baseUrl);
    this.baseUrl = baseUrl;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (
      relative.startsWith("//") ||
      relative.includes("\\") ||
      relative.includes("?") ||
      relative.includes("#") ||
      /(?:^|\/)\.\.?(?:\/|$)/.test(relative) ||
      /%2e|%2f|%5c/i.test(relative)
    ) {
      throw new Error("Unsafe request path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin || url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new Error(`Refusing unsafe query key: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** OAuth2 token currently cached by the client (after a refresh). */
  get currentToken(): string | undefined {
    return this.token ?? this.accessToken;
  }

  /** Credentials that must never appear in an error message or log line. */
  private secrets(): readonly (string | undefined)[] {
    return [this.token, this.accessToken, this.apiKey];
  }

  /**
   * Force an OAuth2 token refresh.
   *
   * Single-flight: every concurrent caller (and every 401 retry issued while a
   * refresh is running) awaits the same in-flight promise, so a burst of
   * requests can never trigger more than one token exchange. A rejected
   * refresh clears the lock so the next call can retry, and a malformed token
   * is rejected instead of being cached.
   */
  refreshToken(): Promise<string> {
    if (this.pendingToken !== null) {
      return this.pendingToken;
    }
    if (!this.tokenProvider) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const pending = this.tokenProvider()
      .then((value) => {
        if (typeof value !== "string" || value.length === 0) {
          throw new Error("Token provider returned an empty token");
        }
        const safe = sanitizeHeaderValue(value);
        this.token = safe;
        return safe;
      })
      .finally(() => {
        this.pendingToken = null;
      });
    this.pendingToken = pending;
    return pending;
  }

  /** `POST /v4/boundaries` — upload a boundary geometry. */
  async uploadBoundary(body: BoundaryUpload, options: RequestOptions = {}): Promise<UploadedBoundaryId> {
    return this.requestJson<UploadedBoundaryId>("POST", "/v4/boundaries", {
      json: body,
      signal: options.signal,
    });
  }

  /** `POST /v4/boundaries/query` — retrieve boundaries in batch. */
  async fetchBoundaries(body: BoundariesQuery, options: RequestOptions = {}): Promise<Boundaries> {
    return this.requestJson<Boundaries>("POST", "/v4/boundaries/query", {
      json: body,
      signal: options.signal,
    });
  }

  /** `GET /v4/boundaries/{boundaryId}` — retrieve one boundary by ID. */
  async fetchBoundaryById(boundaryId: string, options: RequestOptions = {}): Promise<Boundary> {
    return this.requestJson<Boundary>("GET", fillPath("/v4/boundaries/{boundaryId}", { boundaryId }), {
      signal: options.signal,
    });
  }

  /** `POST /v4/exports` — initiate a new export request. */
  async postExport(body: ExportRequest, options: RequestOptions = {}): Promise<CreatedExport> {
    return this.requestJson<CreatedExport>("POST", "/v4/exports", { json: body, signal: options.signal });
  }

  /** `GET /v4/exports/{exportId}/contents` — download the binary export contents. */
  async fetchExportContentsById(
    exportId: string,
    params: DownloadParams = {},
    options: RequestOptions = {}
  ): Promise<BinaryResponse> {
    return this.requestBinary("GET", fillPath("/v4/exports/{exportId}/contents", { exportId }), {
      headers: { Accept: params.accept ?? DEFAULT_BINARY_ACCEPT, Range: params.range },
      signal: options.signal,
    });
  }

  /** `GET /v4/exports/{exportId}/status` — check the status of an export. */
  async fetchExportStatusById(exportId: string, options: RequestOptions = {}): Promise<ExportStatus> {
    return this.requestJson<ExportStatus>("GET", fillPath("/v4/exports/{exportId}/status", { exportId }), {
      signal: options.signal,
    });
  }

  /** `GET /v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}`. */
  async fetchFarmOrganizationByTypeAndId(
    farmOrganizationType: FarmOrganizationType,
    farmOrganizationId: string,
    options: RequestOptions = {}
  ): Promise<FarmOrganization> {
    return this.requestJson<FarmOrganization>(
      "GET",
      fillPath("/v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}", {
        farmOrganizationType,
        farmOrganizationId,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /v4/fields` — retrieve the list of fields. */
  async fetchFields(params: PagingParams = {}, options: RequestOptions = {}): Promise<Fields> {
    return this.requestJson<Fields>("GET", "/v4/fields", {
      query: { fieldName: params.fieldName },
      headers: { "X-Next-Token": params.xNextToken, "X-Limit": this.limitHeader(params.xLimit) },
      signal: options.signal,
    });
  }

  /** `GET /v4/fields/all` — retrieve every field the user can access. */
  async fetchAllFields(params: PagingParams = {}, options: RequestOptions = {}): Promise<Fields> {
    return this.requestJson<Fields>("GET", "/v4/fields/all", {
      query: { fieldName: params.fieldName },
      headers: { "X-Next-Token": params.xNextToken, "X-Limit": this.limitHeader(params.xLimit) },
      signal: options.signal,
    });
  }

  /** `GET /v4/fields/{fieldId}` — retrieve a specific field by ID. */
  async fetchFieldById(fieldId: string, options: RequestOptions = {}): Promise<Field> {
    return this.requestJson<Field>("GET", fillPath("/v4/fields/{fieldId}", { fieldId }), {
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/asApplied` — list application activities. */
  async fetchApplicationActivities(
    params: LayerListParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationActivities> {
    return this.requestJson<ApplicationActivities>("GET", "/v4/layers/asApplied", {
      headers: this.layerHeaders(params),
      query: this.layerQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/asApplied/{activityId}/contents` — raw application activity. */
  async fetchApplicationActivityContents(
    activityId: string,
    params: DownloadParams = {},
    options: RequestOptions = {}
  ): Promise<BinaryResponse> {
    return this.requestBinary("GET", fillPath("/v4/layers/asApplied/{activityId}/contents", { activityId }), {
      headers: { Accept: params.accept ?? DEFAULT_BINARY_ACCEPT, Range: params.range },
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/asHarvested` — list harvest activities. */
  async fetchHarvestActivities(
    params: LayerListParams = {},
    options: RequestOptions = {}
  ): Promise<HarvestActivities> {
    return this.requestJson<HarvestActivities>("GET", "/v4/layers/asHarvested", {
      headers: this.layerHeaders(params),
      query: this.layerQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/asHarvested/{activityId}/contents` — raw harvest activity. */
  async fetchHarvestActivityContents(
    activityId: string,
    params: DownloadParams = {},
    options: RequestOptions = {}
  ): Promise<BinaryResponse> {
    return this.requestBinary("GET", fillPath("/v4/layers/asHarvested/{activityId}/contents", { activityId }), {
      headers: { Accept: params.accept ?? DEFAULT_BINARY_ACCEPT, Range: params.range },
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/asPlanted` — list planting activities. */
  async fetchPlantingActivities(
    params: LayerListParams = {},
    options: RequestOptions = {}
  ): Promise<PlantingActivities> {
    return this.requestJson<PlantingActivities>("GET", "/v4/layers/asPlanted", {
      headers: this.layerHeaders(params),
      query: this.layerQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/asPlanted/{activityId}/contents` — raw planting activity. */
  async fetchPlantingActivityContents(
    activityId: string,
    params: DownloadParams = {},
    options: RequestOptions = {}
  ): Promise<BinaryResponse> {
    return this.requestBinary("GET", fillPath("/v4/layers/asPlanted/{activityId}/contents", { activityId }), {
      headers: { Accept: params.accept ?? DEFAULT_BINARY_ACCEPT, Range: params.range },
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/scoutingObservations` — list scouting observations. */
  async fetchScoutingObservations(
    params: Omit<LayerListParams, "resourceOwnerId" | "updatedAfter"> = {},
    options: RequestOptions = {}
  ): Promise<ScoutingObservations> {
    return this.requestJson<ScoutingObservations>("GET", "/v4/layers/scoutingObservations", {
      headers: { "X-Next-Token": params.xNextToken, "X-Limit": this.limitHeader(params.xLimit) },
      query: { occurredAfter: params.occurredAfter, occurredBefore: params.occurredBefore },
      signal: options.signal,
    });
  }

  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}`. */
  async fetchScoutingObservationById(
    scoutingObservationId: string,
    options: RequestOptions = {}
  ): Promise<ScoutingObservation> {
    return this.requestJson<ScoutingObservation>(
      "GET",
      fillPath("/v4/layers/scoutingObservations/{scoutingObservationId}", { scoutingObservationId }),
      { signal: options.signal }
    );
  }

  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments`. */
  async fetchScoutingObservationAttachments(
    scoutingObservationId: string,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<ScoutingObservationAttachments> {
    return this.requestJson<ScoutingObservationAttachments>(
      "GET",
      fillPath("/v4/layers/scoutingObservations/{scoutingObservationId}/attachments", { scoutingObservationId }),
      {
        headers: { "X-Next-Token": params.xNextToken, "X-Limit": this.limitHeader(params.xLimit) },
        signal: options.signal,
      }
    );
  }

  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents`. */
  async fetchScoutingObservationAttachmentContents(
    scoutingObservationId: string,
    attachmentId: string,
    params: DownloadParams = {},
    options: RequestOptions = {}
  ): Promise<BinaryResponse> {
    return this.requestBinary(
      "GET",
      fillPath(
        "/v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents",
        { scoutingObservationId, attachmentId }
      ),
      {
        headers: { Accept: params.accept ?? DEFAULT_BINARY_ACCEPT, Range: params.range },
        signal: options.signal,
      }
    );
  }

  /** `GET /v4/operations/all` — retrieve the operations accessible to the user. */
  async fetchOperations(
    params: { resourceOwnerId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operations> {
    return this.requestJson<Operations>("GET", "/v4/operations/all", {
      query: { resourceOwnerId: params.resourceOwnerId },
      signal: options.signal,
    });
  }

  /** `GET /v4/resourceOwners/{resourceOwnerId}` — retrieve a resource owner by ID. */
  async getResourceOwner(resourceOwnerId: string, options: RequestOptions = {}): Promise<ResourceOwner> {
    return this.requestJson<ResourceOwner>(
      "GET",
      fillPath("/v4/resourceOwners/{resourceOwnerId}", { resourceOwnerId }),
      { signal: options.signal }
    );
  }

  /** `POST /v4/uploads` — initiate a new upload; resolves to the upload ID. */
  async postUpload(
    body: UploadRequest,
    params: { recipientEmail?: string } = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.requestJson<string>("POST", "/v4/uploads", {
      json: body,
      headers: { "X-Recipient-Email": params.recipientEmail },
      signal: options.signal,
    });
  }

  /** `POST /v4/uploads/status/query` — retrieve upload statuses in batch. */
  async fetchUploadStatuses(body: UploadStatusQuery, options: RequestOptions = {}): Promise<UploadStatuses> {
    return this.requestJson<UploadStatuses>("POST", "/v4/uploads/status/query", {
      json: body,
      signal: options.signal,
    });
  }

  /** `PUT /v4/uploads/{uploadId}` — send a chunk of upload data. */
  async chunkedUpload(uploadId: string, data: BodyInit, params: ChunkedUploadParams): Promise<void> {
    await this.send("PUT", fillPath("/v4/uploads/{uploadId}", { uploadId }), {
      headers: {
        "Content-Range": params.contentRange,
        "Content-Type": params.contentType ?? "application/octet-stream",
      },
      body: data,
      signal: params.signal,
    });
  }

  /** `GET /v4/uploads/{uploadId}/status` — retrieve the status of an upload. */
  async fetchUploadStatusById(uploadId: string, options: RequestOptions = {}): Promise<UploadStatus> {
    return this.requestJson<UploadStatus>("GET", fillPath("/v4/uploads/{uploadId}/status", { uploadId }), {
      signal: options.signal,
    });
  }

  private limitHeader(limit: number | undefined): string | undefined {
    if (limit === undefined) {
      return undefined;
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error("xLimit must be an integer between 1 and 100");
    }
    return String(limit);
  }

  private layerHeaders(params: LayerListParams): Record<string, string | undefined> {
    return {
      Accept: params.accept ?? "application/json",
      "X-Next-Token": params.xNextToken,
      "X-Limit": this.limitHeader(params.xLimit),
    };
  }

  private layerQuery(params: LayerListParams): Record<string, QueryValue> {
    return {
      resourceOwnerId: params.resourceOwnerId,
      occurredAfter: params.occurredAfter,
      occurredBefore: params.occurredBefore,
      updatedAfter: params.updatedAfter,
    };
  }

  private async requestJson<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const response = await this.send(method, path, {
      ...options,
      headers: { Accept: "application/json", ...(options.headers ?? {}) },
    });
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, redactSecrets(text, this.secrets()));
    }
  }

  private async requestBinary(method: string, path: string, options: SendOptions): Promise<BinaryResponse> {
    const response = await this.send(method, path, options);
    const body = await response.arrayBuffer();
    return {
      status: response.status,
      contentRange: response.headers.get("Content-Range"),
      nextToken: response.headers.get("X-Next-Token"),
      body,
    };
  }

  private async send(method: string, path: string, options: SendOptions): Promise<Response> {
    const url = this.buildUrl(path, options.query);
    if (options.json !== undefined) {
      assertSafeJson(options.json, "request body");
    }
    let lastError: unknown = null;
    let attemptedRefresh = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      throwIfAborted(options.signal);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.buildHeaders(options.headers);
        let body: BodyInit | undefined = options.body;
        if (options.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.json);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && !attemptedRefresh) {
          attemptedRefresh = true;
          await response.text();
          await this.refreshToken();
          attempt -= 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await response.text();
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactSecrets(text, this.secrets()) === text ? parseBody(text) : REDACTED
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed", this.secrets()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, this.secrets()));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private async buildHeaders(extra: Record<string, string | undefined> | undefined): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
    }
    let token = this.token ?? this.accessToken;
    if (token === undefined && this.tokenProvider !== undefined) {
      token = await this.refreshToken();
    }
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      if (value !== undefined) {
        headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
      }
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    if (raw !== null && raw.length > 0) {
      const seconds = Number(raw);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.maxDelayMs);
      }
      const date = Date.parse(raw);
      if (Number.isFinite(date)) {
        return Math.min(Math.max(date - Date.now(), 0), this.maxDelayMs);
      }
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
