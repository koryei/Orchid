/**
 * Zero-dependency TypeScript SDK for the CROssBAR Data API
 * (`apisguru-apis-ebi.ac.uk-1.0-swagger`).
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every user-controlled value is validated before it reaches a URL or header.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route table: `[path, operationId]`. Every operation of this API is a GET. */
const ROUTES: readonly (readonly [string, string])[] = [
  ["/activities", "getActivitiesUsingGET"],
  ["/assays", "getAssaysUsingGET"],
  ["/drugs", "getDrugsUsingGET"],
  ["/efo", "getEFOUsingGET"],
  ["/hpo", "getHpoUsingGET"],
  ["/intact", "getIntactUsingGET"],
  ["/molecules", "getMoleculesUsingGET"],
  ["/proteins", "getProteinsUsingGET"],
  ["/pubchem/bioassays", "getBioassaysUsingGET"],
  ["/pubchem/bioassays/sids", "getBioassaysUsingGET_1"],
  ["/pubchem/compounds", "getCompoundsUsingGET"],
  ["/pubchem/substances", "getSubstancesUsingGET"],
  ["/targets", "getTargetsUsingGET"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[];

/** Bag of query parameters keyed by their OpenAPI name. */
export interface QueryParams {
  readonly [key: string]: QueryValue | undefined;
}

/** Kind of a documented query parameter. */
export type ParamKind = "string" | "number" | "integer" | "boolean" | "string[]" | "integer[]";

/** Declarative description of one documented query parameter. */
export interface ParamSpec {
  readonly name: string;
  readonly kind: ParamKind;
  readonly required: boolean;
  readonly description: string;
}

/** Single-character kind codes: scalar, then the array form in upper case. */
const KINDS: Readonly<Record<string, ParamKind>> = {
  s: "string",
  n: "number",
  i: "integer",
  b: "boolean",
  S: "string[]",
  I: "integer[]",
};

/** Parse one `name kind` entry of the compact parameter table. */
function toParam(raw: string): ParamSpec {
  const [name = "", code = "s"] = raw.split(" ");
  return { name, kind: KINDS[code] ?? "string", required: false, description: "" };
}

/** Per-operation parameter table: `operationId`, then `name kind` entries. */
const PARAMS: readonly (readonly [string, string])[] = [
  ["getActivitiesUsingGET", "assayChemblId S,limit i,moleculeChemblId S,page i,pchemblValue n,targetChemblId S"],
  ["getAssaysUsingGET", "assayChemblId S,assayOrg S,assayType S,limit i,page i,targetChemblId S"],
  ["getDrugsUsingGET", "accession S,chemblId S,identifier S,limit i,name S,page i,pubchemCid S"],
  ["getEFOUsingGET", "doid S,label S,limit i,mesh S,oboId S,omimId S,page i,synonym S"],
  ["getHpoUsingGET", "genesymbol S,hpotermname S,limit i,page i,synonym S"],
  ["getIntactUsingGET", "accession S,confidence n,gene S,limit i,page i"],
  ["getMoleculesUsingGET", "canonicalSmiles S,inchiKey S,limit i,moleculeChemblId S,page i"],
  [
    "getProteinsUsingGET",
    "accession S,ec S,fullName S,gene S,go S,interpro S,limit i,omim S,orphanet S,page i,pfam S,reactome S,taxId I",
  ],
  ["getBioassaysUsingGET", "accession S,assayPubchemId S,limit i,ncbiProteinId S,page i"],
  ["getBioassaysUsingGET_1", "limit i,outcome s,page i,sids S"],
  ["getCompoundsUsingGET", "canonicalSmiles S,cid S,inchiKey S,limit i,page i"],
  ["getSubstancesUsingGET", "cid S,limit i,page i,sid S"],
  ["getTargetsUsingGET", "accession S,limit i,page i,targetIds S"],
];

/** Query parameters documented for each operation, keyed by operationId. */
export const ENDPOINT_PARAMS: Readonly<Record<string, readonly ParamSpec[]>> = Object.fromEntries(
  PARAMS.map(([operationId, raw]): [string, ParamSpec[]] => [operationId, raw.split(",").map(toParam)])
);

/** Paging metadata returned alongside every collection. */
export interface PageMeta {
  readonly currentElements?: number;
  readonly currentPage?: number;
  readonly limit?: number;
  readonly totalElements?: number;
  readonly totalPages?: number;
}

/** ChEMBL bioactivity measurement. */
export interface Activity {
  readonly assay_chembl_id?: string;
  readonly data_validity_comment?: string;
  readonly molecule_chembl_id?: string;
  readonly pchembl_value?: number;
  readonly standard_relation?: string;
  readonly standard_units?: string;
  readonly standard_value?: number;
  readonly target_chembl_id?: string;
}

/** ChEMBL assay record. */
export interface Assay {
  readonly assay_chembl_id?: string;
  readonly assay_id?: string;
  readonly assay_organism?: string;
  readonly assay_type?: string;
  readonly confidence_score?: number;
  readonly target_chembl_id?: string;
}

/** Drug record collected from Drugbank. */
export interface CrossbarDrug {
  readonly canonical_smiles?: string;
  readonly chembl_id?: string;
  readonly full_mwt?: number;
  readonly identifier?: string;
  readonly inchi_key?: string;
  readonly name?: string;
  readonly pubchem_cid?: string;
  readonly pubchem_sid?: string;
  readonly standard_inchi?: string;
  readonly uniprot_accession?: string;
}

/** EFO disease term. */
export interface EfoTerm {
  readonly description?: readonly string[];
  readonly doid?: readonly string[];
  readonly label?: string;
  readonly mesh?: readonly string[];
  readonly obo_id?: string;
  readonly omim?: readonly string[];
  readonly short_form?: string;
  readonly synonyms?: readonly string[];
}

/** HPO phenotype term. */
export interface HpoTerm {
  readonly db_references?: readonly string[];
  readonly gene?: readonly { readonly id?: string; readonly symbol?: string }[];
  readonly hpo_id?: string;
  readonly synonyms?: readonly string[];
  readonly term_name?: string;
}

/** Molecular interaction collected from IntAct. */
export interface IntactInteraction {
  readonly confidence?: number;
  readonly interaction_ac?: readonly string[];
  readonly interactor_a?: { readonly accession?: string; readonly gene?: string };
  readonly interactor_b?: { readonly accession?: string; readonly gene?: string };
  readonly method?: string;
  readonly source_db?: string;
}

/** ChEMBL molecule record. */
export interface CrossbarMolecule {
  readonly canonical_smiles?: string;
  readonly heavy_atoms_count?: number;
  readonly inchi_key?: string;
  readonly max_phase?: number;
  readonly molecular_species?: string;
  readonly molecule_chembl_id?: string;
  readonly parent_chembl_id?: string;
  readonly pref_name?: string;
  readonly standard_inchi?: string;
}

/** Protein record collected from UniProt. */
export interface Protein {
  readonly accession?: string;
  readonly chromosome?: string;
  readonly ec_numbers?: readonly string[];
  readonly full_name?: string;
  readonly genes?: readonly string[];
  readonly length?: number;
  readonly mass?: number;
  readonly tax_id?: number;
}

/** PubChem bioassay metadata bundle. */
export interface BioAssayMetaData {
  readonly bioAssay?: {
    readonly activity?: number;
    readonly assay_pubchem_id?: number;
    readonly assay_type?: string;
    readonly chembl_xref?: string;
    readonly protein_name?: string;
    readonly source?: string;
  };
  readonly sidRelatedData?: readonly {
    readonly assay_pubchem_id?: number;
    readonly outcome?: string;
    readonly sid?: number;
    readonly standard_relation?: string;
  }[];
}

/** PubChem compound record. */
export interface PubchemCompound {
  readonly canonical_smiles?: string;
  readonly cid?: number;
  readonly full_mwt?: number;
  readonly heavy_atoms_count?: number;
  readonly inchi_key?: string;
  readonly polar_surface_area?: number;
  readonly standard_inchi?: string;
}

/** PubChem substance record. */
export interface Substance {
  readonly chembl_cmpd_xref?: string;
  readonly cids?: readonly number[];
  readonly sid?: number;
}

/** ChEMBL target linked to a UniProt accession. */
export interface CrossbarTarget {
  readonly accession?: string;
  readonly target_chembl_id?: string;
}

/** Common paged envelope. */
export interface Paged {
  readonly pageMeta?: PageMeta;
}

/** Paged ChEMBL activities. */
export type ActivitiesResponse = Paged & { readonly activities?: readonly Activity[] };
/** Paged ChEMBL assays. */
export type AssaysResponse = Paged & { readonly assays?: readonly Assay[] };
/** Paged drugs. */
export type DrugsResponse = Paged & { readonly drugs?: readonly CrossbarDrug[] };
/** Paged EFO disease terms. */
export type EfoResponse = Paged & { readonly diseases?: readonly EfoTerm[] };
/** Paged HPO phenotype terms. */
export type HpoResponse = Paged & { readonly hpo?: readonly HpoTerm[] };
/** Paged IntAct interactions. */
export type IntactResponse = Paged & { readonly interactions?: readonly IntactInteraction[] };
/** Paged ChEMBL molecules. */
export type MoleculesResponse = Paged & { readonly molecules?: readonly CrossbarMolecule[] };
/** Paged proteins. */
export type ProteinsResponse = Paged & { readonly proteins?: readonly Protein[] };
/** Paged PubChem bioassays. */
export type BioassaysResponse = Paged & { readonly bioassays?: readonly BioAssayMetaData[] };
/** Paged PubChem compounds. */
export type CompoundsResponse = Paged & { readonly compounds?: readonly PubchemCompound[] };
/** Paged PubChem substances. */
export type SubstancesResponse = Paged & { readonly substances?: readonly Substance[] };
/** Paged ChEMBL targets. */
export type TargetsResponse = Paged & { readonly targets?: readonly CrossbarTarget[] };

/** Parameters shared by every paged operation. */
export interface PageParams extends QueryParams {
  readonly limit?: number;
  readonly page?: number;
}

/** Parameters of one operation; accepted names are listed in {@link ENDPOINT_PARAMS}. */
export interface OpParams extends PageParams {
  readonly [key: string]: QueryValue | undefined;
}

/** Parameters for `GET /activities`. */
export type ActivitiesParams = OpParams;
/** Parameters for `GET /assays`. */
export type AssaysParams = OpParams;
/** Parameters for `GET /drugs`. */
export type DrugsParams = OpParams;
/** Parameters for `GET /efo`. */
export type EfoParams = OpParams;
/** Parameters for `GET /hpo`. */
export type HpoParams = OpParams;
/** Parameters for `GET /intact`. */
export type IntactParams = OpParams;
/** Parameters for `GET /molecules`. */
export type MoleculesParams = OpParams;
/** Parameters for `GET /proteins`. */
export type ProteinsParams = OpParams;
/** Parameters for `GET /pubchem/bioassays`. */
export type BioassaysParams = OpParams;
/** Parameters for `GET /pubchem/bioassays/sids`. */
export type BioassaySidsParams = OpParams;
/** Parameters for `GET /pubchem/compounds`. */
export type CompoundsParams = OpParams;
/** Parameters for `GET /pubchem/substances`. */
export type SubstancesParams = OpParams;
/** Parameters for `GET /targets`. */
export type TargetsParams = OpParams;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link CrossbarClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer credential sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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

const BASE = "https://www.ebi.ac.uk/Tools/crossbar";
const RETRYABLE = [429, 502, 503, 504];
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CRLF = /[\r\n\0]/;
const FORBIDDEN_KEYS = ["__proto__", "constructor", "prototype"];
const TRAVERSAL_MARKERS = ["..", "%2e", "%2f", "%5c"];
const MAX_NESTING = 12;
const MAX_PARAM_LENGTH = 4096;
const MAX_ARRAY_ITEMS = 500;

/** Reject header names/values that could smuggle extra headers or split the message. */
export function sanitizeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Invalid header name");
  if (CRLF.test(name) || CRLF.test(value)) throw new Error("Invalid CRLF sequence in header value");
  return value;
}

/** Redact bearer-shaped secrets so they can never reach logs or error messages. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(/([?&](?:token|access_token|api_key|apikey|secret|password)=)[^&\s]+/gi, "$1[redacted]");
}

/** Reject prototype-polluting key names and runaway nesting in a parameter bag. */
export function assertSafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING) throw new RangeError("Parameter nesting too deep");
  if (Array.isArray(value)) {
    for (const item of value) assertSafeKeys(item, depth + 1);
    return;
  }
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.includes(key)) throw new Error("Prototype pollution attempt blocked");
    assertSafeKeys(record[key], depth + 1);
  }
}

