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

/**
 * Every operation of the OpenAPI document as one compact row:
 * `"<name> <METHOD> <path-without-/v4> <flags>"`.
 *
 * The flags select how a call's arguments are turned into a request:
 *
 * - `1` JSON request body
 * - `2` paging headers (`X-Next-Token`, `X-Limit`) and the `fieldName` filter
 * - `4` layer list headers and the layer query filters
 * - `8` download headers (`Accept`, `Range`)
 * - `16` binary response instead of JSON
 * - `32` `X-Recipient-Email` header
 * - `64` chunked upload (`Content-Range` + raw body)
 * - `128` plain query parameters
 */
const ROWS: readonly string[] = [
  "uploadBoundary POST /boundaries 1",
  "fetchBoundaries POST /boundaries/query 1",
  "fetchBoundaryById GET /boundaries/{boundaryId} 0",
  "postExport POST /exports 1",
  "fetchExportContentsById GET /exports/{exportId}/contents 24",
  "fetchExportStatusById GET /exports/{exportId}/status 0",
  "fetchFarmOrganizationByTypeAndId GET /farmOrganizations/{farmOrganizationType}/{farmOrganizationId} 0",
  "fetchFields GET /fields 2",
  "fetchAllFields GET /fields/all 2",
  "fetchFieldById GET /fields/{fieldId} 0",
  "fetchApplicationActivities GET /layers/asApplied 4",
  "fetchApplicationActivityContents GET /layers/asApplied/{activityId}/contents 24",
  "fetchHarvestActivities GET /layers/asHarvested 4",
  "fetchHarvestActivityContents GET /layers/asHarvested/{activityId}/contents 24",
  "fetchPlantingActivities GET /layers/asPlanted 4",
  "fetchPlantingActivityContents GET /layers/asPlanted/{activityId}/contents 24",
  "fetchScoutingObservations GET /layers/scoutingObservations 4",
  "fetchScoutingObservationById GET /layers/scoutingObservations/{scoutingObservationId} 0",
  "fetchScoutingObservationAttachments GET /layers/scoutingObservations/{scoutingObservationId}/attachments 2",
  "fetchScoutingObservationAttachmentContents GET /layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents 24",
  "fetchOperations GET /operations/all 128",
  "getResourceOwner GET /resourceOwners/{resourceOwnerId} 0",
  "postUpload POST /uploads 33",
  "fetchUploadStatuses POST /uploads/status/query 1",
  "chunkedUpload PUT /uploads/{uploadId} 64",
  "fetchUploadStatusById GET /uploads/{uploadId}/status 0",
];

interface Row {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly flags: number;
}

const OPERATIONS: readonly Row[] = ROWS.map((row) => {
  const [name, method, path, flags] = row.split(" ");
  return { name: name ?? "", method: method ?? "", path: `/v4${path ?? ""}`, flags: Number(flags ?? 0) };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.name,
}));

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

const U = "https://platform.climate.com";
const RS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const TD = /(?:^|[\\/])(?:\.{1,2})(?:[\\/]|$)|%2e|%2f|%5c|%252e/i;
const US = /[\\/\u0000-\u001f\u007f]/;
const HN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UK: ReadonlySet<string> = new Set<string>(["__proto__", "constructor", "prototype"]);
const CR = /[\r\n\u0000]/;
const RD = "[redacted]";
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_BYTES = 8 * 1024 * 1024;

/** Reject CRLF (and NUL) injection in any header value. */
function hv(value: string): string {
  if (CR.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
function hn(name: string): string {
  if (!HN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Replace every occurrence of a live credential with a placeholder so that
 * error messages, logs and MCP tool results can never leak a token.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join(RD);
    }
  }
  return out;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const stop = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    const onAbort = (): void => {
      stop();
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      stop();
      resolve();
    }, ms);
    if (signal) {
      if (signal.aborted) {
        stop();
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
  if (bytes.length > MAX_BYTES) {
    throw new Error(`Refusing oversized ${label} (${bytes.length} bytes)`);
  }
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let seen = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    seen += 1;
    if (seen > MAX_NODES) {
      throw new Error(`Refusing oversized ${label} (too many nodes)`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Refusing deeply nested ${label}`);
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (UK.has(key)) {
          throw new Error(`Refusing unsafe key in ${label}: ${key}`);
        }
        stack.push({ node: record[key], depth: depth + 1 });
      }
    }
  }
}

function safeSegment(key: string, value: string): string {
  if (TD.test(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Malformed path parameter: ${key}`);
  }
  if (US.test(decoded) || TD.test(decoded) || decoded === "." || decoded === "..") {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return decoded;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(safeSegment(key, hv(value)));
  });
}

function parseBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not carry a query string or fragment");
  }
  return url;
}

