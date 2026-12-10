/**
 * Zero-dependency TypeScript SDK for the TCGdex API
 * (`apisguru-apis-tcgdex.net-2.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the TCGdex OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/cards", operationId: "cards" },
  { method: "GET", path: "/cards/{cardId}", operationId: "findPetsByTags" },
  { method: "GET", path: "/categories", operationId: "get_categories" },
  { method: "GET", path: "/categories/{category}", operationId: "get_categories_category" },
  { method: "GET", path: "/dex-ids", operationId: "get_dex_ids" },
  { method: "GET", path: "/dex-ids/{dexId}", operationId: "get_dex_ids_dexId" },
  { method: "GET", path: "/energy-types", operationId: "get_energy_types" },
  { method: "GET", path: "/energy-types/{energy-type}", operationId: "get_energy_types_energy_type" },
  { method: "GET", path: "/hp", operationId: "get_hp" },
  { method: "GET", path: "/hp/{hp}", operationId: "get_hp_hp" },
  { method: "GET", path: "/illustrators", operationId: "get_illustrators" },
  { method: "GET", path: "/illustrators/{illustrator}", operationId: "get_illustrators_illustrator" },
  { method: "GET", path: "/rarities", operationId: "get_rarities" },
  { method: "GET", path: "/rarities/{rarity}", operationId: "get_rarities_rarity" },
  { method: "GET", path: "/regulation-marks", operationId: "get_regulation_marks" },
  {
    method: "GET",
    path: "/regulation-marks/{regulation-mark}",
    operationId: "get_regulation_marks_regulation_mark",
  },
  { method: "GET", path: "/retreats", operationId: "get_retreats" },
  { method: "GET", path: "/retreats/{retreat}", operationId: "get_retreats_retreat" },
  { method: "GET", path: "/series", operationId: "get_series" },
  { method: "GET", path: "/series/{serie}", operationId: "get_series_serie" },
  { method: "GET", path: "/sets", operationId: "get_sets" },
  { method: "GET", path: "/sets/{set}", operationId: "get_sets_set" },
  { method: "GET", path: "/sets/{set}/{cardLocalId}", operationId: "get_sets_set_cardLocalId" },
  { method: "GET", path: "/stages", operationId: "get_stages" },
  { method: "GET", path: "/stages/{stage}", operationId: "get_stages_stage" },
  { method: "GET", path: "/suffixes", operationId: "get_suffixes" },
  { method: "GET", path: "/suffixes/{suffix}", operationId: "get_suffixes_suffix" },
  { method: "GET", path: "/trainer-types", operationId: "get_trainer_types" },
  { method: "GET", path: "/trainer-types/{trainer-type}", operationId: "get_trainer_types_trainer_type" },
  { method: "GET", path: "/types", operationId: "get_types" },
  { method: "GET", path: "/types/{type}", operationId: "get_types_type" },
  { method: "GET", path: "/variants", operationId: "get_variants" },
  { method: "GET", path: "/variants/{variant}", operationId: "get_variants_variant" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Languages supported by the TCGdex API. */
export type Language = "en" | "fr" | "es" | "it" | "pt";

/** A card summary as returned by list endpoints. */
export interface CardResume {
  readonly id: string;
  readonly localId: string;
  readonly name: string;
  readonly image?: string;
}

/** Weakness / resistance entry of a card. */
export interface WeakRes {
  readonly type: string;
  readonly value?: string;
}

/** One attack of a card. */
export interface CardAttack {
  readonly name: string;
  readonly cost?: readonly string[];
  readonly damage?: number;
  readonly effect?: string;
}

/** One ability of a card. */
export interface CardAbility {
  readonly name?: string;
  readonly type?: string;
  readonly effect?: string;
}

/** Print variants a card is available in. */
export interface CardVariants {
  readonly firstEdition: boolean;
  readonly holo: boolean;
  readonly normal: boolean;
  readonly reverse: boolean;
  readonly wPromo: boolean;
}

/** Format legality of a card. */
export interface CardLegal {
  readonly expanded?: boolean;
  readonly standard?: boolean;
}

/** Trainer item section of a card. */
export interface CardItem {
  readonly effect: string;
  readonly name: string;
}

/** Card count summary of a set. */
export interface SetCardCountResume {
  readonly official: number;
  readonly total: number;
}

/** Full card count of a set. */
export interface SetCardCount extends SetCardCountResume {
  readonly firstEd?: number;
  readonly holo?: number;
  readonly normal?: number;
  readonly reverse?: number;
}

