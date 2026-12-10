/**
 * Zero-dependency TypeScript SDK for the FunTranslations API
 * (`apisguru-apis-funtranslations.com-index-2.3-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the FunTranslations OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/translate/braille", operationId: "translateBraille" },
  { method: "GET", path: "/translate/braille/dots", operationId: "translateBrailleDots" },
  { method: "GET", path: "/translate/braille/html", operationId: "translateBrailleHtml" },
  { method: "GET", path: "/translate/braille/image", operationId: "translateBrailleImage" },
  { method: "GET", path: "/translate/braille/unicode", operationId: "translateBrailleUnicode" },
  { method: "GET", path: "/translate/brooklyn", operationId: "translateBrooklyn" },
  { method: "GET", path: "/translate/chef", operationId: "translateChef" },
  { method: "GET", path: "/translate/cheunh", operationId: "translateCheunh" },
  { method: "GET", path: "/translate/cockney", operationId: "translateCockney" },
  { method: "GET", path: "/translate/dolan", operationId: "translateDolan" },
  { method: "GET", path: "/translate/dothraki", operationId: "translateDothraki" },
  { method: "GET", path: "/translate/ermahgerd", operationId: "translateErmahgerd" },
  { method: "GET", path: "/translate/ferblatin", operationId: "translateFerbLatin" },
  { method: "GET", path: "/translate/fudd", operationId: "translateFudd" },
  { method: "GET", path: "/translate/gungan", operationId: "translateGungan" },
  { method: "GET", path: "/translate/huttese", operationId: "translateHuttese" },
  { method: "GET", path: "/translate/jive", operationId: "translateJive" },
  { method: "GET", path: "/translate/klingon", operationId: "translateKlingon" },
  { method: "GET", path: "/translate/mandalorian", operationId: "translateMandalorian" },
  { method: "GET", path: "/translate/minion", operationId: "translateMinion" },
  { method: "GET", path: "/translate/morse", operationId: "translateMorse" },
  { method: "GET", path: "/translate/morse/audio", operationId: "translateMorseAudio" },
  { method: "GET", path: "/translate/morse2english", operationId: "translateMorseToEnglish" },
  { method: "GET", path: "/translate/oldenglish", operationId: "translateOldEnglish" },
  { method: "GET", path: "/translate/piglatin", operationId: "translatePigLatin" },
  { method: "GET", path: "/translate/pirate", operationId: "translatePirate" },
  { method: "GET", path: "/translate/quneya", operationId: "translateQuenya" },
  { method: "GET", path: "/translate/shakespeare", operationId: "translateShakespeare" },
  { method: "GET", path: "/translate/sindarin", operationId: "translateSindarin" },
  { method: "GET", path: "/translate/sith", operationId: "translateSith" },
  { method: "GET", path: "/translate/uk2us", operationId: "translateUkToUs" },
  { method: "GET", path: "/translate/us2uk", operationId: "translateUsToUk" },
  { method: "GET", path: "/translate/valspeak", operationId: "translateValspeak" },
  { method: "GET", path: "/translate/valyrian", operationId: "translateValyrian" },
  { method: "GET", path: "/translate/vulcan", operationId: "translateVulcan" },
  { method: "GET", path: "/translate/yoda", operationId: "translateYoda" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Translation direction metadata returned by the service. */
export interface TranslationMeta {
  readonly source?: string;
  readonly destination?: string;
}

/** Payload of a successful translation. */
export interface TranslationContents {
  readonly translated?: unknown;
  readonly text?: string;
  readonly translation?: TranslationMeta | string;
  readonly speed?: string;
  readonly tone?: string;
}

/** Envelope returned by every FunTranslations endpoint. */
export interface TranslationResponse {
  readonly success?: { readonly total?: number };
  readonly contents?: TranslationContents;
  readonly error?: { readonly code?: number; readonly message?: string };
}

/** Parameters of `GET /translate/morse/audio`. */
export interface MorseAudioParams {
  readonly text: string;
  /** Audio speed in words per minute. */
  readonly speed: number;
  /** Audio tone frequency in Hz. */
  readonly tone: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API secret sent as the `X-Funtranslations-Api-Secret` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "http://api.funtranslations.com";
const API_SECRET_HEADER = "X-Funtranslations-Api-Secret";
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

/**
 * Typed client for the FunTranslations API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.FUNTRANSLATIONS_KEY });
 * const yoda = await client.translateYoda("Master Obiwan has lost a planet.");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /translate/braille` — English to Braille display characters. */
  translateBraille(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/braille", text, options);
  }

  /** `GET /translate/braille/dots` — which Braille dots are enabled per character. */
  translateBrailleDots(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/braille/dots", text, options);
  }

  /** `GET /translate/braille/html` — English to Braille HTML entities. */
  translateBrailleHtml(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/braille/html", text, options);
  }