function decodeForms(raw: string): string[] {
  const forms = [raw];
  let current = raw;
  for (let round = 0; round < 4; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current.replace(/\+/g, " "));
    } catch {
      break;
    }
    if (next === current) break;
    forms.push(next);
    current = next;
  }
  return forms;
}

/** Reject traversal, encoded slashes, CRLF and oversized values in a query value. */
export function assertSafeValue(name: string, raw: string): string {
  if (raw.length > MAX_PARAM_LENGTH) throw new RangeError(`${name} exceeds the maximum length`);
  const forms = decodeForms(raw);
  for (const form of forms) {
    const lower = form.toLowerCase();
    for (const marker of TRAVERSAL_MARKERS) {
      if (lower.includes(marker)) throw new Error(`${name} contains a path traversal sequence`);
    }
  }
  const decoded = forms[forms.length - 1] ?? raw;
  for (let index = 0; index < decoded.length; index += 1) {
    const code = decoded.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) throw new Error(`${name} contains a forbidden control character`);
  }
  return raw;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    const parsed: unknown = JSON.parse(text);
    assertSafeKeys(parsed);
    return parsed;
  } catch (error) {
    if (ok) {
      const reason = error instanceof Error ? redactSecrets(error.message) : "invalid payload";
      throw new ApiError(`Malformed JSON response: ${reason}`, 200, text);
    }
    return text;
  }
}

