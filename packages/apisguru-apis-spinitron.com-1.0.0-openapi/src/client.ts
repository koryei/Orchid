/**
 * Zero-dependency TypeScript SDK for the Spinitron v2 API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Link {
  href?: string;
}

export interface Pagination {
  currentPage?: number;
  pageCount?: number;
  perPage?: number;
  totalCount?: number;
}

export interface BaseIndexResponse {
  _links?: { self?: Link };
  _meta?: Pagination;
}

export interface ApiErrorBody {
  code?: number;
  message?: string;
  name?: string;
  status?: number;
  type?: string;
}

export interface ValidationError {
  field?: string;
  message?: string;
}

export interface Persona {
  _links?: { self?: Link; shows?: Link[] };
  bio?: string;
  email?: string;
  id?: number;
  image?: string;
  name?: string;
  since?: number;
  website?: string;
}

export interface Playlist {
  _links?: { persona?: Link; self?: Link; show?: Link; spins?: Link };
  automation?: boolean;
  category?: string;
  description?: string;
  duration?: number;
  end?: string;
  episode_description?: string;
  episode_name?: string;
  hide_dj?: boolean;
  id?: number;
  image?: string;
  persona_id?: number;
  show_id?: number;
  since?: number;
  start?: string;
  timezone?: string;
  title?: string;
  url?: string;
}

export interface Show {
  _links?: { personas?: Link[]; playlists?: Link; self?: Link };
  category?: string;
  description?: string;
  duration?: number;
  end?: string;
  hide_dj?: boolean;
  id?: number;
  image?: string;
  one_off?: boolean;
  since?: number;
  start?: string;
  timezone?: string;
  title?: string;
  url?: string;
}

export interface Spin {
  _links?: { playlist?: Link; self?: Link };
  artist?: string;
  "artist-custom"?: string;
  "catalog-number"?: string;
  classical?: boolean;
  composer?: string;
  conductor?: string;
  duration?: number;
  end?: string;
  ensemble?: string;
  genre?: string;
  id?: number;
  image?: string;
  isrc?: string;
  iswc?: string;
  label?: string;
  "label-custom"?: string;
  local?: boolean;
  medium?: string;
  new?: boolean;
  note?: string;
  performers?: string;
  playlist_id?: number;
  release?: string;
  "release-custom"?: string;
  released?: number;
  request?: boolean;
  song?: string;
  start?: string;
  timezone?: string;
  upc?: string;
  va?: boolean;
  work?: string;
}

export interface IndexResponse<TItem> extends BaseIndexResponse {
  items?: TItem[];
}

/** Shared query parameters: pagination, field selection and expansion. */
export interface ListParams {
  count?: number;
  page?: number;
  fields?: string[];
  expand?: string[];
}

export interface DateRangeParams {
  start?: string;
  end?: string;
}

export interface GetPersonasParams extends ListParams {
  name?: string;
}

export interface GetPlaylistsParams extends ListParams, DateRangeParams {
  show_id?: number;
  persona_id?: number;
}

export interface GetShowsParams extends ListParams, DateRangeParams {}

export interface GetSpinsParams extends ListParams, DateRangeParams {
  playlist_id?: number;
  show_id?: number;
}

export interface IdParams {
  id: number;
  fields?: string[];
  expand?: string[];
}

export interface CreateSpinParams {
  artist: string;
  song: string;
  composer?: string;
  duration?: number;
  genre?: string;
  isrc?: string;
  label?: string;
  live?: boolean;
  release?: string;
  start?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  token?: string;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly validationErrors: readonly ValidationError[];

  constructor(message: string, status: number, body: unknown, validationErrors: readonly ValidationError[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.validationErrors = validationErrors;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/personas", operationId: "getPersonas" },
  { method: "GET", path: "/personas/{id}", operationId: "getPersona" },
  { method: "GET", path: "/playlists", operationId: "getPlaylists" },
  { method: "GET", path: "/playlists/{id}", operationId: "getPlaylist" },
  { method: "GET", path: "/shows", operationId: "getShows" },
  { method: "GET", path: "/shows/{id}", operationId: "getShow" },
  { method: "GET", path: "/spins", operationId: "getSpins" },
  { method: "POST", path: "/spins", operationId: "createSpin" },
  { method: "GET", path: "/spins/{id}", operationId: "getSpin" },
];

const DEFAULT_BASE_URL = "https://spinitron.com/api";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function encodeIdSegment(id: number): string {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`Invalid path id: ${String(id)}`);
  }
  return encodeURIComponent(String(id));
}

