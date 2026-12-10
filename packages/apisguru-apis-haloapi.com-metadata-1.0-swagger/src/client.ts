/**
 * Zero-dependency TypeScript SDK for the Halo API metadata service
 * (`apisguru-apis-haloapi.com-metadata-1.0-swagger`).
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
  { method: "GET", path: "/h5/metadata/campaign-missions", operationId: "Halo-5-Campaign-Missions" },
  { method: "GET", path: "/h5/metadata/commendations", operationId: "Halo-5-Commendations" },
  { method: "GET", path: "/h5/metadata/company-commendations", operationId: "Halo-5-Company-Commendations" },
  { method: "GET", path: "/h5/metadata/csr-designations", operationId: "Halo-5-CSR-Designations" },
  { method: "GET", path: "/h5/metadata/enemies", operationId: "Halo-5-Enemies" },
  { method: "GET", path: "/h5/metadata/flexible-stats", operationId: "Halo-5-Flexible-Stats" },
  { method: "GET", path: "/h5/metadata/game-base-variants", operationId: "Halo-5-Game-Base-Variants" },
  { method: "GET", path: "/h5/metadata/game-variants/{id}", operationId: "Halo-5-Game-Variant" },
  { method: "GET", path: "/h5/metadata/impulses", operationId: "Halo-5-Impulses" },
  { method: "GET", path: "/h5/metadata/map-variants/{id}", operationId: "Halo-5-Map-Variant" },
  { method: "GET", path: "/h5/metadata/maps", operationId: "Halo-5-Maps" },
  { method: "GET", path: "/h5/metadata/medals", operationId: "Halo-5-Medals" },
  { method: "GET", path: "/h5/metadata/playlists", operationId: "Halo-5-Playlists" },
  { method: "GET", path: "/h5/metadata/requisition-packs/{id}", operationId: "Halo-5-Requisition-Pack" },
  { method: "GET", path: "/h5/metadata/requisitions/{id}", operationId: "Halo-5-Requisition" },
  { method: "GET", path: "/h5/metadata/seasons", operationId: "Halo-5-Seasons" },
  { method: "GET", path: "/h5/metadata/skulls", operationId: "Halo-5-Skulls" },
  { method: "GET", path: "/h5/metadata/spartan-ranks", operationId: "Halo-5-Spartan-Ranks" },
  { method: "GET", path: "/h5/metadata/team-colors", operationId: "Halo-5-Team-Colors" },
  { method: "GET", path: "/h5/metadata/vehicles", operationId: "Halo-5-Vehicles" },
  { method: "GET", path: "/h5/metadata/weapons", operationId: "Halo-5-Weapons" },
  { method: "GET", path: "/hw2/campaign-levels", operationId: "Halo-Wars-2-Campaign-Levels" },
  { method: "GET", path: "/hw2/campaign-logs", operationId: "Halo-Wars-2-Campaign-Logs" },
  { method: "GET", path: "/hw2/card-keywords", operationId: "Halo-Wars-2-Card-Keywords" },
  { method: "GET", path: "/hw2/cards", operationId: "Halo-Wars-2-Cards" },
  { method: "GET", path: "/hw2/csr-designations", operationId: "Halo-Wars-2-CSR-Designations" },
  { method: "GET", path: "/hw2/difficulties", operationId: "Halo-Wars-2-Difficulties" },
  { method: "GET", path: "/hw2/game-object-categories", operationId: "Halo-Wars-2-Game-Object-Categories" },
  { method: "GET", path: "/hw2/game-objects", operationId: "Halo-Wars-2-Game-Objects" },
  { method: "GET", path: "/hw2/leader-powers", operationId: "Halo-Wars-2-Leader-Powers" },
  { method: "GET", path: "/hw2/leaders", operationId: "Halo-Wars-2-Leaders" },
  { method: "GET", path: "/hw2/maps", operationId: "Halo-Wars-2-Maps" },
  { method: "GET", path: "/hw2/packs", operationId: "Halo-Wars-2-Packs" },
  { method: "GET", path: "/hw2/playlists", operationId: "Halo-Wars-2-Playlists" },
  { method: "GET", path: "/hw2/seasons", operationId: "Halo-Wars-2-Seasons" },
  { method: "GET", path: "/hw2/spartan-ranks", operationId: "Halo-Wars-2-Spartan-Ranks" },
  { method: "GET", path: "/hw2/techs", operationId: "Halo-Wars-2-Techs" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON primitive returned by the metadata API. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value returned by the metadata API. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** Envelope used by the Halo Wars 2 collection endpoints. */
export interface PagedMetadata {
  readonly Paging: {
    readonly StartAt: number;
    readonly InlineCount: number;
    readonly TotalCount: number;
  };
  readonly ContentItems: readonly JsonValue[];
}

/** Constructor options for {@link HaloMetadataClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key for the Halo API. */
  apiKey?: string;
  /** Where to send the subscription key (default `header`). */
  apiKeyPlacement?: "header" | "query";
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

