/**
 * Zero-dependency TypeScript SDK for the Halo API Profile service
 * (`apisguru-apis-haloapi.com-profile-1.0-swagger`).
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
  { method: "GET", path: "/h5/profiles/{player}/appearance", operationId: "Halo-5-Player-Appearance" },
  { method: "GET", path: "/h5/profiles/{player}/emblem", operationId: "Halo-5-Player-Emblem-Image" },
  { method: "GET", path: "/h5/profiles/{player}/spartan", operationId: "Halo-5-Player-Spartan-Image" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ISO 8601 combined date and time wrapper returned by the Profile API. */
export interface Iso8601Date {
  readonly ISO8601Date?: string;
}

/** Company membership of a player; `null` when the player belongs to none. */
export interface Company {
  readonly Id?: string;
  readonly Name?: string;
}

/** Appearance information for a Halo 5 player. */
export interface PlayerAppearance {
  readonly Gamertag?: string;
  readonly LastModifiedUtc?: Iso8601Date;
  readonly FirstModifiedUtc?: Iso8601Date;
  readonly ServiceTag?: string;
  readonly Company?: Company | null;
}

/** Image size in pixels accepted by the emblem and spartan endpoints. */
export type ImageSize = 95 | 128 | 190 | 256 | 512;

/** Crop window accepted by the spartan image endpoint. */
export type SpartanCrop = "full" | "portrait";

/** Shared parameters accepted by every operation. */
export interface CommonParams {
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  subscriptionKey?: string;
  /** Subscription key sent as the `subscription-key` query parameter. */
  subscriptionKeyQuery?: string;
}

/** Parameters accepted by {@link ProfileClient.getPlayerAppearance}. */
export interface AppearanceParams extends CommonParams {
  /** The player's Gamertag. */
  player: string;
}

/** Parameters accepted by {@link ProfileClient.getPlayerEmblem}. */
export interface EmblemParams extends CommonParams {
  /** The player's Gamertag. */
  player: string;
  /** Optional image size in pixels: 95, 128, 190, 256 or 512. */
  size?: ImageSize;
}

/** Parameters accepted by {@link ProfileClient.getPlayerSpartan}. */
export interface SpartanParams extends EmblemParams {
  /** Optional crop window: `full` (default) or `portrait`. */
  crop?: SpartanCrop;
}

/** Constructor options for {@link ProfileClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key applied to every request (header form). */
  subscriptionKey?: string;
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

const DEFAULT_BASE_URL = "https://www.haloapi.com/profile";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_KEY_HEADER = "Ocp-Apim-Subscription-Key";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a single path segment, refusing traversal sequences. */
function encodeSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (trimmed === "." || trimmed === ".." || /[\\/]/.test(trimmed)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(trimmed);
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
 * Typed client for the Halo API Profile service.
 *
 * @example
 * const client = new ProfileClient({ subscriptionKey: "..." });
 * const appearance = await client.getPlayerAppearance({ player: "Master Chief" });
 */
export class ProfileClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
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

  /** Path of the appearance endpoint for a given player. */
  appearancePath(player: string): string {
    return `/h5/profiles/${encodeSegment(player)}/appearance`;
  }

  /** Path of the emblem endpoint for a given player. */
  emblemPath(player: string): string {
    return `/h5/profiles/${encodeSegment(player)}/emblem`;
  }

  /** Path of the spartan endpoint for a given player. */
  spartanPath(player: string): string {
    return `/h5/profiles/${encodeSegment(player)}/spartan`;
  }

  /** `GET /h5/profiles/{player}/appearance` — appearance information for a player. */
  async getPlayerAppearance(
    params: AppearanceParams,
    options: RequestOptions = {}
  ): Promise<PlayerAppearance> {
    const response = await this.send("GET", this.appearancePath(params.player), this.authQuery(params), params, options, "application/json");
    return parseBody(await response.text(), true) as PlayerAppearance;
  }

  /** `GET /h5/profiles/{player}/emblem` — redirect to the player's emblem image. */
  async getPlayerEmblem(params: EmblemParams, options: RequestOptions = {}): Promise<Response> {
    const query = { ...this.authQuery(params), size: params.size };
    return this.send("GET", this.emblemPath(params.player), query, params, options, "image/*");
  }

  /** `GET /h5/profiles/{player}/spartan` — redirect to the player's Spartan image. */
  async getPlayerSpartan(params: SpartanParams, options: RequestOptions = {}): Promise<Response> {
    const query = { ...this.authQuery(params), size: params.size, crop: params.crop };
    return this.send("GET", this.spartanPath(params.player), query, params, options, "image/*");
  }

  private authQuery(params: CommonParams): Record<string, QueryValue> {
    return { "subscription-key": params.subscriptionKeyQuery };
  }

  private requestHeaders(params: CommonParams, accept: string): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", accept);
    const key = params.subscriptionKey ?? this.subscriptionKey;
    if (key !== undefined && key.length > 0) {
      headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(key));
    }
    return headers;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    params: CommonParams,
    options: RequestOptions,
    accept: string
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.requestHeaders(params, accept);
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          redirect: "manual",
        });
        if (response.ok || response.status === 302) {
          return response;
        }
        const parsed = parseBody(await response.text(), false);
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

/** Convenience factory mirroring `new ProfileClient(options)`. */
export function createClient(options: ClientOptions = {}): ProfileClient {
  return new ProfileClient(options);
}
