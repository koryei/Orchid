/**
 * Zero-dependency TypeScript SDK for the Amazon Lex V2 Models API
 * (`apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi`).
 *
 * Implements every (METHOD, path) pair of the OpenAPI document with pure Web
 * Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Human readable API title taken from the OpenAPI document. */
export const API_TITLE = "Amazon Lex Model Building V2";

/** API version taken from the OpenAPI document. */
export const API_VERSION = "2020-08-07";

/** Default AWS region used when none is supplied. */
export const DEFAULT_REGION = "us-east-1";

const BOT = "/bots/{botId}";
const BOT_VERSIONS = `${BOT}/botversions`;
const LOCALES = `${BOT_VERSIONS}/{botVersion}/botlocales`;
const LOCALE = `${LOCALES}/{localeId}`;
const INTENTS = `${LOCALE}/intents`;
const INTENT = `${INTENTS}/{intentId}`;
const SLOTS = `${INTENT}/slots`;
const SLOT = `${SLOTS}/{slotId}`;
const SLOT_TYPES = `${LOCALE}/slottypes`;
const SLOT_TYPE = `${SLOT_TYPES}/{slotTypeId}`;
const RECOMMENDATIONS = `${LOCALE}/botrecommendations`;
const RECOMMENDATION = `${RECOMMENDATIONS}/{botRecommendationId}`;
const CUSTOM_VOCABULARY = `${LOCALE}/customvocabulary`;
const POLICY = "/policy/{resourceArn}";

