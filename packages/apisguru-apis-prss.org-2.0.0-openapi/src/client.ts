/**
 * Zero-dependency TypeScript SDK for the ContentDepot API
 * (`apisguru-apis-prss.org-2.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Authentication is OAuth 2.0 (`cd_oauth2`); pass a bearer token via `token`.
 */
import {
  assertSafeQuery,
  assertSafeUrl,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  toJsonBody,
  toSafeError,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v2/broadcastservices", operationId: "get_broadcastservices" },
  { method: "GET", path: "/api/v2/broadcastservices/{id}", operationId: "get_broadcastservices_id" },
  { method: "POST", path: "/api/v2/cddrive/files/content", operationId: "post_cddrive_files_content" },
  { method: "DELETE", path: "/api/v2/cddrive/files/{file-id}", operationId: "delete_cddrive_files_fileId" },
  { method: "GET", path: "/api/v2/cddrive/files/{file-id}", operationId: "get_cddrive_files_fileId" },
  { method: "GET", path: "/api/v2/cddrive/files/{file-id}/content", operationId: "get_cddrive_files_fileId_content" },
  { method: "POST", path: "/api/v2/cddrive/folders", operationId: "post_cddrive_folders" },
  { method: "DELETE", path: "/api/v2/cddrive/folders/{folder-id}", operationId: "delete_cddrive_folders_folderId" },
  { method: "GET", path: "/api/v2/cddrive/folders/{folder-id}", operationId: "get_cddrive_folders_folderId" },
  { method: "GET", path: "/api/v2/cddrive/folders/{folder-id}/items", operationId: "get_cddrive_folders_folderId_items" },
  { method: "GET", path: "/api/v2/episodes", operationId: "get_episodes" },
  { method: "GET", path: "/api/v2/episodes/{id}", operationId: "get_episodes_id" },
  { method: "POST", path: "/api/v2/metapub/program-information/batch", operationId: "post_metapub_programInformation_batch" },
  { method: "GET", path: "/api/v2/metapub/program-information/batch/{batch-id}", operationId: "get_metapub_programInformation_batch_batchId" },
  { method: "GET", path: "/api/v2/pieces", operationId: "get_pieces" },
  { method: "POST", path: "/api/v2/pieces", operationId: "post_pieces" },
  { method: "DELETE", path: "/api/v2/pieces/{id}", operationId: "delete_pieces_id" },
  { method: "GET", path: "/api/v2/pieces/{id}", operationId: "get_pieces_id" },
  { method: "GET", path: "/api/v2/programs/search", operationId: "get_programs_search" },
  { method: "GET", path: "/api/v2/programs/{id}", operationId: "get_programs_id" },
  { method: "GET", path: "/api/v2/segments", operationId: "get_segments" },
  { method: "POST", path: "/api/v2/segments", operationId: "post_segments" },
  { method: "DELETE", path: "/api/v2/segments/{id}", operationId: "delete_segments_id" },
  { method: "GET", path: "/api/v2/segments/{id}", operationId: "get_segments_id" },
  { method: "GET", path: "/api/v2/segments/{id}/content", operationId: "get_segments_id_content" },
  { method: "GET", path: "/api/v2/spotinsertions", operationId: "get_spotinsertions" },
  { method: "POST", path: "/api/v2/spotinsertions", operationId: "post_spotinsertions" },
  { method: "DELETE", path: "/api/v2/spotinsertions/{id}", operationId: "delete_spotinsertions_id" },
  { method: "GET", path: "/api/v2/spotinsertions/{id}", operationId: "get_spotinsertions_id" },
  { method: "GET", path: "/api/v2/spots", operationId: "get_spots" },
  { method: "POST", path: "/api/v2/spots", operationId: "post_spots" },
  { method: "DELETE", path: "/api/v2/spots/{id}", operationId: "delete_spots_id" },
  { method: "GET", path: "/api/v2/spots/{id}", operationId: "get_spots_id" },
  { method: "GET", path: "/radiodns/spi/3.1/GI.xml", operationId: "get_radiodns_spi_31_GI_xml" },
  { method: "GET", path: "/radiodns/spi/3.1/SI.xml", operationId: "get_radiodns_spi_31_SI_xml" },
  { method: "GET", path: "/radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml", operationId: "get_radiodns_spi_31_id_fqdn_sid_date_PI_xml" }
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by the OpenAPI placeholder name. */
export type PathParams = Record<string, string | number>;

/** Standard error body (`Error` schema) returned by the API. */
export interface ApiProblem {
  readonly title?: string;
  readonly detail?: string;
  readonly status?: number;
}

/** Broadcast service that can subscribe to content for multiple destinations. */
export interface BroadcastService {
  readonly id: number;
  readonly name: string;
  readonly description?: string;
  readonly createdDate: string;
  readonly lastModifiedDate: string;
}

/** A file in the CD Drive. */
export interface CDDriveFile {
  readonly id: number;
  readonly name: string;
  readonly parentId: number;
  readonly size?: number;
  readonly createdDate: string;
  readonly lastModifiedDate: string;
}

/** A folder in the CD Drive. */
export interface CDDriveFolder {
  readonly id: number;
  readonly name: string;
  readonly parentId: number;
  readonly createdDate: string;
  readonly lastModifiedDate: string;
}

/** Generic CD Drive item reference. */
export interface CDDriveItem {
  readonly id: number;
  readonly name: string;
  readonly type: "file" | "folder";
}

/** Paged listing of a CD Drive folder. */
export interface CDDriveItemsPage {
  readonly entries?: readonly CDDriveItem[];
  readonly limit?: number;
  readonly offset?: number;
  readonly totalCount?: number;
}

/** Episode (program instance) with an air window. */
export interface Episode {
  readonly id?: number;
  readonly title: string;
  readonly programId: number;
  readonly beginAirDate: string;
  readonly endAirDate: string;
  readonly beginTransmissionDate?: string;
  readonly endTransmissionDate?: string;
  readonly customerId?: number;
  readonly createdDate?: string;
  readonly lastModifiedDate?: string;
}

/** EPG batch operation. */
export interface ProgramInformationBatch {
  readonly id: number;
  readonly status: "queued" | "processing" | "failed" | "successful";
  readonly format: "radiodns";
  readonly createdDate: string;
  readonly finishedDate?: string;
  readonly message?: string;
  readonly name?: string;
  readonly uri?: string;
  readonly program?: { readonly title: string; readonly airDate: string };
}

/** Piece metadata (story, song, report...). */
export interface Piece {
  readonly id?: number;
  readonly episodeId: number;
  readonly title?: string;
  readonly description?: string;
  readonly fullDescription?: string;
  readonly contributor?: string;
  readonly relativeStartTime: number;
  readonly relativeEndTime: number;
  readonly segmentNumber?: number;
  readonly imageCdDriveUri?: string;
  readonly imageFileName?: string;
  readonly imageFileSize?: number;
  readonly imageOriginalFileName?: string;
  readonly createdDate?: string;
  readonly lastModifiedDate?: string;
}

/** Program that stations can subscribe to. */
export interface Program {
  readonly id?: number;
  readonly title: string;
  readonly customerId?: number;
  readonly createdDate?: string;
  readonly lastModifiedDate?: string;
}

/** Audio segment in an episode. */
export interface Segment {
  readonly id?: number;
  readonly episodeId: number;
  readonly segmentNumber: number;
  readonly inCue?: string;
  readonly outCue?: string;
  readonly channels?: number;
  readonly fileName?: string;
  readonly fileSize?: number;
  readonly length?: number;
  readonly originalFileName?: string;
  readonly createdDate?: string;
  readonly lastModifiedDate?: string;
}

/** Audio spot for insertion. */
export interface Spot {
  readonly id?: number;
  readonly name?: string;
  readonly notes?: string;
  readonly duration?: number;
  readonly fileName?: string;
  readonly fileSize?: number;
  readonly originalFileName?: string;
  readonly createdDate?: string;
  readonly lastModifiedDate?: string;
  readonly lastUploadedDate?: string;
}

/** Spot insertion played when a cue is received. */
export interface SpotInsertion {
  readonly id?: number;
  readonly programId: number;
  readonly broadcastServiceId: number;
  readonly cue: string;
  readonly duration: number;
  readonly spots: readonly number[];
  readonly startDate: string;
  readonly endDate: string;
  readonly customerId?: number;
  readonly createdDate?: string;
}

/** Paging options shared by list endpoints. */
export interface PageParams {
  pageStart?: number;
  pageSize?: number;
  orderById?: "asc" | "desc";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://contentdepot.prss.org`. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  /** One-off headers merged over the client headers for this call only. */
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://contentdepot.prss.org";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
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
 * Typed client for the ContentDepot API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.CD_TOKEN });
 * const program = await client.getProgram(42);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Origin every request is pinned to (SSRF allow-list). */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /**
   * Build an absolute URL for a known endpoint path.
   *
   * Path parameters are encoded segment by segment and traversal sequences are
   * refused; query names/values are validated; the final URL must keep the
   * configured origin.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>, params?: PathParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expectedOrigin = new URL(base).origin;
    let relative = path.startsWith("/") ? path : `/${path}`;
    for (const [key, value] of Object.entries(params ?? {})) {
      relative = relative.split(`{${key}}`).join(sanitizePathParam(key, value));
    }
    if (/[{}]/.test(relative)) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    if (relative.includes("..") || relative.includes("\\") || relative.includes("%2e") || relative.includes("%2E")) {
      throw new Error(`Rejected path traversal sequence in ${path}`);
    }
    const url = assertSafeUrl(new URL(`${base}${relative}`), expectedOrigin);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQuery(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Low-level request helper used by every typed method. */
  async request<T>(
    method: string,
    path: string,
    query?: Record<string, QueryValue>,
    params?: PathParams,
    body?: BodyInit | null,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query, params);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json, application/xml, application/octet-stream");
        if (body !== undefined && body !== null && !(body instanceof FormData) && !(body instanceof URLSearchParams)) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: body ?? null, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.headers.get("Content-Type") ?? "");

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
        throw toSafeError(error, this.token);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw toSafeError(lastError, this.token);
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

  // --- Broadcast Services -------------------------------------------------

  /** `GET /api/v2/broadcastservices` */
  async listBroadcastServices(params: PageParams = {}, options: RequestOptions = {}): Promise<BroadcastService[]> {
    return this.request<BroadcastService[]>(
      "GET",
      "/api/v2/broadcastservices",
      { pageStart: params.pageStart, pageSize: params.pageSize, orderById: params.orderById },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /api/v2/broadcastservices/{id}` */
  async getBroadcastService(id: number, options: RequestOptions = {}): Promise<BroadcastService> {
    return this.request<BroadcastService>("GET", "/api/v2/broadcastservices/{id}", undefined, { id }, undefined, options);
  }

  // --- CD Drive -----------------------------------------------------------

  /** `POST /api/v2/cddrive/files/content` */
  async uploadFile(form: FormData, params: { contentMd5?: string } = {}, options: RequestOptions = {}): Promise<CDDriveFile> {
    const headers = params.contentMd5 === undefined ? undefined : { "Content-MD5": params.contentMd5 };
    const merged = { ...options, headers: { ...options.headers, ...headers } };
    return this.request<CDDriveFile>("POST", "/api/v2/cddrive/files/content", undefined, undefined, form, merged);
  }

  /** `DELETE /api/v2/cddrive/files/{file-id}` */
  async deleteFile(fileId: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/cddrive/files/{file-id}", undefined, { "file-id": fileId }, undefined, options);
  }

  /** `GET /api/v2/cddrive/files/{file-id}` */
  async getFile(fileId: number, options: RequestOptions = {}): Promise<CDDriveFile> {
    return this.request<CDDriveFile>("GET", "/api/v2/cddrive/files/{file-id}", undefined, { "file-id": fileId }, undefined, options);
  }

  /** `GET /api/v2/cddrive/files/{file-id}/content` */
  async downloadFile(fileId: number, params: { range?: string } = {}, options: RequestOptions = {}): Promise<string> {
    const headers = params.range === undefined ? undefined : { Range: params.range };
    return this.request<string>("GET", "/api/v2/cddrive/files/{file-id}/content", undefined, { "file-id": fileId }, undefined, {
      ...options,
      headers: { ...options.headers, ...headers },
    });
  }

  /** `POST /api/v2/cddrive/folders` */
  async createFolder(body: { name: string; parentId?: number }, options: RequestOptions = {}): Promise<CDDriveFolder> {
    const form = new URLSearchParams();
    form.set("name", body.name);
    if (body.parentId !== undefined) {
      form.set("parent-id", String(body.parentId));
    }
    return this.request<CDDriveFolder>("POST", "/api/v2/cddrive/folders", undefined, undefined, form, options);
  }

  /** `DELETE /api/v2/cddrive/folders/{folder-id}` */
  async deleteFolder(folderId: number, params: { recursive?: boolean } = {}, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/api/v2/cddrive/folders/{folder-id}",
      { recursive: params.recursive },
      { "folder-id": folderId },
      undefined,
      options
    );
  }

  /** `GET /api/v2/cddrive/folders/{folder-id}` */
  async getFolder(folderId: number, options: RequestOptions = {}): Promise<CDDriveFolder> {
    return this.request<CDDriveFolder>("GET", "/api/v2/cddrive/folders/{folder-id}", undefined, { "folder-id": folderId }, undefined, options);
  }

  /** `GET /api/v2/cddrive/folders/{folder-id}/items` */
  async listFolderItems(
    folderId: number,
    params: { offset?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<CDDriveItemsPage> {
    return this.request<CDDriveItemsPage>(
      "GET",
      "/api/v2/cddrive/folders/{folder-id}/items",
      { offset: params.offset, limit: params.limit },
      { "folder-id": folderId },
      undefined,
      options
    );
  }

  // --- Episodes -----------------------------------------------------------

  /** `GET /api/v2/episodes` */
  async listEpisodes(
    params: PageParams & { id?: number; programId: number; beginAirDateAfter?: string; endAirDateBefore?: string },
    options: RequestOptions = {}
  ): Promise<Episode[]> {
    return this.request<Episode[]>(
      "GET",
      "/api/v2/episodes",
      {
        id: params.id,
        beginAirDateAfter: params.beginAirDateAfter,
        endAirDateBefore: params.endAirDateBefore,
        programId: params.programId,
        pageStart: params.pageStart,
        pageSize: params.pageSize,
        orderById: params.orderById,
      },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /api/v2/episodes/{id}` */
  async getEpisode(id: number, options: RequestOptions = {}): Promise<Episode> {
    return this.request<Episode>("GET", "/api/v2/episodes/{id}", undefined, { id }, undefined, options);
  }

  // --- MetaPub ------------------------------------------------------------

  /** `POST /api/v2/metapub/program-information/batch` */
  async createProgramInformationBatch(
    body: { uri: string; format: "radiodns"; name?: string; program?: { title: string; airDate: string } },
    options: RequestOptions = {}
  ): Promise<ProgramInformationBatch> {
    return this.request<ProgramInformationBatch>(
      "POST",
      "/api/v2/metapub/program-information/batch",
      undefined,
      undefined,
      toJsonBody(body),
      options
    );
  }

  /** `GET /api/v2/metapub/program-information/batch/{batch-id}` */
  async getProgramInformationBatch(batchId: number, options: RequestOptions = {}): Promise<ProgramInformationBatch> {
    return this.request<ProgramInformationBatch>(
      "GET",
      "/api/v2/metapub/program-information/batch/{batch-id}",
      undefined,
      { "batch-id": batchId },
      undefined,
      options
    );
  }

  // --- Pieces -------------------------------------------------------------

  /** `GET /api/v2/pieces` */
  async listPieces(params: { episodeId: number }, options: RequestOptions = {}): Promise<Piece[]> {
    return this.request<Piece[]>("GET", "/api/v2/pieces", { episodeId: params.episodeId }, undefined, undefined, options);
  }

  /** `POST /api/v2/pieces` */
  async createPiece(body: Piece, options: RequestOptions = {}): Promise<Piece> {
    return this.request<Piece>("POST", "/api/v2/pieces", undefined, undefined, toJsonBody(body), options);
  }

  /** `DELETE /api/v2/pieces/{id}` */
  async deletePiece(id: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/pieces/{id}", undefined, { id }, undefined, options);
  }

  /** `GET /api/v2/pieces/{id}` */
  async getPiece(id: number, options: RequestOptions = {}): Promise<Piece> {
    return this.request<Piece>("GET", "/api/v2/pieces/{id}", undefined, { id }, undefined, options);
  }

  // --- Programs -----------------------------------------------------------

  /** `GET /api/v2/programs/search` */
  async searchPrograms(params: PageParams & { keywords?: string } = {}, options: RequestOptions = {}): Promise<Program[]> {
    return this.request<Program[]>(
      "GET",
      "/api/v2/programs/search",
      { keywords: params.keywords, pageStart: params.pageStart, pageSize: params.pageSize },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /api/v2/programs/{id}` */
  async getProgram(id: number, options: RequestOptions = {}): Promise<Program> {
    return this.request<Program>("GET", "/api/v2/programs/{id}", undefined, { id }, undefined, options);
  }

  // --- Segments -----------------------------------------------------------

  /** `GET /api/v2/segments` */
  async listSegments(
    params: PageParams & { episodeId: number; segmentNumber?: number },
    options: RequestOptions = {}
  ): Promise<Segment[]> {
    return this.request<Segment[]>(
      "GET",
      "/api/v2/segments",
      {
        episodeId: params.episodeId,
        segmentNumber: params.segmentNumber,
        pageStart: params.pageStart,
        pageSize: params.pageSize,
        orderById: params.orderById,
      },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /api/v2/segments` */
  async createSegment(
    body: { episodeId: number; segmentNumber: number; cdDriveUri: string; inCue?: string; outCue?: string },
    options: RequestOptions = {}
  ): Promise<Segment> {
    const form = new URLSearchParams();
    form.set("episodeId", String(body.episodeId));
    form.set("segmentNumber", String(body.segmentNumber));
    form.set("cdDriveUri", body.cdDriveUri);
    if (body.inCue !== undefined) {
      form.set("inCue", body.inCue);
    }
    if (body.outCue !== undefined) {
      form.set("outCue", body.outCue);
    }
    return this.request<Segment>("POST", "/api/v2/segments", undefined, undefined, form, options);
  }

  /** `DELETE /api/v2/segments/{id}` */
  async deleteSegment(id: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/segments/{id}", undefined, { id }, undefined, options);
  }

  /** `GET /api/v2/segments/{id}` */
  async getSegment(id: number, options: RequestOptions = {}): Promise<Segment> {
    return this.request<Segment>("GET", "/api/v2/segments/{id}", undefined, { id }, undefined, options);
  }

  /** `GET /api/v2/segments/{id}/content` */
  async getSegmentContent(id: number, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/api/v2/segments/{id}/content", undefined, { id }, undefined, options);
  }

  // --- Spot Insertions ----------------------------------------------------

  /** `GET /api/v2/spotinsertions` */
  async listSpotInsertions(params: PageParams = {}, options: RequestOptions = {}): Promise<SpotInsertion[]> {
    return this.request<SpotInsertion[]>(
      "GET",
      "/api/v2/spotinsertions",
      { pageStart: params.pageStart, pageSize: params.pageSize, orderById: params.orderById },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /api/v2/spotinsertions` */
  async createSpotInsertion(body: SpotInsertion, options: RequestOptions = {}): Promise<SpotInsertion> {
    return this.request<SpotInsertion>("POST", "/api/v2/spotinsertions", undefined, undefined, toJsonBody(body), options);
  }

  /** `DELETE /api/v2/spotinsertions/{id}` */
  async deleteSpotInsertion(id: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/spotinsertions/{id}", undefined, { id }, undefined, options);
  }

  /** `GET /api/v2/spotinsertions/{id}` */
  async getSpotInsertion(id: number, options: RequestOptions = {}): Promise<SpotInsertion> {
    return this.request<SpotInsertion>("GET", "/api/v2/spotinsertions/{id}", undefined, { id }, undefined, options);
  }

  // --- Spots --------------------------------------------------------------

  /** `GET /api/v2/spots` */
  async listSpots(params: PageParams = {}, options: RequestOptions = {}): Promise<Spot[]> {
    return this.request<Spot[]>(
      "GET",
      "/api/v2/spots",
      { pageStart: params.pageStart, pageSize: params.pageSize, orderById: params.orderById },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /api/v2/spots` */
  async createSpot(body: { cdDriveUri: string; name: string; notes: string }, options: RequestOptions = {}): Promise<Spot> {
    const form = new URLSearchParams();
    form.set("cdDriveUri", body.cdDriveUri);
    form.set("name", body.name);
    form.set("notes", body.notes);
    return this.request<Spot>("POST", "/api/v2/spots", undefined, undefined, form, options);
  }

  /** `DELETE /api/v2/spots/{id}` */
  async deleteSpot(id: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/spots/{id}", undefined, { id }, undefined, options);
  }

  /** `GET /api/v2/spots/{id}` */
  async getSpot(id: number, options: RequestOptions = {}): Promise<Spot> {
    return this.request<Spot>("GET", "/api/v2/spots/{id}", undefined, { id }, undefined, options);
  }

  // --- RadioDNS -----------------------------------------------------------

  /** `GET /radiodns/spi/3.1/GI.xml` */
  async getGroupInformation(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/radiodns/spi/3.1/GI.xml", undefined, undefined, undefined, options);
  }

  /** `GET /radiodns/spi/3.1/SI.xml` */
  async getServiceInformation(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/radiodns/spi/3.1/SI.xml", undefined, undefined, undefined, options);
  }

  /** `GET /radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml` */
  async getProgramInformation(
    params: { fqdn: string; sid: string; date: string; apiKey?: string },
    options: RequestOptions = {}
  ): Promise<string> {
    const headers = params.apiKey === undefined ? undefined : { "x-radiodnsspi-api-key": params.apiKey };
    return this.request<string>(
      "GET",
      "/radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml",
      undefined,
      { fqdn: params.fqdn, sid: params.sid, date: params.date },
      undefined,
      { ...options, headers: { ...options.headers, ...headers } }
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
