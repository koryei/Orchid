/**
 * Zero-dependency TypeScript SDK for the Nookipedia API (v1.6.0).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Recursive JSON value returned by the API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** JSON object response. */
export interface JsonObject {
  [key: string]: Json;
}

/** Error payload returned by the API (400/401/404/500). */
export interface NookipediaError {
  /** Brief title describing the error. */
  title?: string;
  /** More in-depth description of the issue. */
  details?: string;
}

/** Retry, timeout and backoff configuration. */
export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** Options accepted by the client constructor. */
export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  /** Default `X-API-KEY` UUID sent with every request. */
  apiKey?: string;
  /** Default `Accept-Version` header, e.g. `1.0.0`. */
  acceptVersion?: string;
}

/** Headers shared by every operation. */
export interface RequestParams {
  /** Your UUID secret key, granted by the Nookipedia team. */
  apiKey?: string;
  /** The version of the API you are calling, written as `1.0.0`. */
  acceptVersion?: string;
}

/** Parameters accepted by operations that return image URLs. */
export interface ThumbParams {
  /** Desired width of returned image URLs. */
  thumbsize?: number;
}

/** Parameters accepted by operations that can return names only. */
export interface DetailParams {
  /** When `true`, only names are returned instead of full objects. */
  excludedetails?: string;
}

/** Query parameters for `GET /nh/art`. */
export interface ArtListParams extends RequestParams, ThumbParams, DetailParams {
  /** When `true`, only artwork that has a fake is returned. */
  hasfake?: string;
}

/** Query parameters for `GET /nh/art/{artwork}`. */
export type ArtParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/bugs`. */
export interface BugListParams extends RequestParams, ThumbParams, DetailParams {
  /** Month name, month number, or `current`. */
  month?: string;
}

/** Query parameters for `GET /nh/bugs/{bug}`. */
export type BugParams = RequestParams & ThumbParams;

/** Clothing category values accepted by the API. */
export type ClothingCategory =
  | "Tops"
  | "Bottoms"
  | "Dress-up"
  | "Headwear"
  | "Accessories"
  | "Socks"
  | "Shoes"
  | "Bags"
  | "Umbrellas";

/** Color values accepted by the API. */
export type Color =
  | "Aqua"
  | "Beige"
  | "Black"
  | "Blue"
  | "Brown"
  | "Colorful"
  | "Gray"
  | "Green"
  | "Orange"
  | "Pink"
  | "Purple"
  | "Red"
  | "White"
  | "Yellow";

/** Clothing style values accepted by the API. */
export type Style = "Active" | "Cool" | "Cute" | "Elegant" | "Gorgeous" | "Simple";

/** Label theme values accepted by the API. */
export type LabelTheme =
  | "Comfy"
  | "Everyday"
  | "Fairy tale"
  | "Formal"
  | "Goth"
  | "Outdoorsy"
  | "Party"
  | "Sporty"
  | "Theatrical"
  | "Vacation"
  | "Work";

/** Query parameters for `GET /nh/clothing`. */
export interface ClothingListParams extends RequestParams, DetailParams {
  category?: ClothingCategory;
  color?: Color[];
  style?: Style[];
  labeltheme?: LabelTheme;
}

/** Query parameters for `GET /nh/clothing/{clothing}`. */
export type ClothingParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/events`. */
export interface EventListParams extends RequestParams {
  /** Date to retrieve events for, e.g. `YYYY-MM-DD`, `Month Day, Year` or `today`. */
  date?: string;
  /** Year to retrieve events for. */
  year?: string;
  /** Month to retrieve events for (`Oct`, `October` or `10`). */
  month?: string;
  /** Day of the month to retrieve events for. */
  day?: number;
}

/** Query parameters for `GET /nh/fish`. */
export interface FishListParams extends RequestParams, ThumbParams, DetailParams {
  /** Month name, month number, or `current`. */
  month?: string;
}