/**
 * Every operation defined by the OpenAPI document, in document order.
 *
 * `method` and `path` are the literal OpenAPI operation keys; the methods of
 * {@link LexModelsV2Client} are bound to these entries by index.
 */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: `${CUSTOM_VOCABULARY}/DEFAULT/batchcreate`, operationId: "BatchCreateCustomVocabularyItem" },
  { method: "POST", path: `${CUSTOM_VOCABULARY}/DEFAULT/batchdelete`, operationId: "BatchDeleteCustomVocabularyItem" },
  { method: "PUT", path: `${CUSTOM_VOCABULARY}/DEFAULT/batchupdate`, operationId: "BatchUpdateCustomVocabularyItem" },
  { method: "GET", path: `${LOCALE}/`, operationId: "DescribeBotLocale" },
  { method: "POST", path: `${LOCALE}/`, operationId: "BuildBotLocale" },
  { method: "PUT", path: `${LOCALE}/`, operationId: "UpdateBotLocale" },
  { method: "DELETE", path: `${LOCALE}/`, operationId: "DeleteBotLocale" },
  { method: "POST", path: "/bots/", operationId: "ListBots" },
  { method: "PUT", path: "/bots/", operationId: "CreateBot" },
  { method: "POST", path: `${BOT}/botaliases/`, operationId: "ListBotAliases" },
  { method: "PUT", path: `${BOT}/botaliases/`, operationId: "CreateBotAlias" },
  { method: "POST", path: `${LOCALES}/`, operationId: "ListBotLocales" },
  { method: "PUT", path: `${LOCALES}/`, operationId: "CreateBotLocale" },
  { method: "POST", path: `${BOT_VERSIONS}/`, operationId: "ListBotVersions" },
  { method: "PUT", path: `${BOT_VERSIONS}/`, operationId: "CreateBotVersion" },
  { method: "POST", path: "/exports/", operationId: "ListExports" },
  { method: "PUT", path: "/exports/", operationId: "CreateExport" },
  { method: "POST", path: `${INTENTS}/`, operationId: "ListIntents" },
  { method: "PUT", path: `${INTENTS}/`, operationId: "CreateIntent" },
  { method: "GET", path: `${POLICY}/`, operationId: "DescribeResourcePolicy" },
  { method: "POST", path: `${POLICY}/`, operationId: "CreateResourcePolicy" },
  { method: "PUT", path: `${POLICY}/`, operationId: "UpdateResourcePolicy" },
  { method: "DELETE", path: `${POLICY}/`, operationId: "DeleteResourcePolicy" },
  { method: "POST", path: `${POLICY}/statements/`, operationId: "CreateResourcePolicyStatement" },
  { method: "POST", path: `${SLOTS}/`, operationId: "ListSlots" },
  { method: "PUT", path: `${SLOTS}/`, operationId: "CreateSlot" },
  { method: "POST", path: `${SLOT_TYPES}/`, operationId: "ListSlotTypes" },
  { method: "PUT", path: `${SLOT_TYPES}/`, operationId: "CreateSlotType" },
  { method: "POST", path: "/testsets/{testSetId}/testsetdiscrepancy", operationId: "CreateTestSetDiscrepancyReport" },
  { method: "POST", path: "/createuploadurl/", operationId: "CreateUploadUrl" },
  { method: "GET", path: `${BOT}/`, operationId: "DescribeBot" },
  { method: "PUT", path: `${BOT}/`, operationId: "UpdateBot" },
  { method: "DELETE", path: `${BOT}/`, operationId: "DeleteBot" },
  { method: "GET", path: `${BOT}/botaliases/{botAliasId}/`, operationId: "DescribeBotAlias" },
  { method: "PUT", path: `${BOT}/botaliases/{botAliasId}/`, operationId: "UpdateBotAlias" },
  { method: "DELETE", path: `${BOT}/botaliases/{botAliasId}/`, operationId: "DeleteBotAlias" },
  { method: "GET", path: `${BOT_VERSIONS}/{botVersion}/`, operationId: "DescribeBotVersion" },
  { method: "DELETE", path: `${BOT_VERSIONS}/{botVersion}/`, operationId: "DeleteBotVersion" },
  { method: "DELETE", path: CUSTOM_VOCABULARY, operationId: "DeleteCustomVocabulary" },
  { method: "GET", path: "/exports/{exportId}/", operationId: "DescribeExport" },
  { method: "PUT", path: "/exports/{exportId}/", operationId: "UpdateExport" },
  { method: "DELETE", path: "/exports/{exportId}/", operationId: "DeleteExport" },
  { method: "GET", path: "/imports/{importId}/", operationId: "DescribeImport" },
  { method: "DELETE", path: "/imports/{importId}/", operationId: "DeleteImport" },
  { method: "GET", path: `${INTENT}/`, operationId: "DescribeIntent" },
  { method: "PUT", path: `${INTENT}/`, operationId: "UpdateIntent" },
  { method: "DELETE", path: `${INTENT}/`, operationId: "DeleteIntent" },
  { method: "DELETE", path: `${POLICY}/statements/{statementId}/`, operationId: "DeleteResourcePolicyStatement" },
  { method: "GET", path: `${SLOT}/`, operationId: "DescribeSlot" },
  { method: "PUT", path: `${SLOT}/`, operationId: "UpdateSlot" },
  { method: "DELETE", path: `${SLOT}/`, operationId: "DeleteSlot" },
  { method: "GET", path: `${SLOT_TYPE}/`, operationId: "DescribeSlotType" },
  { method: "PUT", path: `${SLOT_TYPE}/`, operationId: "UpdateSlotType" },
  { method: "DELETE", path: `${SLOT_TYPE}/`, operationId: "DeleteSlotType" },
  { method: "GET", path: "/testsets/{testSetId}", operationId: "DescribeTestSet" },
  { method: "PUT", path: "/testsets/{testSetId}", operationId: "UpdateTestSet" },
  { method: "DELETE", path: "/testsets/{testSetId}", operationId: "DeleteTestSet" },
  { method: "DELETE", path: `${BOT}/utterances/`, operationId: "DeleteUtterances" },
  { method: "GET", path: `${RECOMMENDATION}/`, operationId: "DescribeBotRecommendation" },
  { method: "PUT", path: `${RECOMMENDATION}/`, operationId: "UpdateBotRecommendation" },
  { method: "GET", path: `${CUSTOM_VOCABULARY}/DEFAULT/metadata`, operationId: "DescribeCustomVocabularyMetadata" },
  { method: "GET", path: "/testexecutions/{testExecutionId}", operationId: "DescribeTestExecution" },
  {
    method: "GET",
    path: "/testsetdiscrepancy/{testSetDiscrepancyReportId}",
    operationId: "DescribeTestSetDiscrepancyReport",
  },
  { method: "GET", path: "/testsetgenerations/{testSetGenerationId}", operationId: "DescribeTestSetGeneration" },
  { method: "GET", path: "/testexecutions/{testExecutionId}/artifacturl", operationId: "GetTestExecutionArtifactsUrl" },
  { method: "POST", path: `${BOT}/aggregatedutterances/`, operationId: "ListAggregatedUtterances" },
  { method: "POST", path: `${RECOMMENDATIONS}/`, operationId: "ListBotRecommendations" },
  { method: "PUT", path: `${RECOMMENDATIONS}/`, operationId: "StartBotRecommendation" },
  { method: "POST", path: "/builtins/locales/{localeId}/intents/", operationId: "ListBuiltInIntents" },
  { method: "POST", path: "/builtins/locales/{localeId}/slottypes/", operationId: "ListBuiltInSlotTypes" },
  { method: "POST", path: `${CUSTOM_VOCABULARY}/DEFAULT/list`, operationId: "ListCustomVocabularyItems" },
  { method: "POST", path: "/imports/", operationId: "ListImports" },
  { method: "PUT", path: "/imports/", operationId: "StartImport" },
  { method: "POST", path: `${BOT}/analytics/intentmetrics`, operationId: "ListIntentMetrics" },
  { method: "POST", path: `${BOT}/analytics/intentpaths`, operationId: "ListIntentPaths" },
  { method: "POST", path: `${BOT}/analytics/intentstagemetrics`, operationId: "ListIntentStageMetrics" },
  { method: "POST", path: `${RECOMMENDATION}/intents`, operationId: "ListRecommendedIntents" },
  { method: "POST", path: `${BOT}/analytics/sessions`, operationId: "ListSessionAnalyticsData" },
  { method: "POST", path: `${BOT}/analytics/sessionmetrics`, operationId: "ListSessionMetrics" },
  { method: "GET", path: "/tags/{resourceARN}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceARN}", operationId: "TagResource" },
  { method: "POST", path: "/testexecutions/{testExecutionId}/results", operationId: "ListTestExecutionResultItems" },
  { method: "POST", path: "/testexecutions", operationId: "ListTestExecutions" },
  { method: "POST", path: "/testsets/{testSetId}/records", operationId: "ListTestSetRecords" },
  { method: "POST", path: "/testsets", operationId: "ListTestSets" },
  { method: "POST", path: `${BOT}/analytics/utterances`, operationId: "ListUtteranceAnalyticsData" },
  { method: "POST", path: `${BOT}/analytics/utterancemetrics`, operationId: "ListUtteranceMetrics" },
  { method: "POST", path: `${RECOMMENDATION}/associatedtranscripts`, operationId: "SearchAssociatedTranscripts" },
  { method: "POST", path: "/testsets/{testSetId}/testexecutions", operationId: "StartTestExecution" },
  { method: "PUT", path: "/testsetgenerations", operationId: "StartTestSetGeneration" },
  { method: "PUT", path: `${RECOMMENDATION}/stopbotrecommendation`, operationId: "StopBotRecommendation" },
  { method: "DELETE", path: "/tags/{resourceARN}#tagKeys", operationId: "UntagResource" },
] as const satisfies readonly EndpointSpec[];