function appendList(value: string[] | undefined): string | undefined {
  if (!value || value.length === 0) return undefined;
  return value.join(",");
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SpinitronClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.token) {
      this.headers["Authorization"] = `Bearer ${options.token}`;
    }
    if (options.accessToken) {
      this.headers["X-Access-Token"] = options.accessToken;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | boolean | undefined>,
    body?: Record<string, string | number | boolean | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body) {
        const form = new URLSearchParams();
        for (const [key, value] of Object.entries(body)) {
          if (value === undefined || value === null || value === "") continue;
          form.set(key, String(value));
        }
        payload = form.toString();
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        const validationErrors = Array.isArray(parsed)
          ? (parsed.filter(
              (entry): entry is ValidationError => typeof entry === "object" && entry !== null
            ) as ValidationError[])
          : [];
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed, validationErrors);
      } catch (error) {
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error("Request failed");
  }

  /** GET /personas */
  async getPersonas(params: GetPersonasParams = {}): Promise<IndexResponse<Persona>> {
    return this.request<IndexResponse<Persona>>("GET", "/personas", {
      name: params.name,
      count: params.count,
      page: params.page,
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }

  /** GET /personas/{id} */
  async getPersona(params: IdParams): Promise<Persona> {
    return this.request<Persona>("GET", `/personas/${encodeIdSegment(params.id)}`, {
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }

  /** GET /playlists */
  async getPlaylists(params: GetPlaylistsParams = {}): Promise<IndexResponse<Playlist>> {
    return this.request<IndexResponse<Playlist>>("GET", "/playlists", {
      start: params.start,
      end: params.end,
      show_id: params.show_id,
      persona_id: params.persona_id,
      count: params.count,
      page: params.page,
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }

  /** GET /playlists/{id} */
  async getPlaylist(params: IdParams): Promise<Playlist> {
    return this.request<Playlist>("GET", `/playlists/${encodeIdSegment(params.id)}`, {
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }

  /** GET /shows */
  async getShows(params: GetShowsParams = {}): Promise<IndexResponse<Show>> {
    return this.request<IndexResponse<Show>>("GET", "/shows", {
      start: params.start,
      end: params.end,
      count: params.count,
      page: params.page,
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }

  /** GET /shows/{id} */
  async getShow(params: IdParams): Promise<Show> {
    return this.request<Show>("GET", `/shows/${encodeIdSegment(params.id)}`, {
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }

  /** GET /spins */
  async getSpins(params: GetSpinsParams = {}): Promise<IndexResponse<Spin>> {
    return this.request<IndexResponse<Spin>>("GET", "/spins", {
      start: params.start,
      end: params.end,
      playlist_id: params.playlist_id,
      show_id: params.show_id,
      count: params.count,
      page: params.page,
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }

  /** POST /spins */
  async createSpin(params: CreateSpinParams): Promise<Spin> {
    if (!params.artist || !params.song) {
      throw new Error("artist and song are required");
    }
    return this.request<Spin>(
      "POST",
      "/spins",
      {},
      {
        artist: params.artist,
        song: params.song,
        composer: params.composer,
        duration: params.duration,
        genre: params.genre,
        isrc: params.isrc,
        label: params.label,
        live: params.live,
        release: params.release,
        start: params.start,
      }
    );
  }

  /** GET /spins/{id} */
  async getSpin(params: IdParams): Promise<Spin> {
    return this.request<Spin>("GET", `/spins/${encodeIdSegment(params.id)}`, {
      fields: appendList(params.fields),
      expand: appendList(params.expand),
    });
  }
}

export function createClient(options: ClientOptions = {}): SpinitronClient {
  return new SpinitronClient(options);
}
