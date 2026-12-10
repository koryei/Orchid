/**
 * Zero-dependency TypeScript SDK for the Google Cloud Data Catalog API
 * (`apisguru-apis-googleapis.com-datacatalog-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath } from "./paths";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/catalog:search", operationId: "datacatalog.catalog.search" },
  { method: "GET", path: "/v1/entries:lookup", operationId: "datacatalog.entries.lookup" },
  { method: "DELETE", path: "/v1/{name}", operationId: "datacatalog.projects.locations.taxonomies.policyTags.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "datacatalog.projects.locations.taxonomies.policyTags.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "datacatalog.projects.locations.taxonomies.policyTags.patch" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "datacatalog.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "datacatalog.projects.locations.operations.cancel" },
  {
    method: "POST",
    path: "/v1/{name}:modifyEntryContacts",
    operationId: "datacatalog.projects.locations.entryGroups.entries.modifyEntryContacts",
  },
  {
    method: "POST",
    path: "/v1/{name}:modifyEntryOverview",
    operationId: "datacatalog.projects.locations.entryGroups.entries.modifyEntryOverview",
  },
  {
    method: "POST",
    path: "/v1/{name}:rename",
    operationId: "datacatalog.projects.locations.tagTemplates.fields.enumValues.rename",
  },
  { method: "POST", path: "/v1/{name}:replace", operationId: "datacatalog.projects.locations.taxonomies.replace" },
  {
    method: "POST",
    path: "/v1/{name}:star",
    operationId: "datacatalog.projects.locations.entryGroups.entries.star",
  },
  {
    method: "POST",
    path: "/v1/{name}:unstar",
    operationId: "datacatalog.projects.locations.entryGroups.entries.unstar",
  },
  {
    method: "GET",
    path: "/v1/{parent}/entries",
    operationId: "datacatalog.projects.locations.entryGroups.entries.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/entries",
    operationId: "datacatalog.projects.locations.entryGroups.entries.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/entries:import",
    operationId: "datacatalog.projects.locations.entryGroups.entries.import",
  },
  {
    method: "GET",
    path: "/v1/{parent}/entryGroups",
    operationId: "datacatalog.projects.locations.entryGroups.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/entryGroups",
    operationId: "datacatalog.projects.locations.entryGroups.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/fields",
    operationId: "datacatalog.projects.locations.tagTemplates.fields.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/policyTags",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/policyTags",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/tagTemplates",
    operationId: "datacatalog.projects.locations.tagTemplates.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/tags",
    operationId: "datacatalog.projects.locations.entryGroups.tags.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/tags",
    operationId: "datacatalog.projects.locations.entryGroups.tags.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/tags:reconcile",
    operationId: "datacatalog.projects.locations.entryGroups.entries.tags.reconcile",
  },
  {
    method: "GET",
    path: "/v1/{parent}/taxonomies",
    operationId: "datacatalog.projects.locations.taxonomies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/taxonomies",
    operationId: "datacatalog.projects.locations.taxonomies.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/taxonomies:export",
    operationId: "datacatalog.projects.locations.taxonomies.export",
  },
  {
    method: "POST",
    path: "/v1/{parent}/taxonomies:import",
    operationId: "datacatalog.projects.locations.taxonomies.import",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "datacatalog.projects.locations.taxonomies.policyTags.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Free-form JSON object exchanged with the API. */
export type JsonObject = Record<string, unknown>;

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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Extra query parameters (for example `alt`, `fields`, `key`, `quotaUser`). */
  query?: Record<string, QueryValue>;
  /** Abort signal forwarded to the underlying fetch call. */
  signal?: AbortSignal;
}

/** Path parameters substituted into a templated endpoint path. */
export type PathParams = Record<string, string>;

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