/** Query parameters for `GET /nh/fish/{fish}`. */
export type FishParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/fossils/all` and `/nh/fossils/individuals`. */
export type FossilListParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/fossils/all/{fossil}` and `/nh/fossils/individuals/{fossil}`. */
export type FossilParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/fossils/groups`. */
export type FossilGroupListParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/fossils/groups/{fossil_group}`. */
export type FossilGroupParams = RequestParams & ThumbParams;

/** Furniture category values accepted by the API. */
export type FurnitureCategory = "Housewares" | "Miscellaneous" | "Wall-mounted";

/** Query parameters for `GET /nh/furniture`. */
export interface FurnitureListParams extends RequestParams, DetailParams {
  category?: FurnitureCategory;
  color?: Color[];
}

/** Query parameters for `GET /nh/furniture/{furniture}`. */
export type FurnitureParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/interior`. */
export interface InteriorListParams extends RequestParams, DetailParams {
  color?: Color[];
}

/** Query parameters for `GET /nh/interior/{item}`. */
export interface InteriorParams extends RequestParams, ThumbParams {
  color?: Color[];
}

/** Query parameters for `GET /nh/items`. */
export type ItemListParams = RequestParams & DetailParams;

/** Query parameters for `GET /nh/items/{item}`. */
export type ItemParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/photos`. */
export type PhotoListParams = RequestParams & DetailParams;

/** Query parameters for `GET /nh/photos/{item}`. */
export type PhotoParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/recipes`. */
export interface RecipeListParams extends RequestParams, ThumbParams, DetailParams {
  /** Material to filter on; may be repeated up to six times. */
  material?: string[];
}

/** Query parameters for `GET /nh/recipes/{item}`. */
export type RecipeParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/sea`. */
export interface SeaListParams extends RequestParams, ThumbParams, DetailParams {
  /** Month name, month number, or `current`. */
  month?: string;
}

/** Query parameters for `GET /nh/sea/{sea_creature}`. */
export type SeaCreatureParams = RequestParams & ThumbParams;

/** Query parameters for `GET /nh/tools`. */
export type ToolListParams = RequestParams & DetailParams;

/** Query parameters for `GET /nh/tools/{tool}`. */
export type ToolParams = RequestParams & ThumbParams;

/** Villager species values accepted by the API. */
export type VillagerSpecies =
  | "alligator"
  | "anteater"
  | "bear"
  | "bear cub"
  | "bird"
  | "bull"
  | "cat"
  | "cub"
  | "chicken"
  | "cow"
  | "deer"
  | "dog"
  | "duck"
  | "eagle"
  | "elephant"
  | "frog"
  | "goat"
  | "gorilla"
  | "hamster"
  | "hippo"
  | "horse"
  | "koala"
  | "kangaroo"
  | "lion"
  | "monkey"
  | "mouse"
  | "octopus"
  | "ostrich"
  | "penguin"
  | "pig"
  | "rabbit"
  | "rhino"
  | "rhinoceros"
  | "sheep"
  | "squirrel"
  | "tiger"
  | "wolf";

/** Villager personality values accepted by the API. */
export type VillagerPersonality =
  | "big sister"
  | "cranky"
  | "jock"
  | "lazy"
  | "normal"
  | "peppy"
  | "sisterly"
  | "smug"
  | "snooty";

/** Game codes accepted by the API. */
export type GameCode = "DNM" | "AC" | "E_PLUS" | "WW" | "CF" | "NL" | "WA" | "NH" | "FILM" | "HHD" | "PC";

