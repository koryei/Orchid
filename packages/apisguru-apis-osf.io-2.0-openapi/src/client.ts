/**
 * Zero-dependency TypeScript SDK for the OSF APIv2
 * (`apisguru-apis-osf.io-2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** HTTP methods described by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/", operationId: "base_read" },
  { method: "GET", path: "/actions/", operationId: "logs_actions" },
  { method: "GET", path: "/addons/", operationId: "addons_list" },
  { method: "GET", path: "/citations/styles/", operationId: "citations_styles_list" },
  { method: "GET", path: "/citations/styles/{style_id}/", operationId: "citations_styles_read" },
  { method: "GET", path: "/collections/", operationId: "collections_list" },
  { method: "POST", path: "/collections/", operationId: "collections_create" },
  { method: "GET", path: "/collections/{collection_id}/", operationId: "collections_detail" },
  { method: "DELETE", path: "/collections/{collection_id}/", operationId: "collections_delete" },
  {
    method: "GET",
    path: "/collections/{collection_id}/collected_metadata/",
    operationId: "collections_metadata_registrations_list",
  },
  {
    method: "POST",
    path: "/collections/{collection_id}/collected_metadata/",
    operationId: "collections_add_metadata",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/collected_metadata/{cgm_id}",
    operationId: "collections_metadata_registrations_detail",
  },
  {
    method: "POST",
    path: "/collections/{collection_id}/collected_metadata/{cgm_id}",
    operationId: "collections_metadata_detail",
  },
  {
    method: "DELETE",
    path: "/collections/{collection_id}/collected_metadata/{cgm_id}",
    operationId: "collections_metadata_delete",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/collected_metadata/{cgm_id}/relationships/subjects/",
    operationId: "collections_metadata_subjects_relationships",
  },
  {
    method: "POST",
    path: "/collections/{collection_id}/collected_metadata/{cgm_id}/relationships/subjects/",
    operationId: "collections_metadata_subjects_relationships_update",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/collected_metadata/{cgm_id}/subjects/",
    operationId: "collections_collected_metadata",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/linked_nodes",
    operationId: "collections_linked_nodes_list",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/linked_nodes/relationships/",
    operationId: "collections_linked_nodes_relationships_create",
  },
  {
    method: "POST",
    path: "/collections/{collection_id}/linked_nodes/relationships/",
    operationId: "collections_linked_nodes_relationships",
  },
  {
    method: "DELETE",
    path: "/collections/{collection_id}/linked_nodes/relationships/",
    operationId: "collections_linked_nodes_relationships_delete",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/linked_preprints/",
    operationId: "collections_linked_preprints_list",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/linked_registrations/",
    operationId: "collections_linked_registrations_list",
  },
  {
    method: "GET",
    path: "/collections/{collection_id}/linked_registrations/relationships/",
    operationId: "collections_linked_registrations_relationships_create",
  },
  {
    method: "POST",
    path: "/collections/{collection_id}/linked_registrations/relationships/",
    operationId: "collections_linked_registrations_relationships",
  },
  {
    method: "DELETE",
    path: "/collections/{collection_id}/linked_registrations/relationships/",
    operationId: "collections_linked_registrations_relationships_delete",
  },
  { method: "GET", path: "/comments/{comment_id}/", operationId: "comments_read" },
  { method: "PUT", path: "/comments/{comment_id}/", operationId: "comments_put" },
  { method: "DELETE", path: "/comments/{comment_id}/", operationId: "comments_delete" },
  { method: "GET", path: "/draft_registrations/", operationId: "draft_registrations_read" },
  { method: "POST", path: "/draft_registrations/", operationId: "draft_registrations_create" },
  {
    method: "GET",
    path: "/draft_registrations/{draft_id}/",
    operationId: "get_/draft_registrations/{draft_id}/",
  },
  {
    method: "PATCH",
    path: "/draft_registrations/{draft_id}/",
    operationId: "patch_/draft_registrations/{draft_id}/",
  },
  {
    method: "DELETE",
    path: "/draft_registrations/{draft_id}/",
    operationId: "delete_/draft_registrations/{draft_id}/",
  },
  {
    method: "GET",
    path: "/draft_registrations/{draft_id}/contributors/",
    operationId: "draft_registration_contributors_list",
  },
  {
    method: "POST",
    path: "/draft_registrations/{draft_id}/contributors/",
    operationId: "draft_registration_contributors_create",
  },
  {
    method: "GET",
    path: "/draft_registrations/{draft_id}/contributors/{user_id}/",
    operationId: "get_/draft_registrations/{draft_id}/contributors/{user_id}/",
  },
  {
    method: "GET",
    path: "/draft_registrations/{draft_id}/institutions/",
    operationId: "get_/draft_registrations/{draft_id}/institutions/",
  },
  {
    method: "GET",
    path: "/draft_registrations/{draft_id}/subjects/",
    operationId: "nodes_draft_registrations_subjects",
  },
  { method: "GET", path: "/files/{file_id}/", operationId: "files_detail" },
  { method: "PATCH", path: "/files/{file_id}/", operationId: "files_patch" },
  { method: "GET", path: "/files/{file_id}/versions/", operationId: "files_versions" },
  {
    method: "GET",
    path: "/files/{file_id}/versions/{version_id}/",
    operationId: "files_version_detail",
  },
  { method: "GET", path: "/institutions/", operationId: "institutions_list" },
  { method: "GET", path: "/institutions/{institution_id}/", operationId: "institutions_detail" },
  {
    method: "GET",
    path: "/institutions/{institution_id}/nodes/",
    operationId: "institutions_node_list",
  },
  {
    method: "GET",
    path: "/institutions/{institution_id}/registrations/",
    operationId: "institutions_registration_list",
  },
  {
    method: "GET",
    path: "/institutions/{institution_id}/users/",
    operationId: "institutions_users_list",
  },
  { method: "GET", path: "/license/{license_id}/", operationId: "licenses_read" },
  { method: "GET", path: "/licenses/", operationId: "license_list" },
  { method: "GET", path: "/logs/{log_id}/", operationId: "logs_read" },
  { method: "GET", path: "/nodes/", operationId: "nodes_list" },
  { method: "POST", path: "/nodes/", operationId: "nodes_create" },
  { method: "GET", path: "/nodes/{node_id}/", operationId: "nodes_read" },
  { method: "PATCH", path: "/nodes/{node_id}/", operationId: "nodes_partial_update" },
  { method: "DELETE", path: "/nodes/{node_id}/", operationId: "nodes_delete" },
  { method: "GET", path: "/nodes/{node_id}/addons/", operationId: "nodes_addons_list" },
  { method: "GET", path: "/nodes/{node_id}/addons/{provider}/", operationId: "nodes_addon_read" },
  {
    method: "PATCH",
    path: "/nodes/{node_id}/addons/{provider}/",
    operationId: "nodes_node_addon_update",
  },
  {
    method: "GET",
    path: "/nodes/{node_id}/addons/{provider}/folders/",
    operationId: "nodes_addons_folders_list",
  },
  { method: "GET", path: "/nodes/{node_id}/children/", operationId: "nodes_children_list" },
  { method: "POST", path: "/nodes/{node_id}/children/", operationId: "nodes_children_create" },
  { method: "GET", path: "/nodes/{node_id}/citation/", operationId: "nodes_citation_list" },
  {
    method: "GET",
    path: "/nodes/{node_id}/citation/{style_id}/",
    operationId: "nodes_citation_read",
  },
  { method: "GET", path: "/nodes/{node_id}/comments/", operationId: "nodes_comments_list" },
  { method: "POST", path: "/nodes/{node_id}/comments/", operationId: "nodes_comment_create" },
  { method: "GET", path: "/nodes/{node_id}/contributors/", operationId: "nodes_contributors_list" },
  { method: "POST", path: "/nodes/{node_id}/contributors/", operationId: "nodes_contributors_create" },
  {
    method: "GET",
    path: "/nodes/{node_id}/contributors/{user_id}/",
    operationId: "nodes_contributors_read",
  },
  {
    method: "PATCH",
    path: "/nodes/{node_id}/contributors/{user_id}/",
    operationId: "nodes_contributors_partial_update",
  },
  {
    method: "DELETE",
    path: "/nodes/{node_id}/contributors/{user_id}/",
    operationId: "nodes_contributors_delete",
  },
  {
    method: "GET",
    path: "/nodes/{node_id}/draft_registrations/",
    operationId: "nodes_draft_registrations_list",
  },
  {
    method: "POST",
    path: "/nodes/{node_id}/draft_registrations/",
    operationId: "nodes_draft_registrations_create",
  },
  {
    method: "GET",
    path: "/nodes/{node_id}/draft_registrations/{draft_id}/",
    operationId: "nodes_draft_registrations_read",
  },
  {
    method: "PATCH",
    path: "/nodes/{node_id}/draft_registrations/{draft_id}/",
    operationId: "nodes_draft_registrations_partial_update",
  },
  {
    method: "DELETE",
    path: "/nodes/{node_id}/draft_registrations/{draft_id}/",
    operationId: "nodes_draft_registrations_delete",
  },
  { method: "GET", path: "/nodes/{node_id}/files/", operationId: "nodes_providers_list" },
  {
    method: "GET",
    path: "/nodes/{node_id}/files/providers/{provider}/",
    operationId: "nodes_providers_read",
  },
  { method: "GET", path: "/nodes/{node_id}/files/{provider}/", operationId: "nodes_files_list" },
  {
    method: "GET",
    path: "/nodes/{node_id}/files/{provider}/{path}/",
    operationId: "nodes_files_read",
  },
  { method: "GET", path: "/nodes/{node_id}/forks/", operationId: "nodes_forks_list" },
  { method: "POST", path: "/nodes/{node_id}/forks/", operationId: "nodes_forks_create" },
  { method: "GET", path: "/nodes/{node_id}/identifiers/", operationId: "nodes_identifiers_list" },
  { method: "GET", path: "/nodes/{node_id}/institutions/", operationId: "nodes_institutions_list" },
  { method: "GET", path: "/nodes/{node_id}/linked_nodes/", operationId: "nodes_linked_nodes_list" },
  { method: "GET", path: "/nodes/{node_id}/logs/", operationId: "nodes_logs_list" },
  { method: "GET", path: "/nodes/{node_id}/preprints/", operationId: "nodes_preprints_list" },
  {
    method: "GET",
    path: "/nodes/{node_id}/registrations/",
    operationId: "nodes_registrations_list",
  },
  {
    method: "GET",
    path: "/nodes/{node_id}/view_only_links/",
    operationId: "nodes_view_only_links_list",
  },
  {
    method: "GET",
    path: "/nodes/{node_id}/view_only_links/{link_id}/",
    operationId: "nodes_view_only_links_read",
  },
  { method: "GET", path: "/nodes/{node_id}/wikis/", operationId: "nodes_wikis_list" },
  { method: "GET", path: "/preprint_providers/", operationId: "preprint_provider_list" },
  {
    method: "GET",
    path: "/preprint_providers/{preprint_provider_id}/",
    operationId: "preprint_provider_detail",
  },
  {
    method: "GET",
    path: "/preprint_providers/{preprint_provider_id}/licenses/",
    operationId: "preprint_provider_licenses_list",
  },
  {
    method: "GET",
    path: "/preprint_providers/{preprint_provider_id}/preprints/",
    operationId: "preprint_providers_preprints_list",
  },
  {
    method: "GET",
    path: "/preprint_providers/{preprint_provider_id}/taxonomies/",
    operationId: "preprint_provider_taxonomies_list",
  },
  { method: "GET", path: "/preprints/", operationId: "preprints_list" },
  { method: "POST", path: "/preprints/", operationId: "preprints_create" },
  { method: "GET", path: "/preprints/{preprint_id}/", operationId: "preprints_read" },
  { method: "PATCH", path: "/preprints/{preprint_id}/", operationId: "preprints_partial_update" },
  {
    method: "GET",
    path: "/preprints/{preprint_id}/bibliographic_contributors/",
    operationId: "preprints_bibliographic_contributors_list",
  },
  {
    method: "GET",
    path: "/preprints/{preprint_id}/citation/",
    operationId: "preprints_citation_list",
  },
  {
    method: "GET",
    path: "/preprints/{preprint_id}/citation/{style_id}/",
    operationId: "preprints_citation_read",
  },
  {
    method: "GET",
    path: "/preprints/{preprint_id}/contributors/",
    operationId: "preprints_contributors_list",
  },
  {
    method: "POST",
    path: "/preprints/{preprint_id}/contributors/",
    operationId: "preprints_contributors_create",
  },
  {
    method: "GET",
    path: "/preprints/{preprint_id}/contributors/{user_id}/",
    operationId: "preprints_contributor_read",
  },
  { method: "GET", path: "/registrations/", operationId: "registrations_list" },
  { method: "GET", path: "/registrations/{registration_id}/", operationId: "registrations_read" },
  {
    method: "PATCH",
    path: "/registrations/{registration_id}/",
    operationId: "registrations_partial_update",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/children/",
    operationId: "registrations_children_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/citations/",
    operationId: "registrations_citations_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/citations/{citation_id}/",
    operationId: "registrations_citation_read",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/comments/",
    operationId: "registrations_comments_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/contributors/",
    operationId: "registrations_contributors_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/contributors/{user_id}/",
    operationId: "registrations_contributors_read",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/files/",
    operationId: "registrations_providers_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/files/{provider}/",
    operationId: "registrations_files_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/files/{provider}/{path}/",
    operationId: "registrations_files_read",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/forks/",
    operationId: "registrations_forks_list",
  },
  {
    method: "POST",
    path: "/registrations/{registration_id}/forks/",
    operationId: "registrations_forks_create",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/identifiers/",
    operationId: "registrations_identifiers_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/institutions/",
    operationId: "registrations_institutions_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/linked_nodes/",
    operationId: "registrations_linked_nodes_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/logs/",
    operationId: "registrations_logs_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/view_only_links/",
    operationId: "registrations_view_only_links_list",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/view_only_links/{link_id}/",
    operationId: "registrations_view_only_links_read",
  },
  {
    method: "GET",
    path: "/registrations/{registration_id}/wikis/",
    operationId: "registrations_wikis_list",
  },
  { method: "GET", path: "/schema_responses/", operationId: "schema_responses_list" },
  { method: "POST", path: "/schema_responses/", operationId: "schema_response_ppost" },
  {
    method: "GET",
    path: "/schema_responses/{schema_response_id}",
    operationId: "schema_responses_read",
  },
  {
    method: "PATCH",
    path: "/schema_responses/{schema_response_id}",
    operationId: "schema_response_patch",
  },
  {
    method: "DELETE",
    path: "/schema_responses/{schema_response_id}",
    operationId: "schema_response_delete",
  },
  {
    method: "GET",
    path: "/schema_responses/{schema_response_id}/actions/",
    operationId: "schema_response_action_read",
  },
  {
    method: "POST",
    path: "/schema_responses/{schema_response_id}/actions/",
    operationId: "post_/schema_responses/{schema_response_id}/actions/",
  },
  {
    method: "GET",
    path: "/schema_responses/{schema_response_id}/actions/{schema_response_action_id}",
    operationId: "get_/schema_responses/{schema_response_id}/actions/{schema_response_action_id}",
  },
  {
    method: "GET",
    path: "/schema_responses/{schema_response_id}/schema_blocks/",
    operationId: "schema_response_blocks_read",
  },
  {
    method: "GET",
    path: "/schema_responses/{schema_response_id}/schema_blocks/{schema_response_block_id}",
    operationId: "get_/schema_responses/{schema_response_id}/schema_blocks/{schema_response_block_id}",
  },
  { method: "GET", path: "/schemas/registrations/", operationId: "registration_schemas_list" },
  {
    method: "GET",
    path: "/schemas/registrations/{registration_schema_id}",
    operationId: "registration_schema_read",
  },
  { method: "GET", path: "/taxonomies/", operationId: "taxonomies_list" },
  { method: "GET", path: "/taxonomies/{taxonomy_id}/", operationId: "taxonomies_read" },
  { method: "GET", path: "/users/", operationId: "users_list" },
  { method: "GET", path: "/users/{user_id}/", operationId: "users_read" },
  { method: "PATCH", path: "/users/{user_id}/", operationId: "users_partial_update" },
  { method: "GET", path: "/users/{user_id}/addons/", operationId: "users_addons_list" },
  {
    method: "GET",
    path: "/users/{user_id}/addons/{provider}/",
    operationId: "users_addons_read",
  },
  {
    method: "GET",
    path: "/users/{user_id}/addons/{provider}/accounts/",
    operationId: "Users_addon_accounts_list",
  },
  {
    method: "GET",
    path: "/users/{user_id}/addons/{provider}/accounts/{account_id}/",
    operationId: "Users_addon_accounts_read",
  },
  {
    method: "GET",
    path: "/users/{user_id}/institutions/",
    operationId: "users_institutions_list",
  },
  { method: "GET", path: "/users/{user_id}/nodes/", operationId: "users_nodes_list" },
  { method: "GET", path: "/users/{user_id}/preprints/", operationId: "users_preprints_list" },
  {
    method: "GET",
    path: "/users/{user_id}/registrations/",
    operationId: "users_registrations_list",
  },
  { method: "GET", path: "/view_only_links/{link_id}/", operationId: "view_only_links_read" },
  {
    method: "GET",
    path: "/view_only_links/{link_id}/nodes/",
    operationId: "view_only_links_node_list",
  },
  { method: "GET", path: "/wikis/{wiki_id}/", operationId: "wiki_read" },
  { method: "GET", path: "/wikis/{wiki_id}/content/", operationId: "wiki_content" },
] as const satisfies readonly EndpointSpec[];

/** Every operation id exposed by {@link SDK_ENDPOINTS}. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** Value accepted as a query-string parameter. */
export type QueryScalar = string | number | boolean | null | undefined;

