/**
 * Zero-dependency TypeScript SDK for the INPE Dados Abertos (Queimadas) API
 * (`apisguru-apis-inpe.br-dados-abertos-1.0-swagger`).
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
  { method: "GET", path: "/auxiliar/estados", operationId: "get_estados_auxiliar_resource" },
  { method: "GET", path: "/auxiliar/municipios", operationId: "get_municipios_auxiliar_resource" },
  { method: "GET", path: "/auxiliar/paises", operationId: "get_paises_auxiliar_resource" },
  { method: "GET", path: "/auxiliar/satelites", operationId: "get_satelite_auxiliar_resource" },
  { method: "GET", path: "/focos/", operationId: "get_focos_resource" },
  { method: "GET", path: "/focos/count", operationId: "get_focos_count_resource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A record returned by one of the auxiliary endpoints (`/auxiliar/*`). */
export interface AuxiliaryRecord {
  readonly [key: string]: unknown;
}

/** A single hot-pixel (foco de calor) record returned by `GET /focos/`. */
export interface Foco {
  readonly [key: string]: unknown;
}

/** Parameters accepted by `GET /auxiliar/estados`. */
export interface EstadosParams {
  pais_id?: readonly number[];
}

/** Parameters accepted by `GET /auxiliar/municipios`. */
export interface MunicipiosParams {
  pais_id: number;
  estado_id?: readonly number[];
}

/** Parameters shared by `GET /focos/` and `GET /focos/count`. */
export interface FocosFilterParams {
  pais_id?: number;
  estado_id?: number;
  municipio_id?: number;
  satelite?: string | readonly string[];
}

/** Parameters accepted by `GET /focos/` (adds the optional `X-Fields` mask header). */
export interface FocosParams extends FocosFilterParams {
  fields?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document (`/api`). */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://queimadas.dgi.inpe.br/api";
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

function joinInts(values: readonly number[] | undefined): string | undefined {
  if (values === undefined || values.length === 0) {
    return undefined;
  }
  return values.map((value) => String(value)).join(",");
}

function joinStrings(values: string | readonly string[] | undefined): string | undefined {
  if (values === undefined) {
    return undefined;
  }
  if (typeof values === "string") {
    return values;
  }
  if (values.length === 0) {
    return undefined;
  }
  return values.join(",");
}

/**
 * Typed client for the INPE Dados Abertos (Queimadas) API.
 *
 * @example
 * const client = new OrchidClient();
 * const satelites = await client.getSatelites();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (!url.pathname.startsWith(new URL(base).pathname)) {
      throw new Error("URL path traversal outside base path (blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /auxiliar/estados` — states used to filter hot pixels. */
  async getEstados(params: EstadosParams = {}, options: RequestOptions = {}): Promise<AuxiliaryRecord[]> {
    return this.request<AuxiliaryRecord[]>(
      "GET",
      "/auxiliar/estados",
      { pais_id: joinInts(params.pais_id) },
      options
    );
  }

  /** `GET /auxiliar/municipios` — municipalities used to filter hot pixels. */
  async getMunicipios(params: MunicipiosParams, options: RequestOptions = {}): Promise<AuxiliaryRecord[]> {
    return this.request<AuxiliaryRecord[]>(
      "GET",
      "/auxiliar/municipios",
      { pais_id: params.pais_id, estado_id: joinInts(params.estado_id) },
      options
    );
  }

  /** `GET /auxiliar/paises` — countries used to filter hot pixels. */
  async getPaises(options: RequestOptions = {}): Promise<AuxiliaryRecord[]> {
    return this.request<AuxiliaryRecord[]>("GET", "/auxiliar/paises", {}, options);
  }

  /** `GET /auxiliar/satelites` — satellites used to filter hot pixels. */
  async getSatelites(options: RequestOptions = {}): Promise<AuxiliaryRecord[]> {
    return this.request<AuxiliaryRecord[]>("GET", "/auxiliar/satelites", {}, options);
  }

  /** `GET /focos/` — hot-pixel records matching the given filters. */
  async getFocos(params: FocosParams = {}, options: RequestOptions = {}): Promise<Foco[]> {
    return this.request<Foco[]>(
      "GET",
      "/focos/",
      {
        pais_id: params.pais_id,
        estado_id: params.estado_id,
        municipio_id: params.municipio_id,
        satelite: joinStrings(params.satelite),
      },
      { ...options, fields: params.fields }
    );
  }

  /** `GET /focos/count` — number of hot pixels matching the given filters. */
  async getFocosCount(params: FocosFilterParams = {}, options: RequestOptions = {}): Promise<number> {
    return this.request<number>(
      "GET",
      "/focos/count",
      {
        pais_id: params.pais_id,
        estado_id: params.estado_id,
        municipio_id: params.municipio_id,
        satelite: joinStrings(params.satelite),
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions & { fields?: string | undefined }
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
        if (options.fields !== undefined) {
          headers.set("X-Fields", sanitizeHeaderValue(options.fields));
        }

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
