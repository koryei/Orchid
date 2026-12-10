/**
 * Zero-dependency TypeScript SDK for the Azure QnAMaker runtime/client API
 * (`apisguru-apis-azure.com-cognitiveservices-qnamaker-4.0-swagger`).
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
  { method: "GET", path: "/alterations", operationId: "Alterations_Get" },
  { method: "PUT", path: "/alterations", operationId: "Alterations_Replace" },
  { method: "GET", path: "/endpointSettings", operationId: "EndpointSettings_GetSettings" },
  { method: "PATCH", path: "/endpointSettings", operationId: "EndpointSettings_UpdateSettings" },
  { method: "GET", path: "/endpointkeys", operationId: "EndpointKeys_GetKeys" },
  { method: "PATCH", path: "/endpointkeys/{keyType}", operationId: "EndpointKeys_RefreshKeys" },
  { method: "GET", path: "/knowledgebases", operationId: "Knowledgebase_ListAll" },
  { method: "POST", path: "/knowledgebases/create", operationId: "Knowledgebase_Create" },
  { method: "DELETE", path: "/knowledgebases/{kbId}", operationId: "Knowledgebase_Delete" },
  { method: "GET", path: "/knowledgebases/{kbId}", operationId: "Knowledgebase_GetDetails" },
  { method: "PATCH", path: "/knowledgebases/{kbId}", operationId: "Knowledgebase_Update" },
  { method: "POST", path: "/knowledgebases/{kbId}", operationId: "Knowledgebase_Publish" },
  { method: "PUT", path: "/knowledgebases/{kbId}", operationId: "Knowledgebase_Replace" },
  { method: "GET", path: "/knowledgebases/{kbId}/{environment}/qna", operationId: "Knowledgebase_Download" },
  { method: "GET", path: "/operations/{operationId}", operationId: "Operations_GetDetails" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Runtime environment of a knowledgebase. */
export type EnvironmentType = "Prod" | "Test";

/** Endpoint key slot that can be refreshed. */
export type KeyType = "PrimaryKey" | "SecondaryKey";

/** State of a long running operation. */
export type OperationStateType = "Failed" | "NotStarted" | "Running" | "Succeeded";

/** Human readable error codes returned by the service. */
export type ErrorCodeType =
  | "BadArgument"
  | "Forbidden"
  | "NotFound"
  | "KbNotFound"
  | "Unauthorized"
  | "Unspecified"
  | "EndpointKeysError"
  | "QuotaExceeded"
  | "QnaRuntimeError"
  | "SKULimitExceeded"
  | "OperationNotFound"
  | "ServiceError"
  | "ValidationFailure"
  | "ExtractionFailure";

/** Name - value pair of metadata. */
export interface MetadataDTO {
  readonly name: string;
  readonly value: string;
}

/** Prompt for an answer. */
export interface PromptDTO {
  readonly displayOrder?: number;
  readonly displayText?: string;
  readonly qna?: QnADTO;
  readonly qnaId?: number;
}

/** Context associated with a QnA. */
export interface ContextDTO {
  readonly isContextOnly?: boolean;
  readonly prompts?: readonly PromptDTO[];
}

/** Q-A object. */
export interface QnADTO {
  readonly answer: string;
  readonly context?: ContextDTO;
  readonly id?: number;
  readonly metadata?: readonly MetadataDTO[];
  readonly questions: readonly string[];
  readonly source?: string;
}

/** Collection of words that are synonyms. */
export interface AlterationsDTO {
  readonly alterations: readonly string[];
}

/** Collection of word alterations. */
export interface WordAlterationsDTO {
  readonly wordAlterations: readonly AlterationsDTO[];
}

/** Active Learning settings of the endpoint. */
export interface ActiveLearningSettingsDTO {
  readonly enable?: string;
}

/** Endpoint settings. */
export interface EndpointSettingsDTO {
  readonly activeLearning?: ActiveLearningSettingsDTO;
}

/** Schema for EndpointKeys generate/refresh operations. */
export interface EndpointKeysDTO {
  readonly installedVersion?: string;
  readonly language?: string;
  readonly lastStableVersion?: string;
  readonly primaryEndpointKey?: string;
  readonly secondaryEndpointKey?: string;
}

/** DTO to hold details of uploaded files. */
export interface FileDTO {
  readonly fileName: string;
  readonly fileUri: string;
}