/** Query parameters, optionally repeated for list values. */
export type QueryParams = Record<string, QueryScalar | readonly QueryScalar[]>;

/** Parameters accepted by every SDK operation. */
export interface RequestParams {
  /** Values for the `{placeholder}` segments of the operation path. */
  path?: Record<string, string>;
  /** Query-string parameters, e.g. `{ "filter[title]": "repro", page: 2 }`. */
  query?: QueryParams;
  /** JSON request body for operations that accept one. */
  body?: unknown;
  /** Extra headers merged into this request only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** A JSON-API resource object. */
export interface JsonApiResource {
  readonly id?: string;
  readonly type?: string;
  readonly attributes?: Record<string, unknown>;
  readonly relationships?: Record<string, unknown>;
  readonly links?: Record<string, unknown>;
  readonly embeds?: Record<string, unknown>;
}

/** A JSON-API error object. */
export interface JsonApiError {
  readonly detail?: string;
  readonly status?: string;
  readonly source?: Record<string, unknown>;
  readonly meta?: Record<string, unknown>;
}

/** A JSON-API document returned by the OSF API. */
export interface JsonApiResponse {
  readonly data?: JsonApiResource | readonly JsonApiResource[] | null;
  readonly errors?: readonly JsonApiError[];
  readonly links?: Record<string, unknown>;
  readonly meta?: Record<string, unknown>;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Typed method generated for every operation of {@link SDK_ENDPOINTS}. */
export type OperationMethods = {
  readonly [Id in OperationId]: (params?: RequestParams) => Promise<JsonApiResponse>;
};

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

const DEFAULT_BASE_URL = "https://api.test.osf.io/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the OSF APIv2.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer <token>" } });
 * const me = await client.ops.users_read({ path: { user_id: "me" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** One typed method per operation of {@link SDK_ENDPOINTS}. */
  readonly ops: OperationMethods;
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
    this.ops = this.buildOperations();
  }

  private buildOperations(): OperationMethods {
    const operations: Record<string, (params?: RequestParams) => Promise<JsonApiResponse>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      operations[endpoint.operationId] = (params: RequestParams = {}) =>
        this.request(endpoint.method, endpoint.path, params);
    }
    return operations as unknown as OperationMethods;
  }

  /** Substitutes `{placeholders}` in a path template, rejecting missing values. */
  static fillPath(template: string, values: Record<string, string> = {}): string {
    return template.replace(PLACEHOLDER, (_match, rawName: string) => {
      const name = rawName.trim();
      const value = values[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (value === "." || value === ".." || /[\/\\]/.test(value)) {
        throw new Error(`Invalid path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Builds a same-origin URL for an endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: QueryParams = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = OrchidClient.fillPath(path, pathParams);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== "") {
            url.searchParams.append(key, String(item));
          }
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Executes a raw operation by HTTP method and path template. */
  async request(
    method: string,
    path: string,
    params: RequestParams = {}
  ): Promise<JsonApiResponse> {
    const url = this.buildUrl(path, params.path, params.query);
    const hasBody = params.body !== undefined && method !== "GET" && method !== "HEAD";
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(params.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/vnd.api+json");
        if (hasBody) {
          headers.set("Content-Type", "application/vnd.api+json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return (parsed ?? {}) as JsonApiResponse;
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
        params.signal?.removeEventListener("abort", forwardAbort);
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