/** Union of every operation identifier of the API. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** One entry of {@link SDK_ENDPOINTS}. */
export type Endpoint = (typeof SDK_ENDPOINTS)[number];

/** Fetch implementation the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Query parameters of a request. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameters of a request, keyed by template placeholder name. */
export type PathParams = Readonly<Record<string, string>>;

/** A decoded JSON object response. */
export type JsonObject = Record<string, unknown>;

/** Pagination query parameters shared by the `List*` operations. */
export type PaginationQuery = Query & { readonly maxResults?: string; readonly nextToken?: string };

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Options of an operation: query parameters, request document and call options. */
export interface RequestOptions<Q = Query, B = JsonObject> extends CallOptions {
  readonly query?: Q;
  readonly body?: B;
}

/** Constructor options for {@link LexModelsV2Client}. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly region?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: FetchLike;
}

/** Error thrown for non-2xx responses. */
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

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Reject CR/LF so header values cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal and separator payloads. */
function encodePathParam(value: string): string {
  const lower = value.toLowerCase();
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    value.includes("\0") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c")
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Arguments of the internal request helper. */
interface CallArgs {
  readonly endpoint: EndpointSpec;
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Per-operation call details: path parameters, query and request document. */
export interface OperationRequest {
  readonly path?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Amazon Lex V2 Models API.
 *
 * @example
 * const client = new LexModelsV2Client({ region: "eu-west-1" });
 * const bot = await client.describeBot({ botId: "ABCDEFGHIJ" });
 */
export class LexModelsV2Client {
  readonly region: string;
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://models-v2-lex.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path templates are expanded with {@link encodePathParam}; a `#fragment`
   * marker carried by the OpenAPI path is dropped from the request target
   * because its values travel as query parameters.
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const base = new URL(this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const rawPath = pathTemplate.split("#")[0] ?? pathTemplate;
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch any operation of {@link SDK_ENDPOINTS} by its identifier. */
  async request<T = JsonObject>(operationId: OperationId, options: OperationRequest = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return (await this.call({ ...options, endpoint, pathParams: options.path })) as T;
  }

  /** Dispatch the operation at `index` of {@link SDK_ENDPOINTS}. */
  private async dispatch<T = JsonObject>(index: number, options: OperationRequest): Promise<T> {
    const endpoint: EndpointSpec | undefined = SDK_ENDPOINTS[index];
    if (!endpoint) {
      throw new Error(`Unknown endpoint index: ${index}`);
    }
    return (await this.call({ ...options, endpoint, pathParams: options.path })) as T;
  }

  // ---- Custom vocabulary -------------------------------------------------

  batchCreateCustomVocabularyItem(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(0, { ...request, path });
  }

  batchDeleteCustomVocabularyItem(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(1, { ...request, path });
  }

  batchUpdateCustomVocabularyItem(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(2, { ...request, path });
  }

  // ---- Bot locale --------------------------------------------------------

  describeBotLocale(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(3, { ...options, path });
  }

  buildBotLocale(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(4, { ...options, path });
  }

  updateBotLocale(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(5, { ...request, path });
  }

  deleteBotLocale(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(6, { ...options, path });
  }

  // ---- Bots --------------------------------------------------------------

  listBots(request: RequestOptions<PaginationQuery> = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(7, { ...request, ...options });
  }

  createBot(request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(8, request);
  }

  listBotAliases(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(9, { ...request, ...options, path });
  }

  createBotAlias(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(10, { ...request, path });
  }

  listBotLocales(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(11, { ...request, ...options, path });
  }

  createBotLocale(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(12, { ...request, path });
  }

  listBotVersions(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(13, { ...request, ...options, path });
  }

  createBotVersion(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(14, { ...request, path });
  }

  // ---- Exports -----------------------------------------------------------

  listExports(request: RequestOptions<PaginationQuery> = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(15, { ...request, ...options });
  }

  createExport(request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(16, request);
  }

  // ---- Intents -----------------------------------------------------------

  listIntents(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(17, { ...request, ...options, path });
  }

  createIntent(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(18, { ...request, path });
  }

  // ---- Resource policy ---------------------------------------------------

  describeResourcePolicy(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(19, { ...options, path });
  }

  createResourcePolicy(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(20, { ...request, path });
  }

  updateResourcePolicy(
    path: PathParams,
    request: RequestOptions<{ expectedRevisionId?: string }>
  ): Promise<JsonObject> {
    return this.dispatch(21, { ...request, path });
  }

  deleteResourcePolicy(
    path: PathParams,
    query: { expectedRevisionId?: string } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(22, { ...options, path, query });
  }

  createResourcePolicyStatement(
    path: PathParams,
    request: RequestOptions<{ expectedRevisionId?: string }>
  ): Promise<JsonObject> {
    return this.dispatch(23, { ...request, path });
  }

  // ---- Slots -------------------------------------------------------------

  listSlots(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(24, { ...request, ...options, path });
  }

  createSlot(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(25, { ...request, path });
  }

  // ---- Slot types --------------------------------------------------------

  listSlotTypes(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(26, { ...request, ...options, path });
  }

  createSlotType(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(27, { ...request, path });
  }

  // ---- Test sets and uploads ---------------------------------------------

  createTestSetDiscrepancyReport(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(28, { ...request, path });
  }

  createUploadUrl(options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(29, options);
  }

  // ---- Bot lifecycle -----------------------------------------------------

  describeBot(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(30, { ...options, path });
  }

  updateBot(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(31, { ...request, path });
  }

  deleteBot(
    path: PathParams,
    query: { skipResourceInUseCheck?: boolean } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(32, { ...options, path, query });
  }

  describeBotAlias(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(33, { ...options, path });
  }

  updateBotAlias(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(34, { ...request, path });
  }

  deleteBotAlias(
    path: PathParams,
    query: { skipResourceInUseCheck?: boolean } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(35, { ...options, path, query });
  }

  describeBotVersion(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(36, { ...options, path });
  }

  deleteBotVersion(
    path: PathParams,
    query: { skipResourceInUseCheck?: boolean } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(37, { ...options, path, query });
  }

  deleteCustomVocabulary(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(38, { ...options, path });
  }

  // ---- Exports and imports -----------------------------------------------

  describeExport(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(39, { ...options, path });
  }

  updateExport(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(40, { ...request, path });
  }

  deleteExport(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(41, { ...options, path });
  }

  describeImport(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(42, { ...options, path });
  }

  deleteImport(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(43, { ...options, path });
  }

  // ---- Intents -----------------------------------------------------------

  describeIntent(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(44, { ...options, path });
  }

  updateIntent(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(45, { ...request, path });
  }

  deleteIntent(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(46, { ...options, path });
  }

  deleteResourcePolicyStatement(
    path: PathParams,
    query: { expectedRevisionId?: string } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(47, { ...options, path, query });
  }

  // ---- Slots -------------------------------------------------------------

  describeSlot(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(48, { ...options, path });
  }

  updateSlot(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(49, { ...request, path });
  }

  deleteSlot(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(50, { ...options, path });
  }

  // ---- Slot types --------------------------------------------------------

  describeSlotType(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(51, { ...options, path });
  }

  updateSlotType(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(52, { ...request, path });
  }

  deleteSlotType(
    path: PathParams,
    query: { skipResourceInUseCheck?: boolean } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(53, { ...options, path, query });
  }

  // ---- Test sets ---------------------------------------------------------

  describeTestSet(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(54, { ...options, path });
  }

  updateTestSet(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(55, { ...request, path });
  }

  deleteTestSet(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(56, { ...options, path });
  }

  // ---- Utterances and recommendations ------------------------------------

  deleteUtterances(
    path: PathParams,
    query: { localeId?: string; sessionId?: string } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(57, { ...options, path, query });
  }

  describeBotRecommendation(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(58, { ...options, path });
  }

  updateBotRecommendation(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(59, { ...request, path });
  }

  describeCustomVocabularyMetadata(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(60, { ...options, path });
  }

  // ---- Test executions and generations -----------------------------------

  describeTestExecution(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(61, { ...options, path });
  }

  describeTestSetDiscrepancyReport(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(62, { ...options, path });
  }

  describeTestSetGeneration(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(63, { ...options, path });
  }

  getTestExecutionArtifactsUrl(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(64, { ...options, path });
  }

  // ---- Aggregated utterances ---------------------------------------------

  listAggregatedUtterances(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(65, { ...request, ...options, path });
  }

  // ---- Bot recommendations -----------------------------------------------

  listBotRecommendations(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(66, { ...request, ...options, path });
  }

  startBotRecommendation(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(67, { ...request, path });
  }

  // ---- Built-ins ---------------------------------------------------------

  listBuiltInIntents(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(68, { ...request, ...options, path });
  }

  listBuiltInSlotTypes(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(69, { ...request, ...options, path });
  }

  // ---- Custom vocabulary items -------------------------------------------

  listCustomVocabularyItems(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(70, { ...request, ...options, path });
  }

  // ---- Imports -----------------------------------------------------------

  listImports(request: RequestOptions<PaginationQuery> = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(71, { ...request, ...options });
  }

  startImport(request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(72, request);
  }

  // ---- Analytics ---------------------------------------------------------

  listIntentMetrics(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(73, { ...request, ...options, path });
  }

  listIntentPaths(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(74, { ...request, path });
  }

  listIntentStageMetrics(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(75, { ...request, ...options, path });
  }

  listRecommendedIntents(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(76, { ...request, ...options, path });
  }

  listSessionAnalyticsData(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(77, { ...request, ...options, path });
  }

  listSessionMetrics(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(78, { ...request, ...options, path });
  }

  // ---- Tags --------------------------------------------------------------

  listTagsForResource(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(79, { ...options, path });
  }

  tagResource(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(80, { ...request, path });
  }

  // ---- Test execution results --------------------------------------------

  listTestExecutionResultItems(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(81, { ...request, ...options, path });
  }

  listTestExecutions(
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(82, { ...request, ...options });
  }

  listTestSetRecords(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(83, { ...request, ...options, path });
  }

  listTestSets(request: RequestOptions<PaginationQuery> = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(84, { ...request, ...options });
  }

  listUtteranceAnalyticsData(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(85, { ...request, ...options, path });
  }

  listUtteranceMetrics(
    path: PathParams,
    request: RequestOptions<PaginationQuery> = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(86, { ...request, ...options, path });
  }

  searchAssociatedTranscripts(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(87, { ...request, path });
  }

  startTestExecution(path: PathParams, request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(88, { ...request, path });
  }

  startTestSetGeneration(request: RequestOptions): Promise<JsonObject> {
    return this.dispatch(89, request);
  }

  stopBotRecommendation(path: PathParams, options: CallOptions = {}): Promise<JsonObject> {
    return this.dispatch(90, { ...options, path });
  }

  untagResource(
    path: PathParams,
    query: { tagKeys: readonly string[] },
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.dispatch(91, { ...options, path, query });
  }

  // ---- Transport ---------------------------------------------------------

  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(args.endpoint.path, args.pathParams, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.headers ?? {};

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: args.endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed === undefined ? {} : parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${args.endpoint.method} ${args.endpoint.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${args.endpoint.method} ${args.endpoint.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new LexModelsV2Client(options)`. */
export function createClient(options: ClientOptions = {}): LexModelsV2Client {
  return new LexModelsV2Client(options);
}