/** A set summary. */
export interface SetResume {
  readonly id: string;
  readonly name: string;
  readonly logo?: string;
  readonly symbol?: string;
  readonly cardCount: SetCardCountResume;
}

/** A full set with its cards. */
export interface Set {
  readonly id: string;
  readonly name: string;
  readonly logo?: string;
  readonly symbol?: string;
  readonly cardCount: SetCardCount;
  readonly cards: readonly CardResume[];
}

/** A full card. */
export interface Card {
  readonly id: string;
  readonly localId: string;
  readonly name: string;
  readonly category: string;
  readonly rarity: string;
  readonly set: SetResume;
  readonly legal: CardLegal;
  readonly image?: string;
  readonly illustrator?: string;
  readonly description?: string;
  readonly hp?: number;
  readonly level?: number;
  readonly retreat?: number;
  readonly stage?: string;
  readonly suffix?: string;
  readonly regulationMark?: string;
  readonly trainerType?: string;
  readonly energyType?: string;
  readonly evolveFrom?: string;
  readonly dexId?: readonly number[];
  readonly types?: readonly string[];
  readonly variants?: CardVariants;
  readonly abilities?: readonly CardAbility[];
  readonly attacks?: readonly CardAttack[];
  readonly weaknesses?: readonly WeakRes[];
  readonly resistances?: readonly WeakRes[];
  readonly item?: CardItem;
}

/** A series summary. */
export interface SerieResume {
  readonly id: string;
  readonly name: string;
  readonly logo?: string;
}

/** A series with its sets. */
export interface Serie extends SerieResume {
  readonly sets: readonly SetResume[];
}