/** Post body schema for CreateKb operation. */
export interface CreateKbDTO {
  readonly defaultAnswerUsedForExtraction?: string;
  readonly enableHierarchicalExtraction?: boolean;
  readonly files?: readonly FileDTO[];
  readonly language?: string;
  readonly name: string;
  readonly qnaList?: readonly QnADTO[];
  readonly urls?: readonly string[];
}

/** Input to create KB used by the update operation. */
export interface CreateKbInputDTO {
  readonly files?: readonly FileDTO[];
  readonly qnaList?: readonly QnADTO[];
  readonly urls?: readonly string[];
}

/** PATCH body schema of Delete Operation in UpdateKb. */
export interface DeleteKbContentsDTO {
  readonly ids?: readonly number[];
  readonly sources?: readonly string[];
}

/** PATCH Body schema to represent list of Metadata to be updated. */
export interface UpdateMetadataDTO {
  readonly add?: readonly MetadataDTO[];
  readonly delete?: readonly MetadataDTO[];
}

/** PATCH Body schema for Update Kb which contains list of questions. */
export interface UpdateQuestionsDTO {
  readonly add?: readonly string[];
  readonly delete?: readonly string[];
}

/** Update Body schema to represent context to be updated. */
export interface UpdateContextDTO {
  readonly isContextOnly?: boolean;
  readonly promptsToAdd?: readonly PromptDTO[];
  readonly promptsToDelete?: readonly number[];
}

/** PATCH Body schema for Update Qna List. */
export interface UpdateQnaDTO {
  readonly answer?: string;
  readonly context?: UpdateContextDTO;
  readonly id?: number;
  readonly metadata?: UpdateMetadataDTO;
  readonly questions?: UpdateQuestionsDTO;
  readonly source?: string;
}

/** PATCH body schema for Update operation in Update Kb. */
export interface UpdateKbContentsDTO {
  readonly name?: string;
  readonly qnaList?: readonly UpdateQnaDTO[];
  readonly urls?: readonly string[];
}

/** Contains list of QnAs to be updated. */
export interface UpdateKbOperationDTO {
  readonly add?: CreateKbInputDTO;
  readonly defaultAnswerUsedForExtraction?: string;
  readonly delete?: DeleteKbContentsDTO;
  readonly enableHierarchicalExtraction?: boolean;
  readonly update?: UpdateKbContentsDTO;
}

/** Post body schema for Replace KB operation. */
export interface ReplaceKbDTO {
  readonly qnAList: readonly QnADTO[];
}

/** Response schema for CreateKb operation. */
export interface KnowledgebaseDTO {
  readonly hostName?: string;
  readonly id?: string;
  readonly lastAccessedTimestamp?: string;
  readonly lastChangedTimestamp?: string;
  readonly lastPublishedTimestamp?: string;
  readonly name?: string;
  readonly sources?: readonly string[];
  readonly urls?: readonly string[];
  readonly userId?: string;
}

/** Collection of knowledgebases owned by a user. */
export interface KnowledgebasesDTO {
  readonly knowledgebases?: readonly KnowledgebaseDTO[];
}

/** List of QnADTO. */
export interface QnADocumentsDTO {
  readonly qnaDocuments?: readonly QnADTO[];
}

/** An object containing more specific information about the error. */
export interface InnerErrorModel {
  readonly code?: string;
  readonly innerError?: InnerErrorModel;
}

/** The error object. */
export interface ErrorModel {
  readonly code: ErrorCodeType;
  readonly details?: readonly ErrorModel[];
  readonly innerError?: InnerErrorModel;
  readonly message?: string;
  readonly target?: string;
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorModel;
}