function limitHeader(limit: number | undefined): string | undefined {
  if (limit === undefined) {
    return undefined;
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("xLimit must be an integer between 1 and 100");
  }
  return String(limit);
}

function pagingHeaders(p: PagingParams): Record<string, string | undefined> {
  return { "X-Next-Token": p.xNextToken, "X-Limit": limitHeader(p.xLimit) };
}

interface SendOptions {
  q?: Record<string, QueryValue>;
  h?: Record<string, string | undefined>;
  j?: unknown;
  b?: BodyInit;
  s?: AbortSignal;
}

/**
 * Turn the positional arguments that follow the path parameters of one
 * operation into request options, following the flags of its table row.
 *
 * Argument order per row: path parameters, an optional JSON body, an
 * optional `BodyInit` (chunked upload only), an optional params object and
 * finally an optional `RequestOptions`.
 */
function toSend(flags: number, keys: readonly string[], args: readonly unknown[]): SendOptions {
  const opts: SendOptions = {};
  let index = keys.length;
  if (flags & 1) {
    opts.j = args[index];
    index += 1;
  }
  if (flags & 64) {
    opts.b = args[index] as BodyInit;
    index += 1;
  }
  const hasParams = (flags & (2 | 4 | 8 | 32 | 64 | 128)) !== 0;
  const params = (hasParams ? (args[index] ?? {}) : {}) as Record<string, unknown>;
  if (hasParams) {
    index += 1;
  }
  if (flags & 2) {
    const paging = params as PagingParams;
    opts.h = pagingHeaders(paging);
    opts.q = { fieldName: paging.fieldName };
  }
  if (flags & 4) {
    const layer = params as LayerListParams;
    opts.h = { Accept: layer.accept ?? "application/json", ...pagingHeaders(layer) };
    opts.q = {
      resourceOwnerId: layer.resourceOwnerId,
      occurredAfter: layer.occurredAfter,
      occurredBefore: layer.occurredBefore,
      updatedAfter: layer.updatedAfter,
    };
  }
  if (flags & 8) {
    const download = params as DownloadParams;
    opts.h = { Accept: download.accept ?? "*/*", Range: download.range };
  }
  if (flags & 128) {
    opts.q = params as Record<string, QueryValue>;
  }
  if (flags & 32) {
    opts.h = { "X-Recipient-Email": params.recipientEmail as string | undefined };
  }
  if (flags & 64) {
    opts.h = {
      "Content-Range": params.contentRange as string,
      "Content-Type": (params.contentType as string | undefined) ?? "application/octet-stream",
    };
    opts.s = params.signal as AbortSignal | undefined;
  } else {
    opts.s = (args[index] as RequestOptions | undefined)?.signal;
  }
  return opts;
}

/**
 * The typed surface of every operation method.
 *
 * The methods themselves are generated from the compact operation table, so
 * each operation costs one table row instead of one hand-written body. This
 * interface is erased at runtime and only exists so callers keep full
 * parameter and response types.
 */