/** Generic endpoint payload containing a name and matching cards. */
export interface StringEndpoint {
  readonly name: string;
  readonly cards: readonly CardResume[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.tcgdex.net/v2/<lang>`. */
  baseUrl?: string;
  /** Language path segment used when `baseUrl` is not provided (default `en`). */
  lang?: Language;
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
}

/** Extra query parameters accepted by list endpoints. */
export interface ListQuery {
  [key: string]: QueryValue;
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

const DEFAULT_ORIGIN = "https://api.tcgdex.net";
const DEFAULT_LANG: Language = "en";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the TCGdex API.
 *
 * @example
 * const client = new OrchidClient({ lang: "en" });
 * const sets = await client.listSets();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const lang = options.lang ?? DEFAULT_LANG;
    this.baseUrl = options.baseUrl ?? `${DEFAULT_ORIGIN}/v2/${lang}`;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /cards` — fetch the list of cards. */
  listCards(query: ListQuery = {}, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>("GET", "/cards", query, options);
  }

  /** `GET /cards/{cardId}` — find a card by its global id. */
  getCard(cardId: string, options: RequestOptions = {}): Promise<Card> {
    return this.request<Card>("GET", fillPath("/cards/{cardId}", { cardId }), {}, options);
  }

  /** `GET /categories` — list card categories. */
  listCategories(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/categories", query, options);
  }

  /** `GET /categories/{category}` — list cards of a category. */
  getCategory(category: string, options: RequestOptions = {}): Promise<StringEndpoint> {
    return this.request<StringEndpoint>(
      "GET",
      fillPath("/categories/{category}", { category }),
      {},
      options
    );
  }

  /** `GET /dex-ids` — list every Pokédex id appearing in the TCG. */
  listDexIds(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/dex-ids", query, options);
  }

  /** `GET /dex-ids/{dexId}` — cards containing a Pokédex id. */
  getDexId(dexId: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>("GET", fillPath("/dex-ids/{dexId}", { dexId }), {}, options);
  }

  /** `GET /energy-types` — list energy types. */
  listEnergyTypes(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/energy-types", query, options);
  }

  /** `GET /energy-types/{energy-type}` — energy cards of a type. */
  getEnergyType(energyType: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>(
      "GET",
      fillPath("/energy-types/{energy-type}", { "energy-type": energyType }),
      {},
      options
    );
  }

  /** `GET /hp` — list every possible HP value. */
  listHp(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/hp", query, options);
  }

  /** `GET /hp/{hp}` — cards with a given HP count. */
  getHp(hp: string, options: RequestOptions = {}): Promise<StringEndpoint> {
    return this.request<StringEndpoint>("GET", fillPath("/hp/{hp}", { hp }), {}, options);
  }

  /** `GET /illustrators` — list every illustrator. */
  listIllustrators(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/illustrators", query, options);
  }

  /** `GET /illustrators/{illustrator}` — cards of an illustrator. */
  getIllustrator(illustrator: string, options: RequestOptions = {}): Promise<StringEndpoint> {
    return this.request<StringEndpoint>(
      "GET",
      fillPath("/illustrators/{illustrator}", { illustrator }),
      {},
      options
    );
  }

  /** `GET /rarities` — list card rarities. */
  listRarities(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/rarities", query, options);
  }

  /** `GET /rarities/{rarity}` — cards of a rarity. */
  getRarity(rarity: string, options: RequestOptions = {}): Promise<StringEndpoint> {
    return this.request<StringEndpoint>("GET", fillPath("/rarities/{rarity}", { rarity }), {}, options);
  }

  /** `GET /regulation-marks` — list regulation marks. */
  listRegulationMarks(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/regulation-marks", query, options);
  }

  /** `GET /regulation-marks/{regulation-mark}` — cards with a regulation mark. */
  getRegulationMark(regulationMark: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>(
      "GET",
      fillPath("/regulation-marks/{regulation-mark}", { "regulation-mark": regulationMark }),
      {},
      options
    );
  }

  /** `GET /retreats` — list retreat costs. */
  listRetreats(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/retreats", query, options);
  }

  /** `GET /retreats/{retreat}` — cards with a retreat cost. */
  getRetreat(retreat: string, options: RequestOptions = {}): Promise<StringEndpoint> {
    return this.request<StringEndpoint>("GET", fillPath("/retreats/{retreat}", { retreat }), {}, options);
  }

  /** `GET /series` — list every series. */
  listSeries(query: ListQuery = {}, options: RequestOptions = {}): Promise<SerieResume[]> {
    return this.request<SerieResume[]>("GET", "/series", query, options);
  }

  /** `GET /series/{serie}` — one series with its sets. */
  getSerie(serie: string, options: RequestOptions = {}): Promise<Serie> {
    return this.request<Serie>("GET", fillPath("/series/{serie}", { serie }), {}, options);
  }

  /** `GET /sets` — list every set. */
  listSets(query: ListQuery = {}, options: RequestOptions = {}): Promise<SetResume[]> {
    return this.request<SetResume[]>("GET", "/sets", query, options);
  }

  /** `GET /sets/{set}` — one set with its cards. */
  getSet(set: string, options: RequestOptions = {}): Promise<Set> {
    return this.request<Set>("GET", fillPath("/sets/{set}", { set }), {}, options);
  }

  /** `GET /sets/{set}/{cardLocalId}` — one card of a set by local id. */
  getSetCard(set: string, cardLocalId: string, options: RequestOptions = {}): Promise<Card> {
    return this.request<Card>(
      "GET",
      fillPath("/sets/{set}/{cardLocalId}", { set, cardLocalId }),
      {},
      options
    );
  }

  /** `GET /stages` — list every Pokémon stage. */
  listStages(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/stages", query, options);
  }

  /** `GET /stages/{stage}` — cards of a stage. */
  getStage(stage: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>("GET", fillPath("/stages/{stage}", { stage }), {}, options);
  }

  /** `GET /suffixes` — list every card suffix. */
  listSuffixes(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/suffixes", query, options);
  }

  /** `GET /suffixes/{suffix}` — cards of a suffix. */
  getSuffix(suffix: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>("GET", fillPath("/suffixes/{suffix}", { suffix }), {}, options);
  }

  /** `GET /trainer-types` — list trainer types. */
  listTrainerTypes(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/trainer-types", query, options);
  }

  /** `GET /trainer-types/{trainer-type}` — cards of a trainer type. */
  getTrainerType(trainerType: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>(
      "GET",
      fillPath("/trainer-types/{trainer-type}", { "trainer-type": trainerType }),
      {},
      options
    );
  }

  /** `GET /types` — list every card type. */
  listTypes(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/types", query, options);
  }

  /** `GET /types/{type}` — cards of a type. */
  getType(type: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>("GET", fillPath("/types/{type}", { type }), {}, options);
  }

  /** `GET /variants` — list every print variant. */
  listVariants(query: ListQuery = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/variants", query, options);
  }

  /** `GET /variants/{variant}` — cards available in a variant. */
  getVariant(variant: string, options: RequestOptions = {}): Promise<CardResume[]> {
    return this.request<CardResume[]>("GET", fillPath("/variants/{variant}", { variant }), {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
