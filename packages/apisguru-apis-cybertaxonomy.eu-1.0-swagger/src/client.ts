/**
 * Zero-dependency TypeScript SDK for the EU BON UTIS taxonomy API
 * (`apisguru-apis-cybertaxonomy.eu-1.0-swagger`).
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
  { method: "GET", path: "/capabilities", operationId: "capabilities" },
  { method: "GET", path: "/search", operationId: "search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Search modes supported by the UTIS search endpoint. */
export type SearchMode =
  | "scientificNameExact"
  | "scientificNameLike"
  | "vernacularNameExact"
  | "vernacularNameLike"
  | "findByIdentifier";

/** Atomised (parsed) form of a taxon name. */
export interface AtomisedName {
  genusOrUninomial?: string;
  infragenericEpithet?: string;
  infraspecificEpithet?: string;
  specificEpithet?: string;
}

/** Nomenclatural information for a taxon name. */
export interface TaxonName {
  atomisedName?: AtomisedName;
  authorship?: string;
  canonicalName?: string;
  nomenclaturalReference?: string;
  rank?: string;
  scientificName?: string;
}

/** A source record backing a name or taxon. */
export interface Source {
  datasetName?: string;
  identifier?: string;
  name?: string;
  title?: string;
  url?: string;
}

/** An element of the taxonomic hierarchy of a taxon. */
export interface HigherClassificationElement {
  rank?: string;
  scientificName?: string;
  taxonID?: string;
}

/** An accepted taxon as returned by a checklist provider. */
export interface Taxon {
  accordingTo?: string;
  higherClassification?: HigherClassificationElement[];
  identifier?: string;
  sources?: Source[];
  taxonName?: TaxonName;
  taxonomicStatus?: string;
  url?: string;
}

/** A synonym of an accepted taxon. */
export interface Synonym {
  accordingTo?: string;
  sources?: Source[];
  taxonName?: TaxonName;
  taxonomicStatus?: string;
  url?: string;
}

/** Alternative names (vernacular or other) attached to a record. */
export interface OtherNames {
  sources?: Source[];
  taxonName?: TaxonName;
  url?: string;
}

/** Per-checklist client status for one provider. */
export interface ClientStatus {
  checklistId?: string;
  duration?: number;
  statusMessage?: string;
}

/** The echoed request of a search. */
export interface SearchRequest {
  addSynonymy?: boolean;
  queryString?: string;
  searchMode?: string;
}

/** One matching response record from a checklist provider. */
export interface SearchResponse {
  checklist?: string;
  checklistCitation?: string;
  checklistId?: string;
  checklistUrl?: string;
  checklistVersion?: string;
  matchingNameString?: string;
  matchingNameType?: "TAXON" | "SYNONYM" | "VERNACULAR_NAME" | "OTHER_NAME";
  otherNames?: OtherNames[];
  synonyms?: Synonym[];
  taxon?: Taxon;
  vernacularNames?: string[];
}

/** One query block of a UTIS response message. */
export interface Query {
  clientStatus?: ClientStatus[];
  request?: SearchRequest;
  response?: SearchResponse[];
}

/** The envelope returned by `GET /search`. */
export interface TnrMsg {
  query?: Query[];
}

/** Metadata about one service provider exposed by `GET /capabilities`. */
export interface ServiceProviderInfo {
  copyrightUrl?: string;
  documentationUrl?: string;
  id?: string;
  label?: string;
  searchModes?: string[];
  subChecklists?: ServiceProviderInfo[];
  version?: string;
}

/** Parameters accepted by {@link OrchidClient.search}. */
export interface SearchParams {
  /** The scientific name, vernacular name or identifier to search for. */
  query: string;
  /** Comma separated provider ids, parents may be nested as `parent[sub1,sub2]`. */
  providers?: string;
  /** One of the supported search modes (default `scientificNameExact`). */
  searchMode?: SearchMode;
  /** Include the synonymy of the accepted taxon in the response. */
  addSynonymy?: boolean;
  /** Maximum milliseconds to wait for provider responses (0 waits forever). */
  timeout?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "http://cybertaxonomy.eu/eu-bon/utis/1.0";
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
 * Typed client for the EU BON UTIS taxonomy API.
 *
 * @example
 * const client = new OrchidClient();
 * const providers = await client.capabilities();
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /capabilities` — metadata about every available checklist provider. */
  async capabilities(options: RequestOptions = {}): Promise<ServiceProviderInfo[]> {
    return this.request<ServiceProviderInfo[]>("GET", "/capabilities", {}, options);
  }

  /** `GET /search` — search taxa across the configured checklist providers. */
  async search(params: SearchParams, options: RequestOptions = {}): Promise<TnrMsg> {
    if (params.query.length === 0) {
      throw new Error("search requires a non-empty query");
    }
    return this.request<TnrMsg>(
      "GET",
      "/search",
      {
        query: params.query,
        providers: params.providers,
        searchMode: params.searchMode,
        addSynonymy: params.addSynonymy,
        timeout: params.timeout,
      },
      options
    );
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