export interface OrchidApi {
  /** `POST /v4/boundaries` — upload a boundary geometry. */
  uploadBoundary(body: BoundaryUpload, o?: RequestOptions): Promise<UploadedBoundaryId>;
  /** `POST /v4/boundaries/query` — retrieve boundaries in batch. */
  fetchBoundaries(body: BoundariesQuery, o?: RequestOptions): Promise<Boundaries>;
  /** `GET /v4/boundaries/{boundaryId}` — retrieve one boundary by ID. */
  fetchBoundaryById(boundaryId: string, o?: RequestOptions): Promise<Boundary>;
  /** `POST /v4/exports` — initiate a new export request. */
  postExport(body: ExportRequest, o?: RequestOptions): Promise<CreatedExport>;
  /** `GET /v4/exports/{exportId}/contents` — download the binary export contents. */
  fetchExportContentsById(
    exportId: string,
    params?: DownloadParams,
    o?: RequestOptions
  ): Promise<BinaryResponse>;
  /** `GET /v4/exports/{exportId}/status` — check the status of an export. */
  fetchExportStatusById(exportId: string, o?: RequestOptions): Promise<ExportStatus>;
  /** `GET /v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}`. */
  fetchFarmOrganizationByTypeAndId(
    farmOrganizationType: FarmOrganizationType,
    farmOrganizationId: string,
    o?: RequestOptions
  ): Promise<FarmOrganization>;
  /** `GET /v4/fields` — retrieve the list of fields. */
  fetchFields(params?: PagingParams, o?: RequestOptions): Promise<Fields>;
  /** `GET /v4/fields/all` — retrieve every field the user can access. */
  fetchAllFields(params?: PagingParams, o?: RequestOptions): Promise<Fields>;
  /** `GET /v4/fields/{fieldId}` — retrieve a specific field by ID. */
  fetchFieldById(fieldId: string, o?: RequestOptions): Promise<Field>;
  /** `GET /v4/layers/asApplied` — list application activities. */
  fetchApplicationActivities(params?: LayerListParams, o?: RequestOptions): Promise<ApplicationActivities>;
  /** `GET /v4/layers/asApplied/{activityId}/contents` — raw application activity. */
  fetchApplicationActivityContents(
    activityId: string,
    params?: DownloadParams,
    o?: RequestOptions
  ): Promise<BinaryResponse>;
  /** `GET /v4/layers/asHarvested` — list harvest activities. */
  fetchHarvestActivities(params?: LayerListParams, o?: RequestOptions): Promise<HarvestActivities>;
  /** `GET /v4/layers/asHarvested/{activityId}/contents` — raw harvest activity. */
  fetchHarvestActivityContents(
    activityId: string,
    params?: DownloadParams,
    o?: RequestOptions
  ): Promise<BinaryResponse>;
  /** `GET /v4/layers/asPlanted` — list planting activities. */
  fetchPlantingActivities(params?: LayerListParams, o?: RequestOptions): Promise<PlantingActivities>;
  /** `GET /v4/layers/asPlanted/{activityId}/contents` — raw planting activity. */
  fetchPlantingActivityContents(
    activityId: string,
    params?: DownloadParams,
    o?: RequestOptions
  ): Promise<BinaryResponse>;
  /** `GET /v4/layers/scoutingObservations` — list scouting observations. */
  fetchScoutingObservations(
    params?: Omit<LayerListParams, "resourceOwnerId" | "updatedAfter">,
    o?: RequestOptions
  ): Promise<ScoutingObservations>;
  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}`. */
  fetchScoutingObservationById(
    scoutingObservationId: string,
    o?: RequestOptions
  ): Promise<ScoutingObservation>;
  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments`. */
  fetchScoutingObservationAttachments(
    scoutingObservationId: string,
    params?: PagingParams,
    o?: RequestOptions
  ): Promise<ScoutingObservationAttachments>;
  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents`. */
  fetchScoutingObservationAttachmentContents(
    scoutingObservationId: string,
    attachmentId: string,
    params?: DownloadParams,
    o?: RequestOptions
  ): Promise<BinaryResponse>;
  /** `GET /v4/operations/all` — retrieve the operations accessible to the user. */
  fetchOperations(params?: { resourceOwnerId?: string }, o?: RequestOptions): Promise<Operations>;
  /** `GET /v4/resourceOwners/{resourceOwnerId}` — retrieve a resource owner by ID. */
  getResourceOwner(resourceOwnerId: string, o?: RequestOptions): Promise<ResourceOwner>;
  /** `POST /v4/uploads` — initiate a new upload; resolves to the upload ID. */
  postUpload(body: UploadRequest, params?: { recipientEmail?: string }, o?: RequestOptions): Promise<string>;
  /** `POST /v4/uploads/status/query` — retrieve upload statuses in batch. */
  fetchUploadStatuses(body: UploadStatusQuery, o?: RequestOptions): Promise<UploadStatuses>;
  /** `PUT /v4/uploads/{uploadId}` — send a chunk of upload data. */
  chunkedUpload(uploadId: string, data: BodyInit, params: ChunkedUploadParams): Promise<void>;
  /** `GET /v4/uploads/{uploadId}/status` — retrieve the status of an upload. */
  fetchUploadStatusById(uploadId: string, o?: RequestOptions): Promise<UploadStatus>;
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
export class OrchidClient implements OrchidApi {
  readonly baseUrl: string;
  private readonly k: string | undefined;
  private readonly a: string | undefined;
  private readonly p: TokenProvider | undefined;
  private readonly H: Readonly<Record<string, string>>;
  private readonly T: number;
  private readonly R: number;
  private readonly D: number;
  private readonly M: number;
  private readonly F: FetchLike;
  private c: string | undefined;
  private w: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const baseUrl = options.baseUrl ?? U;
    parseBaseUrl(baseUrl);
    this.baseUrl = baseUrl;
    this.k = options.apiKey;
    this.a = options.accessToken;
    this.p = options.tokenProvider;
    this.H = options.headers ?? {};
    this.T = options.timeoutMs ?? 15_000;
    this.R = options.maxRetries ?? 2;
    this.D = options.baseDelayMs ?? 50;
    this.M = options.maxDelayMs ?? 2_000;
    this.F = options.fetch ?? globalThis.fetch;
    this.install();
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const rel = path.startsWith("/") ? path : `/${path}`;
    if (
      rel.startsWith("//") ||
      rel.includes("\\") ||
      rel.includes("?") ||
      rel.includes("#") ||
      /(?:^|\/)\.\.?(?:\/|$)/.test(rel) ||
      /%2e|%2f|%5c/i.test(rel)
    ) {
      throw new Error("Unsafe request path");
    }
    const url = new URL(`${base}${rel}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin || url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UK.has(key)) {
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
    return this.c ?? this.a;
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
    if (this.w !== null) {
      return this.w;
    }
    if (!this.p) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const pending = this.p()
      .then((value) => {
        if (typeof value !== "string" || value.length === 0) {
          throw new Error("Token provider returned an empty token");
        }
        const safe = hv(value);
        this.c = safe;
        return safe;
      })
      .finally(() => {
        this.w = null;
      });
    this.w = pending;
    return pending;
  }

  /** Credentials that must never appear in an error message or log line. */
  private x(): readonly (string | undefined)[] {
    return [this.c, this.a, this.k];
  }

  /**
   * Install one generated method per operation row on this instance: it
   * interpolates the path parameters, converts the remaining arguments into
   * request options and dispatches to the JSON or binary pipeline.
   */
  private install(): void {
    const target = this as unknown as Record<string, unknown>;
    for (const op of OPERATIONS) {
      const keys = [...op.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      target[op.name] = async (...args: readonly unknown[]): Promise<unknown> => {
        const path: Record<string, string> = {};
        keys.forEach((key, index) => {
          path[key] = String(args[index]);
        });
        const full = fillPath(op.path, path);
        const opts = toSend(op.flags, keys, args);
        return op.flags & 16 ? this.b("GET", full, opts) : this.j(op.method, full, opts);
      };
    }
  }

  private async j(method: string, path: string, o: SendOptions): Promise<unknown> {
    const response = await this.s(method, path, { ...o, h: { Accept: "application/json", ...o.h } });
    const text = await response.text();
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, redactSecrets(text, this.x()));
    }
  }

  private async b(method: string, path: string, o: SendOptions): Promise<BinaryResponse> {
    const response = await this.s(method, path, o);
    return {
      status: response.status,
      contentRange: response.headers.get("Content-Range"),
      nextToken: response.headers.get("X-Next-Token"),
      body: await response.arrayBuffer(),
    };
  }

  private async s(method: string, path: string, o: SendOptions): Promise<Response> {
    const url = this.buildUrl(path, o.q);
    if (o.j !== undefined) {
      assertSafeJson(o.j, "request body");
    }
    let last: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.R; attempt += 1) {
      if (o.s?.aborted) {
        throw o.s.reason instanceof Error ? o.s.reason : new Error("Request aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.T);
      const forward = (): void => controller.abort();
      o.s?.addEventListener("abort", forward, { once: true });
      try {
        const headers = await this.h(o.h);
        let body: BodyInit | undefined = o.b;
        if (o.j !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(o.j);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.F(url, init);
        if (response.ok) {
          return response;
        }
        if (response.status === 401 && this.p !== undefined && !refreshed) {
          refreshed = true;
          await response.text();
          await this.refreshToken();
          attempt -= 1;
          continue;
        }
        if (RS.has(response.status) && attempt < this.R) {
          await response.text();
          await sleep(this.d(response, attempt), o.s);
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactSecrets(text, this.x()) === text ? parseBody(text) : RD
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (o.s?.aborted) {
          throw error;
        }
        last = error;
        if (attempt < this.R) {
          await sleep(this.D * (attempt + 1), o.s);
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed", this.x()));
      } finally {
        clearTimeout(timer);
        o.s?.removeEventListener("abort", forward);
      }
    }

    if (last instanceof Error) {
      throw new Error(redactSecrets(last.message, this.x()));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private async h(extra: Record<string, string | undefined> | undefined): Promise<Headers> {
    const headers = new Headers();
    const set = (key: string, value: string | undefined): void => {
      if (value !== undefined) {
        headers.set(hn(key), hv(value));
      }
    };
    for (const [key, value] of Object.entries(this.H)) {
      set(key, value);
    }
    set("X-Api-Key", this.k);
    let token = this.c ?? this.a;
    if (token === undefined && this.p !== undefined) {
      token = await this.refreshToken();
    }
    if (token !== undefined) {
      set("Authorization", `Bearer ${token}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      set(key, value);
    }
    return headers;
  }

  private d(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    if (raw !== null && raw.length > 0) {
      const seconds = Number(raw);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.M);
      }
      const date = Date.parse(raw);
      if (Number.isFinite(date)) {
        return Math.min(Math.max(date - Date.now(), 0), this.M);
      }
    }
    return this.D * (attempt + 1);
  }
}

/**
 * Declaration merge: the generated operation methods are installed on the
 * instance in the constructor, and this interface gives them their exact
 * parameter and response types.
 */
export interface OrchidClient extends OrchidApi {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