  /** `GET /translate/braille/image` — English to Braille image markup. */
  translateBrailleImage(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/braille/image", text, options);
  }

  /** `GET /translate/braille/unicode` — English to Braille Unicode characters. */
  translateBrailleUnicode(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/braille/unicode", text, options);
  }

  /** `GET /translate/brooklyn` — English to Brooklyn speak. */
  translateBrooklyn(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/brooklyn", text, options);
  }

  /** `GET /translate/chef` — English to Swedish Chef speak. */
  translateChef(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/chef", text, options);
  }

  /** `GET /translate/cheunh` — English to Star Wars Cheunh. */
  translateCheunh(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/cheunh", text, options);
  }

  /** `GET /translate/cockney` — English to Cockney speak. */
  translateCockney(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/cockney", text, options);
  }

  /** `GET /translate/dolan` — English to Dolan speak. */
  translateDolan(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/dolan", text, options);
  }

  /** `GET /translate/dothraki` — English to Dothraki. */
  translateDothraki(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/dothraki", text, options);
  }

  /** `GET /translate/ermahgerd` — English to ERMAHGERD. */
  translateErmahgerd(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/ermahgerd", text, options);
  }

  /** `GET /translate/ferblatin` — English to Ferb Latin. */
  translateFerbLatin(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/ferblatin", text, options);
  }

  /** `GET /translate/fudd` — English to Elmer Fudd speak. */
  translateFudd(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/fudd", text, options);
  }

  /** `GET /translate/gungan` — English to Star Wars Gungan. */
  translateGungan(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/gungan", text, options);
  }

  /** `GET /translate/huttese` — English to Star Wars Huttese. */
  translateHuttese(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/huttese", text, options);
  }

  /** `GET /translate/jive` — English to Jive speak. */
  translateJive(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/jive", text, options);
  }

  /** `GET /translate/klingon` — English to Star Trek Klingon. */
  translateKlingon(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/klingon", text, options);
  }

  /** `GET /translate/mandalorian` — English to Star Wars Mandalorian. */
  translateMandalorian(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/mandalorian", text, options);
  }

  /** `GET /translate/minion` — English to Minion speak. */
  translateMinion(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/minion", text, options);
  }

  /** `GET /translate/morse` — English to Morse code. */
  translateMorse(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/morse", text, options);
  }

  /** `GET /translate/morse/audio` — English to Morse code audio. */
  translateMorseAudio(params: MorseAudioParams, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.request<TranslationResponse>(
      "GET",
      "/translate/morse/audio",
      { text: params.text, speed: params.speed, tone: params.tone },
      options
    );
  }

  /** `GET /translate/morse2english` — Morse code to English. */
  translateMorseToEnglish(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/morse2english", text, options);
  }

  /** `GET /translate/oldenglish` — English to Old English. */
  translateOldEnglish(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/oldenglish", text, options);
  }

  /** `GET /translate/piglatin` — English to Pig Latin. */
  translatePigLatin(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/piglatin", text, options);
  }

  /** `GET /translate/pirate` — English to Pirate speak. */
  translatePirate(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/pirate", text, options);
  }

  /** `GET /translate/quneya` — English to Elvish Quenya. */
  translateQuenya(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/quneya", text, options);
  }

  /** `GET /translate/shakespeare` — English to Shakespeare English. */
  translateShakespeare(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/shakespeare", text, options);
  }

  /** `GET /translate/sindarin` — English to Elvish Sindarin. */
  translateSindarin(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/sindarin", text, options);
  }

  /** `GET /translate/sith` — English to Sith speak. */
  translateSith(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/sith", text, options);
  }

  /** `GET /translate/uk2us` — UK English to US English. */
  translateUkToUs(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/uk2us", text, options);
  }

  /** `GET /translate/us2uk` — US English to UK English. */
  translateUsToUk(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/us2uk", text, options);
  }

  /** `GET /translate/valspeak` — English to Valley speak. */
  translateValspeak(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/valspeak", text, options);
  }

  /** `GET /translate/valyrian` — English to Valyrian. */
  translateValyrian(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/valyrian", text, options);
  }

  /** `GET /translate/vulcan` — English to Star Trek Vulcan. */
  translateVulcan(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/vulcan", text, options);
  }

  /** `GET /translate/yoda` — English to Yoda speak. */
  translateYoda(text: string, options: RequestOptions = {}): Promise<TranslationResponse> {
    return this.text("/translate/yoda", text, options);
  }

  private text(path: string, text: string, options: RequestOptions): Promise<TranslationResponse> {
    return this.request<TranslationResponse>("GET", path, { text }, options);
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
        if (this.apiKey !== undefined) {
          headers.set(API_SECRET_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const body = await response.text();
        const parsed = parseBody(body, response.ok);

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
