/**
 * Zero-dependency TypeScript SDK for the Zeno.fm Aggregators API.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`, `FormData`,
 * `Blob`, `AbortController`), so the same code runs in browsers, Bun, Deno and
 * Node 18+ without polyfills or any runtime npm dependency.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A binary (or textual) multipart upload part. */
export type FilePart = Blob | Uint8Array | string;

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface Country {
  readonly iso?: string;
  readonly iso3?: string;
  readonly name?: string;
}

export interface Language {
  readonly name?: string;
}

export interface StationGenre {
  readonly name?: string;
}

export interface PodcastCategory {
  readonly id?: string;
  readonly parent?: string;
  readonly text?: string;
}

export interface Podcast {
  readonly author?: string;
  readonly block?: boolean;
  readonly categories: string[];
  readonly copyright?: string;
  readonly country?: string;
  readonly description: string;
  readonly explicit?: boolean;
  readonly image?: string;
  readonly key?: string;
  readonly keywords?: string[];
  readonly language: string;
  readonly link?: string;
  readonly ownerEmail?: string;
  readonly ownerName?: string;
  readonly showType?: string;
  readonly subtitle?: string;
  readonly summary: string;
  readonly title: string;
}

export interface PodcastEpisode {
  readonly author?: string;
  readonly block?: boolean;
  readonly description: string;
  readonly duration?: number;
  readonly episode?: number;
  readonly episodeType?: string;
  readonly explicit?: boolean;
  readonly fileUrl?: string;
  readonly image?: string;
  readonly key?: string;
  readonly link?: string;
  readonly publishDate: string;
  readonly season?: number;
  readonly size?: number;
  readonly subtitle?: string;
  readonly summary: string;
  readonly tags?: string[];
  readonly title: string;
}

export interface PodcastEpisodeList {
  readonly items?: PodcastEpisode[];
  readonly total?: number;
}

export interface PodcastFilters {
  readonly category?: string[];
  readonly country?: string[];
  readonly language?: string[];
  readonly podcastType?: "podcasts" | "shows";
}

export interface PodcastSearchParams {
  readonly filters?: PodcastFilters;
  readonly hitsPerPage?: number;
  readonly page?: number;
  readonly query?: string;
}

export interface PodcastSearchResults {
  readonly hits?: Podcast[];
  readonly total?: number;
}

export interface Station {
  readonly city?: string;
  readonly country?: string;
  readonly description?: string;
  readonly genre?: string;
  readonly key?: string;
  readonly language?: string;
  readonly logo?: string;
  readonly name?: string;
  readonly stream?: string;
  readonly website?: string;
}

export interface StationFilters {
  readonly country?: string[];
  readonly genre?: string[];
  readonly language?: string[];
}

export interface StationList {
  readonly items?: Station[];
  readonly total?: number;
}

export interface StationSearchParams {
  readonly filters?: StationFilters;
  readonly hitsPerPage?: number;
  readonly page?: number;
  readonly query?: string;
}

export interface StationSearchResults {
  readonly hits?: Station[];
  readonly total?: number;
}

/** Draft payloads accepted by the create/update operations. */
export type PodcastDraft = Partial<Podcast>;
export type PodcastEpisodeDraft = Partial<PodcastEpisode>;

export interface CreatePodcastParams {
  readonly file_logo: FilePart;
  readonly podcast: PodcastDraft;
}

export interface UpdatePodcastParams {
  readonly file_logo?: FilePart;
  readonly podcast: PodcastDraft;
}

export interface CreatePodcastEpisodeParams {
  readonly episode: PodcastEpisodeDraft;
  readonly file_logo: FilePart;
  readonly file_media: FilePart;
}

export interface UpdatePodcastEpisodeParams {
  readonly episode: PodcastEpisodeDraft;
  readonly file_logo?: FilePart;
}

export interface EpisodeListQuery {
  readonly limit?: string | number;
  readonly offset?: string | number;
}

export interface StationListQuery {
  readonly page?: string | number;
  readonly hitsPerPage?: string | number;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly form?: FormData;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

const DEFAULT_BASE_URL = "https://api.zeno.fm";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toBlobPart(value: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(value.length);
  copy.set(value);
  return copy.buffer;
}

function appendFormValue(form: FormData, name: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (value instanceof Blob) {
    form.append(name, value);
    return;
  }
  if (value instanceof Uint8Array) {
    form.append(name, new Blob([toBlobPart(value)]));
    return;
  }
  if (typeof value === "string") {
    form.append(name, value);
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    form.append(name, String(value));
    return;
  }
  form.append(name, JSON.stringify(value));
}

export function buildForm(fields: { readonly [key: string]: unknown }): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    appendFormValue(form, name, value);
  }
  return form;
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v2/podcasts/categories", operationId: "getPodcastCategories" },
  { method: "GET", path: "/api/v2/podcasts/countries", operationId: "getPodcastCountries" },
  { method: "POST", path: "/api/v2/podcasts/create", operationId: "createPodcast" },
  { method: "GET", path: "/api/v2/podcasts/languages", operationId: "getPodcastLanguages" },
  { method: "POST", path: "/api/v2/podcasts/search", operationId: "searchPodcasts" },
  { method: "DELETE", path: "/api/v2/podcasts/{podcastKey}", operationId: "deletePodcast" },
  { method: "GET", path: "/api/v2/podcasts/{podcastKey}", operationId: "getPodcast" },
  { method: "PUT", path: "/api/v2/podcasts/{podcastKey}", operationId: "updatePodcast" },
  { method: "GET", path: "/api/v2/podcasts/{podcastKey}/episodes", operationId: "getPodcastEpisodes" },
  { method: "POST", path: "/api/v2/podcasts/{podcastKey}/episodes/create", operationId: "createPodcastEpisode" },
  {
    method: "DELETE",
    path: "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}",
    operationId: "deletePodcast_1",
  },
  { method: "GET", path: "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}", operationId: "getPodcastEpisode" },
  { method: "PUT", path: "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}", operationId: "updatePodcastEpisode" },
  { method: "GET", path: "/api/v2/stations/countries", operationId: "getStationCountries" },
  { method: "GET", path: "/api/v2/stations/genres", operationId: "getStationGenres" },
  { method: "GET", path: "/api/v2/stations/languages", operationId: "getStationLanguages" },
  { method: "GET", path: "/api/v2/stations/list", operationId: "getPartnerAggregatorStations" },
  { method: "POST", path: "/api/v2/stations/search", operationId: "searchStations" },
];