/** Query parameters for `GET /villagers`. */
export interface VillagerListParams extends RequestParams, ThumbParams, DetailParams {
  name?: string;
  species?: VillagerSpecies;
  personality?: VillagerPersonality;
  game?: GameCode[];
  birthmonth?: string;
  birthday?: string;
  nhdetails?: string;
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

export const DEFAULT_BASE_URL = "https://api.nookipedia.com";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/nh/art", operationId: "getNhArt" },
  { method: "GET", path: "/nh/art/{artwork}", operationId: "getNhArtArtwork" },
  { method: "GET", path: "/nh/bugs", operationId: "getNhBugs" },
  { method: "GET", path: "/nh/bugs/{bug}", operationId: "getNhBugsBug" },
  { method: "GET", path: "/nh/clothing", operationId: "getNhClothing" },
  { method: "GET", path: "/nh/clothing/{clothing}", operationId: "getNhClothingClothing" },
  { method: "GET", path: "/nh/events", operationId: "getNhEvents" },
  { method: "GET", path: "/nh/fish", operationId: "getNhFish" },
  { method: "GET", path: "/nh/fish/{fish}", operationId: "getNhFishFish" },
  { method: "GET", path: "/nh/fossils/all", operationId: "getNhFossilsAll" },
  { method: "GET", path: "/nh/fossils/all/{fossil}", operationId: "getNhFossilsAllFossil" },
  { method: "GET", path: "/nh/fossils/groups", operationId: "getNhFossilsGroups" },
  { method: "GET", path: "/nh/fossils/groups/{fossil_group}", operationId: "getNhFossilsGroupsFossilGroup" },
  { method: "GET", path: "/nh/fossils/individuals", operationId: "getNhFossilsIndividuals" },
  { method: "GET", path: "/nh/fossils/individuals/{fossil}", operationId: "getNhFossilsIndividualsFossil" },
  { method: "GET", path: "/nh/furniture", operationId: "getNhFurniture" },
  { method: "GET", path: "/nh/furniture/{furniture}", operationId: "getNhFurnitureFurniture" },
  { method: "GET", path: "/nh/interior", operationId: "getNhInterior" },
  { method: "GET", path: "/nh/interior/{item}", operationId: "getNhInteriorItem" },
  { method: "GET", path: "/nh/items", operationId: "getNhItems" },
  { method: "GET", path: "/nh/items/{item}", operationId: "getNhItemsItem" },
  { method: "GET", path: "/nh/photos", operationId: "getNhPhotos" },
  { method: "GET", path: "/nh/photos/{item}", operationId: "getNhPhotosItem" },
  { method: "GET", path: "/nh/recipes", operationId: "getNhRecipes" },
  { method: "GET", path: "/nh/recipes/{item}", operationId: "getNhRecipesItem" },
  { method: "GET", path: "/nh/sea", operationId: "getNhSea" },
  { method: "GET", path: "/nh/sea/{sea_creature}", operationId: "getNhSeaSeaCreature" },
  { method: "GET", path: "/nh/tools", operationId: "getNhTools" },
  { method: "GET", path: "/nh/tools/{tool}", operationId: "getNhToolsTool" },
  { method: "GET", path: "/villagers", operationId: "getVillagers" },
];

type QueryScalar = string | number | boolean | undefined;
type QueryValues = Record<string, QueryScalar | readonly QueryScalar[]>;

function buildUrl(baseUrl: string, path: string, query: QueryValues = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const entry of value) {
        if (entry !== undefined && entry !== null && entry !== "") {
          url.searchParams.append(key, String(entry));
        }
      }
      continue;
    }
    url.searchParams.set(key, String(value as QueryScalar));
  }
  return url.toString();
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

function decodeBody(text: string, contentType: string, status: number, ok: boolean): Json | undefined {
  if (text.length === 0) return undefined;
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{"]/.test(text);
  if (!looksJson) return text;
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) throw new ApiError(`Malformed JSON response (${status})`, status, text);
    return text;
  }
}

/**
 * Client for the Nookipedia API.
 *
 * Every operation requires an API key (`X-API-KEY`) and a version header
 * (`Accept-Version`); both may be configured once on the client or per call.
 */
