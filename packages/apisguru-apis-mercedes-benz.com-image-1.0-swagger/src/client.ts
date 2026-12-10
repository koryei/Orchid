/**
 * Zero-dependency TypeScript SDK for the Mercedes-Benz Vehicle Image API
 * (`apisguru-apis-mercedes-benz.com-image-1.0-swagger`).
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
  { method: "GET", path: "/{finorvin}/components", operationId: "imageComponentsGET" },
  { method: "GET", path: "/{finorvin}/components/engine", operationId: "imageComponentsEngineGET" },
  { method: "GET", path: "/{finorvin}/components/equipments", operationId: "imageComponentsEquipmentsGET" },
  { method: "GET", path: "/{finorvin}/components/paint", operationId: "imageComponentsPaintGET" },
  { method: "GET", path: "/{finorvin}/components/rim", operationId: "imageComponentsRimGET" },
  { method: "GET", path: "/{finorvin}/components/trim", operationId: "imageComponentsTrimGET" },
  { method: "GET", path: "/{finorvin}/components/upholstery", operationId: "imageComponentsUpholsteryGET" },
  { method: "GET", path: "/{finorvin}/vehicle", operationId: "imageVehicleGET" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error object returned by the API on failures. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly message?: string;
}

/** An object describing an image URL. */
export interface ImageUrl {
  readonly url?: string;
}

/** An object describing a list of image URLs. */
export interface ImageUrlArray {
  readonly urls?: readonly string[];
}

/** An object describing an image URL that may carry an error for that material. */
export interface ImageUrlWithError {
  readonly url?: string;
  readonly error?: ApiErrorBody;
}

/** An equipment code with a corresponding image URL. */
export interface CodeImage {
  readonly code?: string;
  readonly url?: string;
}

/** The upper (paint2) and lower (paint1) paint of the vehicle. */
export interface Paints {
  readonly lowerPaint?: CodeImage;
  readonly upperPaint?: CodeImage;
}

/** A map of equipment codes to their image URLs. */
export type EquipmentMap = Readonly<Record<string, ImageUrlArray>>;

/** A set of URLs pointing to images of the vehicle components. */
export interface Components {
  readonly engine?: ImageUrl;
  readonly equipments?: EquipmentMap;
  readonly paint?: Paints;
  readonly rim?: CodeImage;
  readonly trim?: CodeImage;
  readonly upholstery?: CodeImage;
}

/** Response of `GET /{finorvin}/components`. */
export interface ComponentsResponse {
  readonly components?: Components;
}

/** Response of `GET /{finorvin}/components/engine`. */
export interface EngineResponse {
  readonly engine?: ImageUrl;
}

/** Response of `GET /{finorvin}/components/equipments`. */
export interface EquipmentResponse {
  readonly equipments: EquipmentMap;
}

/** Response of `GET /{finorvin}/components/paint`. */
export interface PaintResponse {
  readonly paint?: Paints;
}

/** Response of `GET /{finorvin}/components/rim`. */
export interface RimResponse {
  readonly rim?: CodeImage;
}

/** Response of `GET /{finorvin}/components/trim`. */
export interface TrimResponse {
  readonly trim?: CodeImage;
}

/** Response of `GET /{finorvin}/components/upholstery`. */
export interface UpholsteryResponse {
  readonly upholstery?: CodeImage;
}

/** Response of `GET /{finorvin}/vehicle`. */
export interface VehicleResponse {
  readonly vehicle: Readonly<Record<string, ImageUrlWithError>>;
}

/** Parameters shared by every operation. */
export interface FinOrVinParams {
  /** The FIN or VIN of one specific vehicle. */
  finorvin: string;
  /** API key sent as the `apiKey` query parameter. */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.getVehicle}. */
export interface VehicleParams extends FinOrVinParams {
  /** Comma separated perspective list, e.g. `EXT000,EXT010,INT1`. */
  perspectives?: string;
  /** `true` for images with the roof open (cabrios only). */
  roofOpen?: boolean;
  /** `true` for a darker background with headlights on. */
  night?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `apiKey` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.mercedes-benz.com/image_tryout/v1/vehicles";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Mercedes-Benz Vehicle Image API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const vehicle = await client.getVehicle({ finorvin: "WDD2130331A123456" });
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

  /** `GET /{finorvin}/components` — component image URLs of a vehicle. */
  async getComponents(params: FinOrVinParams, options: RequestOptions = {}): Promise<ComponentsResponse> {
    return this.request<ComponentsResponse>("GET", this.componentsPath(params.finorvin), this.keyQuery(params.apiKey), options);
  }

  /** `GET /{finorvin}/components/engine` — engine image URL. */
  async getEngine(params: FinOrVinParams, options: RequestOptions = {}): Promise<EngineResponse> {
    return this.request<EngineResponse>("GET", `${this.componentsPath(params.finorvin)}/engine`, this.keyQuery(params.apiKey), options);
  }

  /** `GET /{finorvin}/components/equipments` — equipment image URLs. */
  async getEquipments(params: FinOrVinParams, options: RequestOptions = {}): Promise<EquipmentResponse> {
    return this.request<EquipmentResponse>(
      "GET",
      `${this.componentsPath(params.finorvin)}/equipments`,
      this.keyQuery(params.apiKey),
      options
    );
  }

  /** `GET /{finorvin}/components/paint` — paint image URLs. */
  async getPaint(params: FinOrVinParams, options: RequestOptions = {}): Promise<PaintResponse> {
    return this.request<PaintResponse>("GET", `${this.componentsPath(params.finorvin)}/paint`, this.keyQuery(params.apiKey), options);
  }

  /** `GET /{finorvin}/components/rim` — rim image URL. */
  async getRim(params: FinOrVinParams, options: RequestOptions = {}): Promise<RimResponse> {
    return this.request<RimResponse>("GET", `${this.componentsPath(params.finorvin)}/rim`, this.keyQuery(params.apiKey), options);
  }

  /** `GET /{finorvin}/components/trim` — trim image URL. */
  async getTrim(params: FinOrVinParams, options: RequestOptions = {}): Promise<TrimResponse> {
    return this.request<TrimResponse>("GET", `${this.componentsPath(params.finorvin)}/trim`, this.keyQuery(params.apiKey), options);
  }

  /** `GET /{finorvin}/components/upholstery` — upholstery image URLs. */
  async getUpholstery(params: FinOrVinParams, options: RequestOptions = {}): Promise<UpholsteryResponse> {
    return this.request<UpholsteryResponse>(
      "GET",
      `${this.componentsPath(params.finorvin)}/upholstery`,
      this.keyQuery(params.apiKey),
      options
    );
  }

  /** `GET /{finorvin}/vehicle` — vehicle images for the requested perspectives. */
  async getVehicle(params: VehicleParams, options: RequestOptions = {}): Promise<VehicleResponse> {
    return this.request<VehicleResponse>(
      "GET",
      `/${sanitizePathSegment(params.finorvin)}/vehicle`,
      {
        perspectives: params.perspectives,
        roofOpen: params.roofOpen,
        night: params.night,
        ...this.keyQuery(params.apiKey),
      },
      options
    );
  }

  private componentsPath(finorvin: string): string {
    return `/${sanitizePathSegment(finorvin)}/components`;
  }

  private keyQuery(apiKey: string | undefined): Record<string, QueryValue> {
    const key = apiKey ?? this.apiKey;
    return key === undefined ? {} : { apiKey: key };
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
