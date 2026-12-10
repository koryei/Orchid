/**
 * Zero-dependency TypeScript SDK for the WikiPathways Webservices API
 * (`apisguru-apis-wikipathways.org-1.0-openapi`).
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
  { method: "POST", path: "/createPathway", operationId: "createPathway" },
  { method: "GET", path: "/findInteractions", operationId: "findInteractions" },
  { method: "GET", path: "/findPathwaysByLiterature", operationId: "findPathwaysByLiterature" },
  { method: "GET", path: "/findPathwaysByText", operationId: "findPathwaysByText" },
  { method: "GET", path: "/findPathwaysByXref", operationId: "findPathwaysByXref" },
  { method: "GET", path: "/getColoredPathway", operationId: "getColoredPathway" },
  { method: "GET", path: "/getCurationTagHistory", operationId: "getCurationTagHistory" },
  { method: "GET", path: "/getCurationTags", operationId: "getCurationTags" },
  { method: "GET", path: "/getCurationTagsByName", operationId: "getCurationTagsByName" },
  { method: "GET", path: "/getOntologyTermsByPathway", operationId: "getOntologyTermsByPathway" },
  { method: "GET", path: "/getPathway", operationId: "getPathway" },
  { method: "GET", path: "/getPathwayAs", operationId: "getPathwayAs" },
  { method: "GET", path: "/getPathwayHistory", operationId: "getPathwayHistory" },
  { method: "GET", path: "/getPathwayInfo", operationId: "getPathwayInfo" },
  { method: "GET", path: "/getPathwaysByOntologyTerm", operationId: "getPathwaysByOntologyTerm" },
  {
    method: "GET",
    path: "/getPathwaysByParentOntologyTerm",
    operationId: "getPathwaysByParentOntologyTerm",
  },
  { method: "GET", path: "/getRecentChanges", operationId: "getRecentChanges" },
  { method: "GET", path: "/getUserByOrcid", operationId: "getUserByOrcid" },
  { method: "GET", path: "/getXrefList", operationId: "getXrefList" },
  { method: "GET", path: "/listOrganisms", operationId: "listOrganisms" },
  { method: "GET", path: "/listPathways", operationId: "listPathways" },
  { method: "GET", path: "/login", operationId: "login" },
  { method: "GET", path: "/removeCurationTag", operationId: "removeCurationTag" },
  { method: "GET", path: "/removeOntologyTag", operationId: "removeOntologyTag" },
  { method: "GET", path: "/saveCurationTag", operationId: "saveCurationTag" },
  { method: "GET", path: "/saveOntologyTag", operationId: "saveOntologyTag" },
  { method: "GET", path: "/updatePathway", operationId: "updatePathway" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Output format accepted by every operation (`format` query parameter). */
export type ResponseFormat = "json" | "xml" | "html" | "dump" | "jpg" | "pdf";

/** JSON-compatible object returned by the API. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** JSON-compatible array returned by the API. */
export interface JsonArray extends ReadonlyArray<JsonValue> {}

