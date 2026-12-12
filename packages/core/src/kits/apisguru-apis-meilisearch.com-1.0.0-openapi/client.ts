/** Zero-dependency SDK for the Meilisearch v1.1 API, table driven. */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const I = "/indexes";
const B = `${I}/books`;
const S = `${B}/settings`;

/** Every path template of the OpenAPI document, shared with the MCP server. */
export const API_PATHS = {
  dumps: "/dumps",
  health: "/health",
  indexes: I,
  index: B,
  documents: `${B}/documents`,
  documentDelete: `${B}/documents/1`,
  document: `${B}/documents/2`,
  documentsDeleteBatch: `${B}/documents/delete-batch`,
  search: `${B}/search`,
  settings: S,
  settingsDisplayed: `${S}/displayed-attributes`,
  settingsDistinct: `${S}/distinct-attribute`,
  settingsFaceting: `${S}/faceting`,
  settingsFilterable: `${S}/filterable-attributes`,
  settingsPagination: `${S}/pagination`,
  settingsRanking: `${S}/ranking-rules`,
  settingsSearchable: `${S}/searchable-attributes`,
  settingsSortable: `${S}/sortable-attributes`,
  settingsStopWords: `${S}/stop-words`,
  settingsSynonyms: `${S}/synonyms`,
  settingsTypo: `${S}/typo-tolerance`,
  indexStats: `${B}/stats`,
  swapIndexes: `${I}/swap-indexes`,
  keys: "/keys",
  keyGet: "/keys/L8l05tFb188aab693735bbaf1f898b9902fb39f865160d39dddba2b47b940115a0430705",
  keyDelete: "/keys/kN2aK9EO8a7b627e425717d9196c8081552ca004e513545ed178f8a56981dbd3080d4a5b",
  keyUpdate: "/keys/wYZjGJyBcdb0621b97999c233246a8ec0a35d0fcd9a6417ef8ccee0c8978b64b123af2dd",
  multiSearch: "/multi-search",
  stats: "/stats",
  tasks: "/tasks",
  task: "/tasks/0",
  tasksCancel: "/tasks/cancel",
  version: "/version",
} as const;

/** Keys of {@link API_PATHS}. */
export type PathKey = keyof typeof API_PATHS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A query-string bag. */
export type Query = Record<string, unknown>;

/** Any JSON document returned by or sent to the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  /** Async credential source; concurrent requests share one in-flight refresh. */
  tokenProvider?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Low-level request description accepted by {@link OrchidClient.request}. */
export interface RequestInput extends RequestOptions {
  query?: Query;
  body?: JsonValue;
  contentType?: string;
}

/** Options bag of a table-driven operation call. */
export type OperationArgs = RequestOptions & Record<string, unknown>;

/** Pagination query parameters. */
export type PaginationParams = { offset?: QueryValue; limit?: QueryValue };

/** Document listing parameters. */
export type DocumentListParams = { limit?: QueryValue; offset?: QueryValue; fields?: QueryValue };

/** CSV ingestion parameters for document writes. */
export type DocumentWriteParams = RequestOptions & { primaryKey?: QueryValue; csvDelimiter?: QueryValue };

/** Full-text search parameters of `GET /indexes/books/search`. */
export type SearchParams = RequestOptions & {
  q?: QueryValue;
  offset?: QueryValue;
  limit?: QueryValue;
  attributesToRetrieve?: QueryValue;
  attributesToCrop?: QueryValue;
  attributesToHighlight?: QueryValue;
  cropLength?: QueryValue;
  cropMarker?: QueryValue;
  filter?: QueryValue;
  showMatchesPosition?: QueryValue;
  facets?: QueryValue;
  sort?: QueryValue;
  highlightPreTag?: QueryValue;
  highlightPostTag?: QueryValue;
  matchingStrategy?: QueryValue;
  page?: QueryValue;
  hitsPerPage?: QueryValue;
};

/** Task filter parameters shared by `GET/DELETE /tasks` and `POST /tasks/cancel`. */
export type TaskParams = {
  uids?: QueryValue;
  indexUids?: QueryValue;
  types?: QueryValue;
  statuses?: QueryValue;
  beforeEnqueuedAt?: QueryValue;
  afterEnqueuedAt?: QueryValue;
  beforeStartedAt?: QueryValue;
  afterStartedAt?: QueryValue;
  beforeFinishedAt?: QueryValue;
  afterFinishedAt?: QueryValue;
  canceledBy?: QueryValue;
  limit?: QueryValue;
  from?: QueryValue;
};