function segment(spec: ParamSpec, value: QueryValue): string[] {
  const { name, kind } = spec;
  if (kind.endsWith("[]")) {
    if (!Array.isArray(value)) throw new TypeError(`${name} must be an array`);
    if (value.length > MAX_ARRAY_ITEMS) throw new RangeError(`${name} has too many items`);
    return value.map((item) => {
      if (typeof item !== "string" && typeof item !== "number") {
        throw new TypeError(`${name} must contain strings or numbers only`);
      }
      if (kind === "integer[]" && !Number.isInteger(item)) {
        throw new TypeError(`${name} must contain integers only`);
      }
      return assertSafeValue(name, String(item));
    });
  }
  if (kind === "string") {
    if (typeof value !== "string") throw new TypeError(`${name} must be a string`);
    return [assertSafeValue(name, value)];
  }
  if (kind === "boolean") {
    if (typeof value !== "boolean") throw new TypeError(`${name} must be a boolean`);
    return [String(value)];
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
  if (kind === "integer" && !Number.isInteger(value)) throw new TypeError(`${name} must be an integer`);
  return [String(value)];
}

/** Typed operation method: all operations share the same generic parameter bag. */
export type OpMethod<Res> = (params?: OpParams, options?: RequestOptions) => Promise<Res>;

/** Shape of the generated operation methods. */
export interface Operations {
  readonly getActivities: OpMethod<ActivitiesResponse>;
  readonly getAssays: OpMethod<AssaysResponse>;
  readonly getDrugs: OpMethod<DrugsResponse>;
  readonly getEfo: OpMethod<EfoResponse>;
  readonly getHpo: OpMethod<HpoResponse>;
  readonly getIntact: OpMethod<IntactResponse>;
  readonly getMolecules: OpMethod<MoleculesResponse>;
  readonly getProteins: OpMethod<ProteinsResponse>;
  readonly getBioassays: OpMethod<BioassaysResponse>;
  readonly getBioassaySids: OpMethod<BioassaysResponse>;
  readonly getCompounds: OpMethod<CompoundsResponse>;
  readonly getSubstances: OpMethod<SubstancesResponse>;
  readonly getTargets: OpMethod<TargetsResponse>;
}

/**
 * Typed client for the CROssBAR Data API.
 *
 * @example
 * const client = new CrossbarClient();
 * const targets = await client.getTargets({ accession: ["A0A023GRW5"] });
 */
export class CrossbarClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: QueryParams = {}, operationId?: string): URL {
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assertSafeKeys(params);
    const specs = operationId === undefined ? [] : ENDPOINT_PARAMS[operationId] ?? [];
    const known = specs.map((spec) => spec.name);
    for (const key of Object.keys(params)) {
      if (operationId !== undefined && !known.includes(key)) {
        throw new TypeError(`Unknown query parameter "${key}" for ${operationId}`);
      }
    }
    for (const spec of specs) {
      const value = params[spec.name];
      if (value === undefined || value === "") continue;
      for (const part of segment(spec, value)) {
        url.searchParams.append(spec.name, part);
      }
    }
    return url;
  }

  /** Invoke any operation by its OpenAPI `operationId`. */
  call<T = unknown>(operationId: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<T> {
    const operation = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!operation) return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    return this.send<T>(operation, params, options);
  }

  /** Refresh the bearer credential exactly once, even under concurrent calls. */
  refreshToken(exchange: () => Promise<string>): Promise<string> {
    if (this.refresh === null) {
      this.refresh = exchange()
        .then((fresh) => {
          if (typeof fresh !== "string" || fresh.length === 0) {
            throw new Error("Token refresh returned an empty credential");
          }
          this.token = fresh;
          return fresh;
        })
        .finally(() => {
          this.refresh = null;
        });
    }
    return this.refresh;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeader(key, value));
    }
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeader("Authorization", this.token)}`);
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async send<T>(operation: EndpointSpec, params: QueryParams, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(operation.path, params, operation.operationId);
    const label = `${operation.method} ${operation.path}`;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (options.signal?.aborted === true) controller.abort();
        const response = await this.fetchFn(url, {
          method: operation.method,
          headers: this.buildHeaders(),
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) return parsed as T;
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        lastError = error;
        if (attempt < this.maxRetries && options.signal?.aborted !== true) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? redactSecrets(error.message) : "request failed";
        throw new Error(`Request failed for ${label}: ${message}`);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed for ${label}: ${lastError instanceof Error ? lastError.message : "unknown"}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 2_000);
    return this.baseDelayMs * (attempt + 1);
  }
}

/** The client exposes one typed method per operation. */
export interface CrossbarClient extends Operations {}

/** Method names that do not follow from the operationId. */
const ALIASES: Readonly<Record<string, string>> = {
  getEFOUsingGET: "getEfo",
  getBioassaysUsingGET_1: "getBioassaySids",
};

const METHODS = CrossbarClient.prototype as unknown as Record<string, OpMethod<unknown>>;

for (const endpoint of SDK_ENDPOINTS) {
  const name = ALIASES[endpoint.operationId] ?? endpoint.operationId.replace(/UsingGET.*$/, "");
  METHODS[name] = function (this: CrossbarClient, params: OpParams = {}, options: RequestOptions = {}) {
    return this.call(endpoint.operationId, params, options);
  };
}

/** Convenience factory mirroring `new CrossbarClient(options)`. */
export function createClient(options: ClientOptions = {}): CrossbarClient {
  return new CrossbarClient(options);
}