/** Anything the WikiPathways webservice can return. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;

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

/** Parameters of `POST /createPathway`. */
export interface CreatePathwayParams {
  gpml: string;
  auth: string;
  username: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /findInteractions`. */
export interface FindInteractionsParams {
  query: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /findPathwaysByLiterature`. */
export interface FindPathwaysByLiteratureParams {
  query: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /findPathwaysByText`. */
export interface FindPathwaysByTextParams {
  query: string;
  species?: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /findPathwaysByXref`. */
export interface FindPathwaysByXrefParams {
  ids: readonly string[];
  codes?: readonly string[];
  format?: ResponseFormat;
}

/** Parameters of `GET /getColoredPathway`. */
export interface GetColoredPathwayParams {
  pwId: string;
  revision: string;
  graphId: readonly string[];
  color: readonly string[];
  fileType: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getCurationTagHistory`. */
export interface GetCurationTagHistoryParams {
  pwId: string;
  timestamp?: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getCurationTags`. */
export interface GetCurationTagsParams {
  pwId: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getCurationTagsByName`. */
export interface GetCurationTagsByNameParams {
  tagName: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getOntologyTermsByPathway`. */
export interface GetOntologyTermsByPathwayParams {
  pwId: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getPathway`. */
export interface GetPathwayParams {
  pwId: string;
  revision?: number;
  format?: ResponseFormat;
}

/** Parameters of `GET /getPathwayAs`. */
export interface GetPathwayAsParams {
  fileType: string;
  pwId: string;
  revision?: number;
  format?: ResponseFormat;
}

/** Parameters of `GET /getPathwayHistory`. */
export interface GetPathwayHistoryParams {
  pwId: string;
  timestamp: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getPathwayInfo`. */
export interface GetPathwayInfoParams {
  pwId: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getPathwaysByOntologyTerm`. */
export interface GetPathwaysByOntologyTermParams {
  term: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getPathwaysByParentOntologyTerm`. */
export interface GetPathwaysByParentOntologyTermParams {
  term: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getRecentChanges`. */
export interface GetRecentChangesParams {
  timestamp: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getUserByOrcid`. */
export interface GetUserByOrcidParams {
  orcid: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /getXrefList`. */
export interface GetXrefListParams {
  pwId: string;
  code: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /listOrganisms`. */
export interface ListOrganismsParams {
  format?: ResponseFormat;
}

/** Parameters of `GET /listPathways`. */
export interface ListPathwaysParams {
  organism?: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /login`. */
export interface LoginParams {
  name: string;
  pass: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /removeCurationTag`. */
export interface RemoveCurationTagParams {
  pwId: string;
  tagName: string;
  auth: string;
  username: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /removeOntologyTag`. */
export interface RemoveOntologyTagParams {
  pwId: string;
  termId: string;
  auth: string;
  user: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /saveCurationTag`. */
export interface SaveCurationTagParams {
  pwId: string;
  tagName: string;
  text: string;
  revision: number;
  auth: string;
  username: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /saveOntologyTag`. */
export interface SaveOntologyTagParams {
  pwId: string;
  term: string;
  termId: string;
  auth: string;
  user: string;
  format?: ResponseFormat;
}

/** Parameters of `GET /updatePathway`. */
export interface UpdatePathwayParams {
  pwId: string;
  description: string;
  gpml: string;
  revision: number;
  auth: string;
  username: string;
  format?: ResponseFormat;
}

const DEFAULT_BASE_URL = "https://webservice.wikipathways.org";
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

/** Join an OpenAPI `style: form, explode: false` array parameter. */
function csv(values: readonly string[] | undefined): string | undefined {
  if (values === undefined) {
    return undefined;
  }
  return values.join(",");
}

function parseBody(text: string, ok: boolean): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the WikiPathways Webservices API.
 *
 * @example
 * const client = new OrchidClient();
 * const organisms = await client.listOrganisms({ format: "json" });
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

  /** `POST /createPathway` — create a new pathway from GPML code. */
  createPathway(params: CreatePathwayParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/createPathway", {
      gpml: params.gpml,
      auth: params.auth,
      username: params.username,
      format: params.format,
    }, options);
  }

  /** `GET /findInteractions` — interactions defined for an entity. */
  findInteractions(params: FindInteractionsParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/findInteractions", {
      query: params.query,
      format: params.format,
    }, options);
  }

  /** `GET /findPathwaysByLiterature` — pathways matching a literature query. */
  findPathwaysByLiterature(
    params: FindPathwaysByLiteratureParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/findPathwaysByLiterature", {
      query: params.query,
      format: params.format,
    }, options);
  }

  /** `GET /findPathwaysByText` — pathways matching free text. */
  findPathwaysByText(
    params: FindPathwaysByTextParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/findPathwaysByText", {
      query: params.query,
      species: params.species,
      format: params.format,
    }, options);
  }

  /** `GET /findPathwaysByXref` — pathways matching cross-references. */
  findPathwaysByXref(
    params: FindPathwaysByXrefParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/findPathwaysByXref", {
      ids: csv(params.ids),
      codes: csv(params.codes),
      format: params.format,
    }, options);
  }

  /** `GET /getColoredPathway` — colored image version of a pathway. */
  getColoredPathway(
    params: GetColoredPathwayParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/getColoredPathway", {
      pwId: params.pwId,
      revision: params.revision,
      graphId: csv(params.graphId),
      color: csv(params.color),
      fileType: params.fileType,
      format: params.format,
    }, options);
  }

  /** `GET /getCurationTagHistory` — curation tag history of a pathway. */
  getCurationTagHistory(
    params: GetCurationTagHistoryParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/getCurationTagHistory", {
      pwId: params.pwId,
      timestamp: params.timestamp,
      format: params.format,
    }, options);
  }

  /** `GET /getCurationTags` — curation tags of a pathway. */
  getCurationTags(params: GetCurationTagsParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/getCurationTags", {
      pwId: params.pwId,
      format: params.format,
    }, options);
  }

  /** `GET /getCurationTagsByName` — pathways carrying a named curation tag. */
  getCurationTagsByName(
    params: GetCurationTagsByNameParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/getCurationTagsByName", {
      tagName: params.tagName,
      format: params.format,
    }, options);
  }

  /** `GET /getOntologyTermsByPathway` — ontology terms of a pathway. */
  getOntologyTermsByPathway(
    params: GetOntologyTermsByPathwayParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/getOntologyTermsByPathway", {
      pwId: params.pwId,
      format: params.format,
    }, options);
  }

  /** `GET /getPathway` — full pathway GPML. */
  getPathway(params: GetPathwayParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/getPathway", {
      pwId: params.pwId,
      revision: params.revision,
      format: params.format,
    }, options);
  }

  /** `GET /getPathwayAs` — pathway converted to a file format. */
  getPathwayAs(params: GetPathwayAsParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/getPathwayAs", {
      fileType: params.fileType,
      pwId: params.pwId,
      revision: params.revision,
      format: params.format,
    }, options);
  }

  /** `GET /getPathwayHistory` — revision history of a pathway. */
  getPathwayHistory(
    params: GetPathwayHistoryParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/getPathwayHistory", {
      pwId: params.pwId,
      timestamp: params.timestamp,
      format: params.format,
    }, options);
  }

  /** `GET /getPathwayInfo` — general pathway metadata. */
  getPathwayInfo(params: GetPathwayInfoParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/getPathwayInfo", {
      pwId: params.pwId,
      format: params.format,
    }, options);
  }

  /** `GET /getPathwaysByOntologyTerm` — pathways annotated with a term. */
  getPathwaysByOntologyTerm(
    params: GetPathwaysByOntologyTermParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/getPathwaysByOntologyTerm", {
      term: params.term,
      format: params.format,
    }, options);
  }

  /** `GET /getPathwaysByParentOntologyTerm` — pathways annotated with a term or its children. */
  getPathwaysByParentOntologyTerm(
    params: GetPathwaysByParentOntologyTermParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/getPathwaysByParentOntologyTerm", {
      term: params.term,
      format: params.format,
    }, options);
  }

  /** `GET /getRecentChanges` — recently changed pathways. */
  getRecentChanges(params: GetRecentChangesParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/getRecentChanges", {
      timestamp: params.timestamp,
      format: params.format,
    }, options);
  }

  /** `GET /getUserByOrcid` — user lookup by ORCID. */
  getUserByOrcid(params: GetUserByOrcidParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/getUserByOrcid", {
      orcid: params.orcid,
      format: params.format,
    }, options);
  }

  /** `GET /getXrefList` — cross-reference identifiers of a pathway. */
  getXrefList(params: GetXrefListParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/getXrefList", {
      pwId: params.pwId,
      code: params.code,
      format: params.format,
    }, options);
  }

  /** `GET /listOrganisms` — organisms covered by WikiPathways. */
  listOrganisms(params: ListOrganismsParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/listOrganisms", { format: params.format }, options);
  }

  /** `GET /listPathways` — pathways, optionally filtered by organism. */
  listPathways(params: ListPathwaysParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/listPathways", {
      organism: params.organism,
      format: params.format,
    }, options);
  }

  /** `GET /login` — start an authenticated session. */
  login(params: LoginParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/login", {
      name: params.name,
      pass: params.pass,
      format: params.format,
    }, options);
  }

  /** `GET /removeCurationTag` — remove a curation tag from a pathway. */
  removeCurationTag(
    params: RemoveCurationTagParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/removeCurationTag", {
      pwId: params.pwId,
      tagName: params.tagName,
      auth: params.auth,
      username: params.username,
      format: params.format,
    }, options);
  }

  /** `GET /removeOntologyTag` — remove an ontology tag from a pathway. */
  removeOntologyTag(
    params: RemoveOntologyTagParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/removeOntologyTag", {
      pwId: params.pwId,
      termId: params.termId,
      auth: params.auth,
      user: params.user,
      format: params.format,
    }, options);
  }

  /** `GET /saveCurationTag` — apply a curation tag to a pathway. */
  saveCurationTag(params: SaveCurationTagParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/saveCurationTag", {
      pwId: params.pwId,
      tagName: params.tagName,
      text: params.text,
      revision: params.revision,
      auth: params.auth,
      username: params.username,
      format: params.format,
    }, options);
  }

  /** `GET /saveOntologyTag` — apply an ontology tag to a pathway. */
  saveOntologyTag(params: SaveOntologyTagParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/saveOntologyTag", {
      pwId: params.pwId,
      term: params.term,
      termId: params.termId,
      auth: params.auth,
      user: params.user,
      format: params.format,
    }, options);
  }

  /** `GET /updatePathway` — update a pathway with new GPML. */
  updatePathway(params: UpdatePathwayParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/updatePathway", {
      pwId: params.pwId,
      description: params.description,
      gpml: params.gpml,
      revision: params.revision,
      auth: params.auth,
      username: params.username,
      format: params.format,
    }, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<JsonValue> {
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
        headers.set("Accept", "application/json, application/xml;q=0.9, text/plain;q=0.8");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