/** Per-call options shared by every endpoint. */
export interface RequestOptions {
  /** Value for the documented `Accept-Language` request header. */
  language?: string;
  signal?: AbortSignal;
}

/** Per-call options for the paginated Halo Wars 2 collection endpoints. */
export interface PagedRequestOptions extends RequestOptions {
  /** Index of the first item to return; must be a multiple of 100. */
  startAt?: number;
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

const DEFAULT_BASE_URL = "https://www.haloapi.com/metadata";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string> | undefined): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

interface RequestParams {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  language?: string;
  signal?: AbortSignal;
}

/**
 * Typed client for the Halo metadata API.
 *
 * @example
 * const client = new HaloMetadataClient({ apiKey: process.env.HALO_API_KEY });
 * const maps = await client.halo5Maps();
 */
export class HaloMetadataClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyPlacement: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyPlacement = options.apiKeyPlacement ?? "header";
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

  // --- Halo 5 -----------------------------------------------------------------

  halo5CampaignMissions(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/campaign-missions", { language: options.language, signal: options.signal });
  }

  halo5Commendations(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/commendations", { language: options.language, signal: options.signal });
  }

  halo5CompanyCommendations(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/company-commendations", { language: options.language, signal: options.signal });
  }

  halo5CsrDesignations(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/csr-designations", { language: options.language, signal: options.signal });
  }

  halo5Enemies(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/enemies", { language: options.language, signal: options.signal });
  }

  halo5FlexibleStats(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/flexible-stats", { language: options.language, signal: options.signal });
  }

  halo5GameBaseVariants(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/game-base-variants", { language: options.language, signal: options.signal });
  }

  halo5GameVariant(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/h5/metadata/game-variants/{id}", {
      pathParams: { id },
      language: options.language,
      signal: options.signal,
    });
  }

  halo5Impulses(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/impulses", { language: options.language, signal: options.signal });
  }

  halo5MapVariant(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/h5/metadata/map-variants/{id}", {
      pathParams: { id },
      language: options.language,
      signal: options.signal,
    });
  }

  halo5Maps(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/maps", { language: options.language, signal: options.signal });
  }

  halo5Medals(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/medals", { language: options.language, signal: options.signal });
  }

  halo5Playlists(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/playlists", { language: options.language, signal: options.signal });
  }

  halo5RequisitionPack(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/h5/metadata/requisition-packs/{id}", {
      pathParams: { id },
      language: options.language,
      signal: options.signal,
    });
  }

  halo5Requisition(id: string, options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/requisitions/{id}", {
      pathParams: { id },
      language: options.language,
      signal: options.signal,
    });
  }

  halo5Seasons(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/seasons", { language: options.language, signal: options.signal });
  }

  halo5Skulls(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/skulls", { language: options.language, signal: options.signal });
  }

  halo5SpartanRanks(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/spartan-ranks", { language: options.language, signal: options.signal });
  }

  halo5TeamColors(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/team-colors", { language: options.language, signal: options.signal });
  }

  halo5Vehicles(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/vehicles", { language: options.language, signal: options.signal });
  }

  halo5Weapons(options: RequestOptions = {}): Promise<JsonValue[]> {
    return this.get<JsonValue[]>("/h5/metadata/weapons", { language: options.language, signal: options.signal });
  }

  // --- Halo Wars 2 ------------------------------------------------------------

  haloWars2CampaignLevels(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/campaign-levels", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2CampaignLogs(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/campaign-logs", {
      query: { startAt: options.startAt },
      signal: options.signal,
    });
  }

  haloWars2CardKeywords(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/card-keywords", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Cards(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/cards", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2CsrDesignations(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/csr-designations", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Difficulties(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/difficulties", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2GameObjectCategories(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/game-object-categories", {
      query: { startAt: options.startAt },
      signal: options.signal,
    });
  }

  haloWars2GameObjects(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/game-objects", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2LeaderPowers(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/leader-powers", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Leaders(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/leaders", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Maps(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/maps", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Packs(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/packs", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Playlists(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/playlists", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Seasons(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/seasons", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2SpartanRanks(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/spartan-ranks", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  haloWars2Techs(options: PagedRequestOptions = {}): Promise<PagedMetadata> {
    return this.get<PagedMetadata>("/hw2/techs", {
      query: { startAt: options.startAt },
      language: options.language,
      signal: options.signal,
    });
  }

  // --- Transport --------------------------------------------------------------

  private get<T>(path: string, params: RequestParams): Promise<T> {
    return this.request<T>("GET", path, params);
  }

  private async request<T>(method: string, template: string, params: RequestParams): Promise<T> {
    const path = fillPath(template, params.pathParams);
    const url = this.buildUrl(path, params.query);
    if (this.apiKey && this.apiKeyPlacement === "query") {
      url.searchParams.set("subscription-key", this.apiKey);
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey && this.apiKeyPlacement === "header") {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (params.language) {
          headers.set("Accept-Language", sanitizeHeaderValue(params.language));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new HaloMetadataClient(options)`. */
export function createClient(options: ClientOptions = {}): HaloMetadataClient {
  return new HaloMetadataClient(options);
}
