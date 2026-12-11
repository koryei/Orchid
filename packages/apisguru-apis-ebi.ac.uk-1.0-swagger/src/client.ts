/**
 * Zero-dependency TypeScript SDK for the CROssBAR Data API
 * (`apisguru-apis-ebi.ac.uk-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every user-controlled value is validated before it reaches a URL or header.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/activities", operationId: "getActivitiesUsingGET" },
  { method: "GET", path: "/assays", operationId: "getAssaysUsingGET" },
  { method: "GET", path: "/drugs", operationId: "getDrugsUsingGET" },
  { method: "GET", path: "/efo", operationId: "getEFOUsingGET" },
  { method: "GET", path: "/hpo", operationId: "getHpoUsingGET" },
  { method: "GET", path: "/intact", operationId: "getIntactUsingGET" },
  { method: "GET", path: "/molecules", operationId: "getMoleculesUsingGET" },
  { method: "GET", path: "/proteins", operationId: "getProteinsUsingGET" },
  { method: "GET", path: "/pubchem/bioassays", operationId: "getBioassaysUsingGET" },
  { method: "GET", path: "/pubchem/bioassays/sids", operationId: "getBioassaysUsingGET_1" },
  { method: "GET", path: "/pubchem/compounds", operationId: "getCompoundsUsingGET" },
  { method: "GET", path: "/pubchem/substances", operationId: "getSubstancesUsingGET" },
  { method: "GET", path: "/targets", operationId: "getTargetsUsingGET" },
];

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

function p(name: string, kind: ParamKind, description: string, required = false): ParamSpec {
  return { name, kind, description, required };
}

/** Query parameters documented for each operation, keyed by operationId. */
export const ENDPOINT_PARAMS: Readonly<Record<string, readonly ParamSpec[]>> = {
  getActivitiesUsingGET: [
    p("assayChemblId", "string[]", "ChEMBL assay identifiers to filter on"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("moleculeChemblId", "string[]", "ChEMBL molecule identifiers to filter on"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("pchemblValue", "number", "Minimum pChEMBL activity value"),
    p("targetChemblId", "string[]", "ChEMBL target identifiers to filter on"),
  ],
  getAssaysUsingGET: [
    p("assayChemblId", "string[]", "ChEMBL assay identifiers to filter on"),
    p("assayOrg", "string[]", "Assay organism names to filter on"),
    p("assayType", "string[]", "Assay types to filter on"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("targetChemblId", "string[]", "ChEMBL target identifiers to filter on"),
  ],
  getDrugsUsingGET: [
    p("accession", "string[]", "UniProt accessions of targeted proteins"),
    p("chemblId", "string[]", "ChEMBL drug identifiers"),
    p("identifier", "string[]", "Drugbank identifiers"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("name", "string[]", "Drug names"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("pubchemCid", "string[]", "PubChem compound identifiers"),
  ],
  getEFOUsingGET: [
    p("doid", "string[]", "Disease Ontology identifiers"),
    p("label", "string[]", "EFO term labels"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("mesh", "string[]", "MeSH identifiers"),
    p("oboId", "string[]", "OBO identifiers"),
    p("omimId", "string[]", "OMIM identifiers"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("synonym", "string[]", "Term synonyms"),
  ],
  getHpoUsingGET: [
    p("genesymbol", "string[]", "HGNC gene symbols"),
    p("hpotermname", "string[]", "HPO phenotype term names"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("synonym", "string[]", "Term synonyms"),
  ],
  getIntactUsingGET: [
    p("accession", "string[]", "UniProt accessions of interactors"),
    p("confidence", "number", "Minimum IntAct confidence score"),
    p("gene", "string[]", "Interactor gene names"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("page", "integer", "Zero-based page index (default 0)"),
  ],
  getMoleculesUsingGET: [
    p("canonicalSmiles", "string[]", "Canonical SMILES strings"),
    p("inchiKey", "string[]", "InChI keys"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("moleculeChemblId", "string[]", "ChEMBL molecule identifiers"),
    p("page", "integer", "Zero-based page index (default 0)"),
  ],
  getProteinsUsingGET: [
    p("accession", "string[]", "UniProt accessions"),
    p("ec", "string[]", "Enzyme commission numbers"),
    p("fullName", "string[]", "Protein full names"),
    p("gene", "string[]", "Gene symbols"),
    p("go", "string[]", "Gene Ontology identifiers"),
    p("interpro", "string[]", "InterPro entry identifiers"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("omim", "string[]", "OMIM identifiers"),
    p("orphanet", "string[]", "Orphanet identifiers"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("pfam", "string[]", "Pfam entry identifiers"),
    p("reactome", "string[]", "Reactome pathway identifiers"),
    p("taxId", "integer[]", "NCBI taxonomy identifiers"),
  ],
  getBioassaysUsingGET: [
    p("accession", "string[]", "UniProt accessions"),
    p("assayPubchemId", "string[]", "PubChem assay identifiers"),
    p("limit", "integer", "Maximum number of results per page (default 1)"),
    p("ncbiProteinId", "string[]", "NCBI protein identifiers"),
    p("page", "integer", "Zero-based page index (default 0)"),
  ],
  getBioassaysUsingGET_1: [
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("outcome", "string", "Bioassay outcome, for example active or inactive"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("sids", "string[]", "PubChem substance identifiers"),
  ],
  getCompoundsUsingGET: [
    p("canonicalSmiles", "string[]", "Canonical SMILES strings"),
    p("cid", "string[]", "PubChem compound identifiers"),
    p("inchiKey", "string[]", "InChI keys"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("page", "integer", "Zero-based page index (default 0)"),
  ],
  getSubstancesUsingGET: [
    p("cid", "string[]", "PubChem compound identifiers"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("sid", "string[]", "PubChem substance identifiers"),
  ],
  getTargetsUsingGET: [
    p("accession", "string[]", "UniProt accessions"),
    p("limit", "integer", "Maximum number of results per page (default 10)"),
    p("page", "integer", "Zero-based page index (default 0)"),
    p("targetIds", "string[]", "ChEMBL target identifiers"),
  ],
};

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
  readonly standard_flag?: boolean;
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

/** Paged ChEMBL activities. */
export interface ActivitiesResponse {
  readonly activities?: readonly Activity[];
  readonly pageMeta?: PageMeta;
}

/** Paged ChEMBL assays. */
export interface AssaysResponse {
  readonly assays?: readonly Assay[];
  readonly pageMeta?: PageMeta;
}

/** Paged drugs. */
export interface DrugsResponse {
  readonly drugs?: readonly CrossbarDrug[];
  readonly pageMeta?: PageMeta;
}

/** Paged EFO disease terms. */
export interface EfoResponse {
  readonly diseases?: readonly EfoTerm[];
  readonly pageMeta?: PageMeta;
}

/** Paged HPO phenotype terms. */
export interface HpoResponse {
  readonly hpo?: readonly HpoTerm[];
  readonly pageMeta?: PageMeta;
}

/** Paged IntAct interactions. */
export interface IntactResponse {
  readonly interactions?: readonly IntactInteraction[];
  readonly pageMeta?: PageMeta;
}

/** Paged ChEMBL molecules. */
export interface MoleculesResponse {
  readonly molecules?: readonly CrossbarMolecule[];
  readonly pageMeta?: PageMeta;
}

/** Paged proteins. */
export interface ProteinsResponse {
  readonly proteins?: readonly Protein[];
  readonly pageMeta?: PageMeta;
}

/** Paged PubChem bioassays. */
export interface BioassaysResponse {
  readonly bioassays?: readonly BioAssayMetaData[];
  readonly pageMeta?: PageMeta;
}

/** Paged PubChem compounds. */
export interface CompoundsResponse {
  readonly compounds?: readonly PubchemCompound[];
  readonly pageMeta?: PageMeta;
}

/** Paged PubChem substances. */
export interface SubstancesResponse {
  readonly pageMeta?: PageMeta;
  readonly substances?: readonly Substance[];
}

/** Paged ChEMBL targets. */
export interface TargetsResponse {
  readonly pageMeta?: PageMeta;
  readonly targets?: readonly CrossbarTarget[];
}

/** Parameters shared by every paged operation. */
export interface PageParams extends QueryParams {
  readonly limit?: number;
  readonly page?: number;
}

/** Parameters for `GET /activities`. */
export interface ActivitiesParams extends PageParams {
  readonly assayChemblId?: readonly string[];
  readonly moleculeChemblId?: readonly string[];
  readonly pchemblValue?: number;
  readonly targetChemblId?: readonly string[];
}

/** Parameters for `GET /assays`. */
export interface AssaysParams extends PageParams {
  readonly assayChemblId?: readonly string[];
  readonly assayOrg?: readonly string[];
  readonly assayType?: readonly string[];
  readonly targetChemblId?: readonly string[];
}

/** Parameters for `GET /drugs`. */
export interface DrugsParams extends PageParams {
  readonly accession?: readonly string[];
  readonly chemblId?: readonly string[];
  readonly identifier?: readonly string[];
  readonly name?: readonly string[];
  readonly pubchemCid?: readonly string[];
}

/** Parameters for `GET /efo`. */
export interface EfoParams extends PageParams {
  readonly doid?: readonly string[];
  readonly label?: readonly string[];
  readonly mesh?: readonly string[];
  readonly oboId?: readonly string[];
  readonly omimId?: readonly string[];
  readonly synonym?: readonly string[];
}

/** Parameters for `GET /hpo`. */
export interface HpoParams extends PageParams {
  readonly genesymbol?: readonly string[];
  readonly hpotermname?: readonly string[];
  readonly synonym?: readonly string[];
}

/** Parameters for `GET /intact`. */
export interface IntactParams extends PageParams {
  readonly accession?: readonly string[];
  readonly confidence?: number;
  readonly gene?: readonly string[];
}

/** Parameters for `GET /molecules`. */
export interface MoleculesParams extends PageParams {
  readonly canonicalSmiles?: readonly string[];
  readonly inchiKey?: readonly string[];
  readonly moleculeChemblId?: readonly string[];
}

/** Parameters for `GET /proteins`. */
export interface ProteinsParams extends PageParams {
  readonly accession?: readonly string[];
  readonly ec?: readonly string[];
  readonly fullName?: readonly string[];
  readonly gene?: readonly string[];
  readonly go?: readonly string[];
  readonly interpro?: readonly string[];
  readonly omim?: readonly string[];
  readonly orphanet?: readonly string[];
  readonly pfam?: readonly string[];
  readonly reactome?: readonly string[];
  readonly taxId?: readonly number[];
}

/** Parameters for `GET /pubchem/bioassays`. */
export interface BioassaysParams extends PageParams {
  readonly accession?: readonly string[];
  readonly assayPubchemId?: readonly string[];
  readonly ncbiProteinId?: readonly string[];
}

/** Parameters for `GET /pubchem/bioassays/sids`. */
export interface BioassaySidsParams extends PageParams {
  readonly outcome?: string;
  readonly sids?: readonly string[];
}

/** Parameters for `GET /pubchem/compounds`. */
export interface CompoundsParams extends PageParams {
  readonly canonicalSmiles?: readonly string[];
  readonly cid?: readonly string[];
  readonly inchiKey?: readonly string[];
}

/** Parameters for `GET /pubchem/substances`. */
export interface SubstancesParams extends PageParams {
  readonly cid?: readonly string[];
  readonly sid?: readonly string[];
}

/** Parameters for `GET /targets`. */
export interface TargetsParams extends PageParams {
  readonly accession?: readonly string[];
  readonly targetIds?: readonly string[];
}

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

const DEFAULT_BASE_URL = "https://www.ebi.ac.uk/Tools/crossbar";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const TRAVERSAL_MARKERS = ["..", "%2e", "%2f", "%5c"];
const MAX_NESTING = 12;
const MAX_PARAM_LENGTH = 4096;
const MAX_ARRAY_ITEMS = 500;
const OPERATIONS: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Reject header names/values that could smuggle extra headers or split the message. */
export function sanitizeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\0]/.test(name) || /[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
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
  if (depth > MAX_NESTING) {
    throw new RangeError("Parameter nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) assertSafeKeys(item, depth + 1);
    return;
  }
  if (value === null || typeof value !== "object") return;
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error("Prototype pollution attempt blocked");
    }
    assertSafeKeys((value as Record<string, unknown>)[key], depth + 1);
  }
}

function decodeForms(raw: string): string[] {
  const forms: string[] = [raw];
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
  if (raw.length > MAX_PARAM_LENGTH) {
    throw new RangeError(`${name} exceeds the maximum length`);
  }
  const forms = decodeForms(raw);
  for (const form of forms) {
    const lower = form.toLowerCase();
    for (const marker of TRAVERSAL_MARKERS) {
      if (lower.includes(marker)) {
        throw new Error(`${name} contains a path traversal sequence`);
      }
    }
  }
  const decoded = forms[forms.length - 1] ?? raw;
  for (let index = 0; index < decoded.length; index += 1) {
    const code = decoded.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      throw new Error(`${name} contains a forbidden control character`);
    }
  }
  return raw;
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
  if (spec.kind === "string") {
    if (typeof value !== "string") throw new TypeError(`${spec.name} must be a string`);
    return [assertSafeValue(spec.name, value)];
  }
  if (spec.kind === "boolean") {
    if (typeof value !== "boolean") throw new TypeError(`${spec.name} must be a boolean`);
    return [String(value)];
  }
  if (spec.kind === "number" || spec.kind === "integer") {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new TypeError(`${spec.name} must be a finite number`);
    }
    if (spec.kind === "integer" && !Number.isInteger(value)) {
      throw new TypeError(`${spec.name} must be an integer`);
    }
    return [String(value)];
  }
  if (!Array.isArray(value)) {
    throw new TypeError(`${spec.name} must be an array`);
  }
  if (value.length > MAX_ARRAY_ITEMS) {
    throw new RangeError(`${spec.name} has too many items`);
  }
  const items: (string | number)[] = [];
  for (const item of value) {
    if (spec.kind === "integer[]" && (typeof item !== "number" || !Number.isInteger(item))) {
      throw new TypeError(`${spec.name} must contain integers only`);
    }
    if (typeof item !== "string" && typeof item !== "number") {
      throw new TypeError(`${spec.name} must contain strings or numbers only`);
    }
    items.push(item);
  }
  return items.map((item) => assertSafeValue(spec.name, String(item)));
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
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assertSafeKeys(params);
    const specs = operationId === undefined ? [] : ENDPOINT_PARAMS[operationId] ?? [];
    if (operationId !== undefined) {
      const known = new Set(specs.map((spec) => spec.name));
      for (const key of Object.keys(params)) {
        if (!known.has(key)) {
          throw new TypeError(`Unknown query parameter "${key}" for ${operationId}`);
        }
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
    const operation = OPERATIONS.get(operationId);
    if (!operation) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.send<T>(operation, params, options);
  }

  /** `GET /activities` — ChEMBL bioactivity measurements. */
  getActivities(params: ActivitiesParams = {}, options: RequestOptions = {}): Promise<ActivitiesResponse> {
    return this.call<ActivitiesResponse>("getActivitiesUsingGET", params, options);
  }

  /** `GET /assays` — ChEMBL assay records. */
  getAssays(params: AssaysParams = {}, options: RequestOptions = {}): Promise<AssaysResponse> {
    return this.call<AssaysResponse>("getAssaysUsingGET", params, options);
  }

  /** `GET /drugs` — drugs collected from Drugbank. */
  getDrugs(params: DrugsParams = {}, options: RequestOptions = {}): Promise<DrugsResponse> {
    return this.call<DrugsResponse>("getDrugsUsingGET", params, options);
  }

  /** `GET /efo` — EFO disease terms. */
  getEfo(params: EfoParams = {}, options: RequestOptions = {}): Promise<EfoResponse> {
    return this.call<EfoResponse>("getEFOUsingGET", params, options);
  }

  /** `GET /hpo` — HPO phenotype terms. */
  getHpo(params: HpoParams = {}, options: RequestOptions = {}): Promise<HpoResponse> {
    return this.call<HpoResponse>("getHpoUsingGET", params, options);
  }

  /** `GET /intact` — molecular interactions collected from IntAct. */
  getIntact(params: IntactParams = {}, options: RequestOptions = {}): Promise<IntactResponse> {
    return this.call<IntactResponse>("getIntactUsingGET", params, options);
  }

  /** `GET /molecules` — ChEMBL molecules. */
  getMolecules(params: MoleculesParams = {}, options: RequestOptions = {}): Promise<MoleculesResponse> {
    return this.call<MoleculesResponse>("getMoleculesUsingGET", params, options);
  }

  /** `GET /proteins` — proteins from UniProt. */
  getProteins(params: ProteinsParams = {}, options: RequestOptions = {}): Promise<ProteinsResponse> {
    return this.call<ProteinsResponse>("getProteinsUsingGET", params, options);
  }

  /** `GET /pubchem/bioassays` — PubChem bioassays. */
  getBioassays(params: BioassaysParams = {}, options: RequestOptions = {}): Promise<BioassaysResponse> {
    return this.call<BioassaysResponse>("getBioassaysUsingGET", params, options);
  }

  /** `GET /pubchem/bioassays/sids` — bioassays for substance ids and outcome. */
  getBioassaySids(params: BioassaySidsParams = {}, options: RequestOptions = {}): Promise<BioassaysResponse> {
    return this.call<BioassaysResponse>("getBioassaysUsingGET_1", params, options);
  }

  /** `GET /pubchem/compounds` — PubChem compounds. */
  getCompounds(params: CompoundsParams = {}, options: RequestOptions = {}): Promise<CompoundsResponse> {
    return this.call<CompoundsResponse>("getCompoundsUsingGET", params, options);
  }

  /** `GET /pubchem/substances` — PubChem substances. */
  getSubstances(params: SubstancesParams = {}, options: RequestOptions = {}): Promise<SubstancesResponse> {
    return this.call<SubstancesResponse>("getSubstancesUsingGET", params, options);
  }

  /** `GET /targets` — ChEMBL targets. */
  getTargets(params: TargetsParams = {}, options: RequestOptions = {}): Promise<TargetsResponse> {
    return this.call<TargetsResponse>("getTargetsUsingGET", params, options);
  }

  /** Refresh the bearer credential exactly once, even under concurrent calls. */
  refreshToken(exchange: () => Promise<string>): Promise<string> {
    if (this.refresh === null) {
      this.refresh = exchange()
        .then((fresh) => {
          if (typeof fresh !== "string" || fresh.length === 0) {
            throw new Error("Token refresh returned an empty credential");
          }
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
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method: operation.method,
          headers: this.buildHeaders(),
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
        throw new ApiError(
          `HTTP ${response.status} for ${operation.method} ${operation.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? redactSecrets(error.message) : "request failed";
        throw new Error(`Request failed for ${operation.method} ${operation.path}: ${message}`);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${operation.method} ${operation.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CrossbarClient(options)`. */
export function createClient(options: ClientOptions = {}): CrossbarClient {
  return new CrossbarClient(options);
}