export class ZenoFmClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["x-zeno-api-key"] = assertSafeHeader("x-zeno-api-key", config.apiKey);
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | FormData | undefined;
      if (options?.form !== undefined) {
        body = options.form;
      } else if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Zeno.fm request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  getPodcastCategories(): Promise<PodcastCategory[]> {
    return this.request<PodcastCategory[]>("GET", "/api/v2/podcasts/categories");
  }

  getPodcastCountries(): Promise<Country[]> {
    return this.request<Country[]>("GET", "/api/v2/podcasts/countries");
  }

  createPodcast(params: CreatePodcastParams): Promise<Podcast> {
    return this.request<Podcast>("POST", "/api/v2/podcasts/create", undefined, {
      form: buildForm({ file_logo: params.file_logo, podcast: params.podcast }),
    });
  }

  getPodcastLanguages(): Promise<Language[]> {
    return this.request<Language[]>("GET", "/api/v2/podcasts/languages");
  }

  searchPodcasts(params: PodcastSearchParams): Promise<PodcastSearchResults> {
    return this.request<PodcastSearchResults>("POST", "/api/v2/podcasts/search", undefined, { body: params });
  }

  deletePodcast(podcastKey: string): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/podcasts/{podcastKey}", { podcastKey });
  }

  getPodcast(podcastKey: string): Promise<Podcast> {
    return this.request<Podcast>("GET", "/api/v2/podcasts/{podcastKey}", { podcastKey });
  }

  updatePodcast(podcastKey: string, params: UpdatePodcastParams): Promise<Podcast> {
    return this.request<Podcast>("PUT", "/api/v2/podcasts/{podcastKey}", { podcastKey }, {
      form: buildForm({ file_logo: params.file_logo, podcast: params.podcast }),
    });
  }

  getPodcastEpisodes(podcastKey: string, params?: EpisodeListQuery): Promise<PodcastEpisodeList> {
    return this.request<PodcastEpisodeList>("GET", "/api/v2/podcasts/{podcastKey}/episodes", { podcastKey }, {
      query: { limit: params?.limit, offset: params?.offset },
    });
  }

  createPodcastEpisode(podcastKey: string, params: CreatePodcastEpisodeParams): Promise<PodcastEpisode> {
    return this.request<PodcastEpisode>("POST", "/api/v2/podcasts/{podcastKey}/episodes/create", { podcastKey }, {
      form: buildForm({
        episode: params.episode,
        file_logo: params.file_logo,
        file_media: params.file_media,
      }),
    });
  }

  deletePodcastEpisode(podcastKey: string, episodeKey: string): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}",
      { podcastKey, episodeKey }
    );
  }

  getPodcastEpisode(podcastKey: string, episodeKey: string): Promise<PodcastEpisode> {
    return this.request<PodcastEpisode>("GET", "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}", {
      podcastKey,
      episodeKey,
    });
  }

  updatePodcastEpisode(
    podcastKey: string,
    episodeKey: string,
    params: UpdatePodcastEpisodeParams
  ): Promise<PodcastEpisode> {
    return this.request<PodcastEpisode>(
      "PUT",
      "/api/v2/podcasts/{podcastKey}/episodes/{episodeKey}",
      { podcastKey, episodeKey },
      { form: buildForm({ episode: params.episode, file_logo: params.file_logo }) }
    );
  }

  getStationCountries(): Promise<Country[]> {
    return this.request<Country[]>("GET", "/api/v2/stations/countries");
  }

  getStationGenres(): Promise<StationGenre[]> {
    return this.request<StationGenre[]>("GET", "/api/v2/stations/genres");
  }

  getStationLanguages(): Promise<Language[]> {
    return this.request<Language[]>("GET", "/api/v2/stations/languages");
  }

  getPartnerAggregatorStations(params?: StationListQuery): Promise<StationList> {
    return this.request<StationList>("GET", "/api/v2/stations/list", undefined, {
      query: { page: params?.page, hitsPerPage: params?.hitsPerPage },
    });
  }

  searchStations(params: StationSearchParams): Promise<StationSearchResults> {
    return this.request<StationSearchResults>("POST", "/api/v2/stations/search", undefined, { body: params });
  }
}

export function createClient(config: ClientConfig = {}): ZenoFmClient {
  return new ZenoFmClient(config);
}