const DEFAULT_BASE_URL = "https://datacatalog.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Google Cloud Data Catalog API.
 *
 * @example
 * const client = new OrchidClient();
 * const entry = await client.lookupEntry({ fullyQualifiedName: "bigquery:my-table" });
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation with path/query/body parameters. */
  async call<T = JsonObject>(
    method: string,
    path: string,
    pathParams: PathParams = {},
    options: RequestOptions & { body?: unknown } = {}
  ): Promise<T> {
    const resolved = fillPath(path, pathParams);
    const url = this.buildUrl(resolved, options.query);
    const hasBody = options.body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolved}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${resolved}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `POST /v1/catalog:search` — search Data Catalog resources. */
  searchCatalog(body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/catalog:search", {}, { ...options, body });
  }

  /** `GET /v1/entries:lookup` — resolve an entry from a resource name. */
  lookupEntry(
    params: {
      fullyQualifiedName?: string;
      linkedResource?: string;
      location?: string;
      project?: string;
      sqlResource?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/entries:lookup", {}, { ...options, query: { ...params, ...options.query } });
  }

  /** `DELETE /v1/{name}` — delete a policy tag and its descendants. */
  deletePolicyTag(name: string, params: { force?: boolean } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/v1/{name}", { name }, { ...options, query: { force: params.force, ...options.query } });
  }

  /** `GET /v1/{name}` — get a policy tag. */
  getPolicyTag(
    name: string,
    params: { readMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{name}", { name }, { ...options, query: { readMask: params.readMask, ...options.query } });
  }

  /** `PATCH /v1/{name}` — update a policy tag. */
  patchPolicyTag(
    name: string,
    body: JsonObject = {},
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("PATCH", "/v1/{name}", { name }, { ...options, body, query: { updateMask: params.updateMask, ...options.query } });
  }

  /** `GET /v1/{name}/operations` — list long-running operations. */
  listOperations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{name}/operations", { name }, { ...options, query: { ...params, ...options.query } });
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:cancel", { name }, { ...options });
  }

  /** `POST /v1/{name}:modifyEntryContacts` — replace an entry's contacts. */
  modifyEntryContacts(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:modifyEntryContacts", { name }, { ...options, body });
  }

  /** `POST /v1/{name}:modifyEntryOverview` — replace an entry's overview. */
  modifyEntryOverview(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:modifyEntryOverview", { name }, { ...options, body });
  }

  /** `POST /v1/{name}:rename` — rename an enum value of a tag template field. */
  renameEnumValue(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:rename", { name }, { ...options, body });
  }

  /** `POST /v1/{name}:replace` — replace a taxonomy and all its policy tags. */
  replaceTaxonomy(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:replace", { name }, { ...options, body });
  }

  /** `POST /v1/{name}:star` — star an entry for the current user. */
  starEntry(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:star", { name }, { ...options, body });
  }

  /** `POST /v1/{name}:unstar` — unstar an entry for the current user. */
  unstarEntry(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{name}:unstar", { name }, { ...options, body });
  }

  /** `GET /v1/{parent}/entries` — list entries of an entry group. */
  listEntries(
    parent: string,
    params: { pageSize?: number; pageToken?: string; readMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{parent}/entries", { parent }, { ...options, query: { ...params, ...options.query } });
  }

  /** `POST /v1/{parent}/entries` — create an entry. */
  createEntry(
    parent: string,
    body: JsonObject = {},
    params: { entryId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/entries", { parent }, { ...options, body, query: { entryId: params.entryId, ...options.query } });
  }

  /** `POST /v1/{parent}/entries:import` — import entries from a snapshot. */
  importEntries(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/entries:import", { parent }, { ...options, body });
  }

  /** `GET /v1/{parent}/entryGroups` — list entry groups. */
  listEntryGroups(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{parent}/entryGroups", { parent }, { ...options, query: { ...params, ...options.query } });
  }

  /** `POST /v1/{parent}/entryGroups` — create an entry group. */
  createEntryGroup(
    parent: string,
    body: JsonObject = {},
    params: { entryGroupId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/entryGroups", { parent }, { ...options, body, query: { entryGroupId: params.entryGroupId, ...options.query } });
  }

  /** `POST /v1/{parent}/fields` — create a field in a tag template. */
  createTagTemplateField(
    parent: string,
    body: JsonObject = {},
    params: { tagTemplateFieldId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/fields", { parent }, { ...options, body, query: { tagTemplateFieldId: params.tagTemplateFieldId, ...options.query } });
  }

  /** `GET /v1/{parent}/policyTags` — list policy tags of a taxonomy. */
  listPolicyTags(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{parent}/policyTags", { parent }, { ...options, query: { ...params, ...options.query } });
  }

  /** `POST /v1/{parent}/policyTags` — create a policy tag. */
  createPolicyTag(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/policyTags", { parent }, { ...options, body });
  }

  /** `POST /v1/{parent}/tagTemplates` — create a tag template. */
  createTagTemplate(
    parent: string,
    body: JsonObject = {},
    params: { tagTemplateId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/tagTemplates", { parent }, { ...options, body, query: { tagTemplateId: params.tagTemplateId, ...options.query } });
  }

  /** `GET /v1/{parent}/tags` — list tags attached to a resource. */
  listTags(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{parent}/tags", { parent }, { ...options, query: { ...params, ...options.query } });
  }

  /** `POST /v1/{parent}/tags` — create a tag. */
  createTag(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/tags", { parent }, { ...options, body });
  }

  /** `POST /v1/{parent}/tags:reconcile` — reconcile tags on an entry. */
  reconcileTags(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/tags:reconcile", { parent }, { ...options, body });
  }

  /** `GET /v1/{parent}/taxonomies` — list taxonomies of a project. */
  listTaxonomies(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{parent}/taxonomies", { parent }, { ...options, query: { ...params, ...options.query } });
  }

  /** `POST /v1/{parent}/taxonomies` — create a taxonomy. */
  createTaxonomy(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/taxonomies", { parent }, { ...options, body });
  }

  /** `GET /v1/{parent}/taxonomies:export` — export taxonomies with policy tags. */
  exportTaxonomies(
    parent: string,
    params: { serializedTaxonomies?: boolean; taxonomies?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/v1/{parent}/taxonomies:export", { parent }, {
      ...options,
      query: { serializedTaxonomies: params.serializedTaxonomies, taxonomies: params.taxonomies, ...options.query },
    });
  }

  /** `POST /v1/{parent}/taxonomies:import` — import taxonomies. */
  importTaxonomies(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{parent}/taxonomies:import", { parent }, { ...options, body });
  }

  /** `POST /v1/{resource}:getIamPolicy` — get the IAM policy of a resource. */
  getIamPolicy(resource: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{resource}:getIamPolicy", { resource }, { ...options, body });
  }

  /** `POST /v1/{resource}:setIamPolicy` — set the IAM policy of a resource. */
  setIamPolicy(resource: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{resource}:setIamPolicy", { resource }, { ...options, body });
  }

  /** `POST /v1/{resource}:testIamPermissions` — test caller permissions. */
  testIamPermissions(resource: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/v1/{resource}:testIamPermissions", { resource }, { ...options, body });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
