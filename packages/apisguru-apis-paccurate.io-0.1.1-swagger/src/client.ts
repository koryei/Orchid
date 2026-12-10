/**
 * Zero-dependency TypeScript SDK for the paccurate.io cartonization API
 * (`apisguru-apis-paccurate.io-0.1.1-swagger`).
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
  { method: "POST", path: "/", operationId: "post_" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A `[height, length, width]` style vector used for points and dimensions. */
export interface Point {
  x?: number;
  y?: number;
  z?: number;
}

/** Rate table used for carton pricing optimization. */
export interface RateTable {
  basePrice?: number;
  carrier?: string;
  dimFactor?: number;
  priceIncreaseRate?: number;
  rates?: number[];
  service?: string;
  weights?: number[];
  zone?: string;
}

/** Properties shared by box types and packed boxes. */
export interface BoxProperties {
  dimensions?: Point;
  name?: string;
  price?: number;
  rateTable?: RateTable;
  weightMax?: number;
  weightTare?: number;
}

/** A box type to be used for packing. */
export type BoxType = BoxProperties;

/** Predefined box type sets. */
export type BoxTypeSet = "usps" | "fedex" | "pallet" | "customer";

/** Properties shared by item sets and packed items. */
export interface ItemProperties {
  color?: string;
  dimensions?: Point;
  name?: string;
  refId?: number;
  sequence?: string;
  weight?: number;
}

/** A set of items sharing a common type. */
export interface ItemSet extends ItemProperties {
  quantity?: number;
}

/** A specific, packed item. */
export interface Item extends ItemProperties {
  index?: number;
  message?: string;
  origin?: Point;
}

/** A completed, packed box. */
export interface Box extends BoxProperties {
  dimensionalWeight?: number;
  dimensionalWeightUsed?: boolean;
  id?: number;
  items?: Item[];
  svg?: string;
  volumeMax?: number;
  volumeRemaining?: number;
  volumeUsed?: number;
  volumeUtilization?: number;
  weightNet?: number;
  weightRemaining?: number;
  weightUsed?: number;
  weightUtilization?: number;
}

/** Rule operation kinds accepted by the packing engine. */
export type RuleOperation =
  | "exclude"
  | "exclude-all"
  | "pack-as-is"
  | "irregular"
  | "lock-orientation";

/** Rule definition for packing constraints. */
export interface Rule {
  itemRefId?: number;
  operation: RuleOperation;
  options?: Record<string, unknown>;
  parameters?: string[];
  targetItemRefIds?: number[];
}

/** Placement style for the packing engine. */
export type PlacementStyle = "default" | "corner" | "wedge" | "mound" | "orb";

/** Request body for `POST /`. */
export interface Pack {
  allowableOverhang?: number;
  boxTypeSets?: BoxTypeSet[];
  boxTypes?: BoxType[];
  cohortMax?: number;
  cohortPacking?: boolean;
  coordOrder?: number[];
  corners?: boolean;
  eye?: Point;
  imgSize?: number;
  includeImages?: boolean;
  includeScripts?: boolean;
  interlock?: boolean;
  itemSets?: ItemSet[];
  key?: string;
  layFlat?: boolean;
  maxSequenceDistance?: number;
  n?: number;
  packOrigin?: Point;
  placementStyle?: PlacementStyle;
  random?: boolean;
  randomMaxDimension?: number;
  randomMaxWeight?: number;
  rules?: Rule[];
  seed?: boolean;
  sequenceHeatMap?: boolean;
  sequenceSort?: boolean;
  template?: "demo.tmpl" | "shipapp.tmpl" | "boat.tmpl";
  usableSpace?: number;
  zone?: number;
}

/** Successful response body for `POST /`. */
export interface PackResponse {
  boxes?: Box[];
  built?: string;
  leftovers?: Item[];
  lenBoxes?: number;
  lenItems?: number;
  lenLeftovers?: number;
  packTime?: number;
  renderTime?: number;
  scripts?: string;
  styles?: string;
  svgs?: string;
  title?: string;
  totalCost?: number;
  totalTime?: number;
  version?: string;
}

/** Error payload returned for 400/422/429/500 responses. */
export interface ErrorBody {
  code: number;
  message: string;
  details?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the paccurate.io production host. */
  baseUrl?: string;
  /** Optional API key sent as the `key` field of the pack request body. */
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

const DEFAULT_BASE_URL = "https://api.paccurate.io";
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
 * Typed client for the paccurate.io cartonization API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.PACCURATE_KEY });
 * const result = await client.pack({ itemSets: [{ weight: 1, dimensions: { x: 1, y: 2, z: 3 } }] });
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

  /** `POST /` — pack items into boxes and return the full packing solution. */
  async pack(request: Pack = {}, options: RequestOptions = {}): Promise<PackResponse> {
    const body: Pack = this.apiKey === undefined ? request : { ...request, key: request.key ?? this.apiKey };
    return this.request<PackResponse>("POST", "/", body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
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