export class NookipediaClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiKey: string | undefined;
  private readonly acceptVersion: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.acceptVersion = options.acceptVersion;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T extends Json | undefined>(
    path: string,
    params: RequestParams = {},
    query: QueryValues = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      const apiKey = params.apiKey ?? this.apiKey;
      const acceptVersion = params.acceptVersion ?? this.acceptVersion;
      if (apiKey !== undefined) headers.set("X-API-KEY", sanitizeHeaderValue(apiKey));
      if (acceptVersion !== undefined) headers.set("Accept-Version", sanitizeHeaderValue(acceptVersion));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) return parsed as T;

        const retryable = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) throw error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** All New Horizons artwork (`GET /nh/art`). */
  getArt(params: ArtListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, hasfake, excludedetails, thumbsize } = params;
    return this.request("/nh/art", { apiKey, acceptVersion }, { hasfake, excludedetails, thumbsize });
  }

  /** Single New Horizons artwork (`GET /nh/art/{artwork}`). */
  getArtwork(artwork: string, params: ArtParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/art/${encodeURIComponent(artwork)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All New Horizons bugs (`GET /nh/bugs`). */
  getBugs(params: BugListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, month, excludedetails, thumbsize } = params;
    return this.request("/nh/bugs", { apiKey, acceptVersion }, { month, excludedetails, thumbsize });
  }

  /** Single New Horizons bug (`GET /nh/bugs/{bug}`). */
  getBug(bug: string, params: BugParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/bugs/${encodeURIComponent(bug)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All New Horizons clothing (`GET /nh/clothing`). */
  getClothing(params: ClothingListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, category, color, style, labeltheme, excludedetails } = params;
    return this.request(
      "/nh/clothing",
      { apiKey, acceptVersion },
      { category, color, style, labeltheme, excludedetails }
    );
  }

  /** Single New Horizons clothing (`GET /nh/clothing/{clothing}`). */
  getClothingItem(clothing: string, params: ClothingParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/clothing/${encodeURIComponent(clothing)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All New Horizons events (`GET /nh/events`). */
  getEvents(params: EventListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, date, year, month, day } = params;
    return this.request("/nh/events", { apiKey, acceptVersion }, { date, year, month, day });
  }

  /** All New Horizons fish (`GET /nh/fish`). */
  getFish(params: FishListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, month, excludedetails, thumbsize } = params;
    return this.request("/nh/fish", { apiKey, acceptVersion }, { month, excludedetails, thumbsize });
  }

  /** Single New Horizons fish (`GET /nh/fish/{fish}`). */
  getFishItem(fish: string, params: FishParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/fish/${encodeURIComponent(fish)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All fossil groups with their individual fossils (`GET /nh/fossils/all`). */
  getFossilsAll(params: FossilListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request("/nh/fossils/all", { apiKey, acceptVersion }, { thumbsize });
  }

  /** Single fossil group with individual fossils (`GET /nh/fossils/all/{fossil}`). */
  getFossilsAllItem(fossil: string, params: FossilParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/fossils/all/${encodeURIComponent(fossil)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All fossil groups (`GET /nh/fossils/groups`). */
  getFossilGroups(params: FossilGroupListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request("/nh/fossils/groups", { apiKey, acceptVersion }, { thumbsize });
  }

  /** Single fossil group (`GET /nh/fossils/groups/{fossil_group}`). */
  getFossilGroup(fossilGroup: string, params: FossilGroupParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(
      `/nh/fossils/groups/${encodeURIComponent(fossilGroup)}`,
      { apiKey, acceptVersion },
      { thumbsize }
    );
  }

  /** All individual fossils (`GET /nh/fossils/individuals`). */
  getIndividualFossils(params: FossilListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request("/nh/fossils/individuals", { apiKey, acceptVersion }, { thumbsize });
  }

  /** Single individual fossil (`GET /nh/fossils/individuals/{fossil}`). */
  getIndividualFossil(fossil: string, params: FossilParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(
      `/nh/fossils/individuals/${encodeURIComponent(fossil)}`,
      { apiKey, acceptVersion },
      { thumbsize }
    );
  }

  /** All New Horizons furniture (`GET /nh/furniture`). */
  getFurniture(params: FurnitureListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, category, color, excludedetails } = params;
    return this.request("/nh/furniture", { apiKey, acceptVersion }, { category, color, excludedetails });
  }

  /** Single New Horizons furniture (`GET /nh/furniture/{furniture}`). */
  getFurnitureItem(furniture: string, params: FurnitureParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(
      `/nh/furniture/${encodeURIComponent(furniture)}`,
      { apiKey, acceptVersion },
      { thumbsize }
    );
  }

  /** All New Horizons interior items (`GET /nh/interior`). */
  getInterior(params: InteriorListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, color, excludedetails } = params;
    return this.request("/nh/interior", { apiKey, acceptVersion }, { color, excludedetails });
  }

  /** Single New Horizons interior item (`GET /nh/interior/{item}`). */
  getInteriorItem(item: string, params: InteriorParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, color, thumbsize } = params;
    return this.request(`/nh/interior/${encodeURIComponent(item)}`, { apiKey, acceptVersion }, { color, thumbsize });
  }

  /** Miscellaneous New Horizons items (`GET /nh/items`). */
  getItems(params: ItemListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, excludedetails } = params;
    return this.request("/nh/items", { apiKey, acceptVersion }, { excludedetails });
  }

  /** Single miscellaneous New Horizons item (`GET /nh/items/{item}`). */
  getItem(item: string, params: ItemParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/items/${encodeURIComponent(item)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All New Horizons photos and posters (`GET /nh/photos`). */
  getPhotos(params: PhotoListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, excludedetails } = params;
    return this.request("/nh/photos", { apiKey, acceptVersion }, { excludedetails });
  }

  /** Single New Horizons photo or poster (`GET /nh/photos/{item}`). */
  getPhoto(item: string, params: PhotoParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/photos/${encodeURIComponent(item)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All New Horizons recipes (`GET /nh/recipes`). */
  getRecipes(params: RecipeListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, material, excludedetails, thumbsize } = params;
    return this.request("/nh/recipes", { apiKey, acceptVersion }, { material, excludedetails, thumbsize });
  }

  /** Single New Horizons recipe (`GET /nh/recipes/{item}`). */
  getRecipe(item: string, params: RecipeParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/recipes/${encodeURIComponent(item)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** All New Horizons sea creatures (`GET /nh/sea`). */
  getSeaCreatures(params: SeaListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, month, excludedetails, thumbsize } = params;
    return this.request("/nh/sea", { apiKey, acceptVersion }, { month, excludedetails, thumbsize });
  }

  /** Single New Horizons sea creature (`GET /nh/sea/{sea_creature}`). */
  getSeaCreature(seaCreature: string, params: SeaCreatureParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(
      `/nh/sea/${encodeURIComponent(seaCreature)}`,
      { apiKey, acceptVersion },
      { thumbsize }
    );
  }

  /** All New Horizons tools (`GET /nh/tools`). */
  getTools(params: ToolListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, excludedetails } = params;
    return this.request("/nh/tools", { apiKey, acceptVersion }, { excludedetails });
  }

  /** Single New Horizons tool (`GET /nh/tools/{tool}`). */
  getTool(tool: string, params: ToolParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, thumbsize } = params;
    return this.request(`/nh/tools/${encodeURIComponent(tool)}`, { apiKey, acceptVersion }, { thumbsize });
  }

  /** Villagers across the Animal Crossing series (`GET /villagers`). */
  getVillagers(params: VillagerListParams = {}): Promise<Json> {
    const { apiKey, acceptVersion, name, species, personality, game, birthmonth, birthday, nhdetails, excludedetails, thumbsize } =
      params;
    return this.request(
      "/villagers",
      { apiKey, acceptVersion },
      { name, species, personality, game, birthmonth, birthday, nhdetails, excludedetails, thumbsize }
    );
  }
}

/** Create a Nookipedia client. */
export function createClient(options: ClientOptions = {}): NookipediaClient {
  return new NookipediaClient(options);
}