/** Record to track long running operation. */
export interface Operation {
  readonly createdTimestamp?: string;
  readonly errorResponse?: ErrorResponse;
  readonly lastActionTimestamp?: string;
  readonly operationId?: string;
  readonly operationState?: OperationStateType;
  readonly resourceLocation?: string;
  readonly userId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the QnAMaker v4.0 client endpoint. */
  baseUrl?: string;
  /** Value of the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by the knowledgebase-id scoped operations. */
export interface KbIdParams {
  kbId: string;
}

/** Options accepted by `Knowledgebase_Download`. */
export interface KbDownloadParams {
  kbId: string;
  environment: EnvironmentType;
}

/** Options accepted by `EndpointKeys_RefreshKeys`. */
export interface RefreshKeysParams {
  keyType: KeyType;
}

/** Options accepted by `Operations_GetDetails`. */
export interface OperationDetailsParams {
  operationId: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure QnAMaker v4.0 API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.QNA_KEY });
 * const bases = await client.knowledgebaseListAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /alterations` - download alterations from runtime. */
  async alterationsGet(options: RequestOptions = {}): Promise<WordAlterationsDTO> {
    return this.request<WordAlterationsDTO>("GET", "/alterations", undefined, options);
  }

  /** `PUT /alterations` - replace alterations data. */
  async alterationsReplace(
    body: WordAlterationsDTO,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", "/alterations", body, options);
  }

  /** `GET /endpointSettings` - get endpoint settings. */
  async endpointSettingsGetSettings(options: RequestOptions = {}): Promise<EndpointSettingsDTO> {
    return this.request<EndpointSettingsDTO>("GET", "/endpointSettings", undefined, options);
  }

  /** `PATCH /endpointSettings` - update endpoint settings. */
  async endpointSettingsUpdateSettings(
    body: EndpointSettingsDTO,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("PATCH", "/endpointSettings", body, options);
  }

  /** `GET /endpointkeys` - get endpoint keys. */
  async endpointKeysGetKeys(options: RequestOptions = {}): Promise<EndpointKeysDTO> {
    return this.request<EndpointKeysDTO>("GET", "/endpointkeys", undefined, options);
  }

  /** `PATCH /endpointkeys/{keyType}` - regenerate an endpoint key. */
  async endpointKeysRefreshKeys(
    params: RefreshKeysParams,
    options: RequestOptions = {}
  ): Promise<EndpointKeysDTO> {
    const path = `/endpointkeys/${encodeSegment(params.keyType, "keyType")}`;
    return this.request<EndpointKeysDTO>("PATCH", path, undefined, options);
  }

  /** `GET /knowledgebases` - list every knowledgebase of the user. */
  async knowledgebaseListAll(options: RequestOptions = {}): Promise<KnowledgebasesDTO> {
    return this.request<KnowledgebasesDTO>("GET", "/knowledgebases", undefined, options);
  }

  /** `POST /knowledgebases/create` - start creating a knowledgebase. */
  async knowledgebaseCreate(body: CreateKbDTO, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/knowledgebases/create", body, options);
  }

  /** `GET /knowledgebases/{kbId}` - get details of one knowledgebase. */
  async knowledgebaseGetDetails(
    params: KbIdParams,
    options: RequestOptions = {}
  ): Promise<KnowledgebaseDTO> {
    return this.request<KnowledgebaseDTO>(
      "GET",
      `/knowledgebases/${encodeSegment(params.kbId, "kbId")}`,
      undefined,
      options
    );
  }

  /** `PATCH /knowledgebases/{kbId}` - update a knowledgebase. */
  async knowledgebaseUpdate(
    params: KbIdParams,
    body: UpdateKbOperationDTO,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      `/knowledgebases/${encodeSegment(params.kbId, "kbId")}`,
      body,
      options
    );
  }

  /** `POST /knowledgebases/{kbId}` - publish a knowledgebase. */
  async knowledgebasePublish(params: KbIdParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `/knowledgebases/${encodeSegment(params.kbId, "kbId")}`,
      undefined,
      options
    );
  }

  /** `PUT /knowledgebases/{kbId}` - replace knowledgebase contents. */
  async knowledgebaseReplace(
    params: KbIdParams,
    body: ReplaceKbDTO,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      `/knowledgebases/${encodeSegment(params.kbId, "kbId")}`,
      body,
      options
    );
  }

  /** `DELETE /knowledgebases/{kbId}` - delete a knowledgebase and its data. */
  async knowledgebaseDelete(params: KbIdParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/knowledgebases/${encodeSegment(params.kbId, "kbId")}`,
      undefined,
      options
    );
  }

  /** `GET /knowledgebases/{kbId}/{environment}/qna` - download a knowledgebase. */
  async knowledgebaseDownload(
    params: KbDownloadParams,
    options: RequestOptions = {}
  ): Promise<QnADocumentsDTO> {
    const path =
      `/knowledgebases/${encodeSegment(params.kbId, "kbId")}` +
      `/${encodeSegment(params.environment, "environment")}/qna`;
    return this.request<QnADocumentsDTO>("GET", path, undefined, options);
  }

  /** `GET /operations/{operationId}` - get details of a long running operation. */
  async operationsGetDetails(
    params: OperationDetailsParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const path = `/operations/${encodeSegment(params.operationId, "operationId")}`;
    return this.request<Operation>("GET", path, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
