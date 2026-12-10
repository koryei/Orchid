/**
 * Zero-dependency TypeScript SDK for the Google Forms API v1
 * (`apisguru-apis-googleapis.com-forms-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type { UpdateReply } from "./reply";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/forms", operationId: "forms.forms.create" },
  { method: "GET", path: "/v1/forms/{formId}", operationId: "forms.forms.get" },
  { method: "POST", path: "/v1/forms/{formId}:batchUpdate", operationId: "forms.forms.batchUpdate" },
  {
    method: "GET",
    path: "/v1/forms/{formId}/responses",
    operationId: "forms.forms.responses.list",
  },
  {
    method: "GET",
    path: "/v1/forms/{formId}/responses/{responseId}",
    operationId: "forms.forms.responses.get",
  },
  { method: "GET", path: "/v1/forms/{formId}/watches", operationId: "forms.forms.watches.list" },
  { method: "POST", path: "/v1/forms/{formId}/watches", operationId: "forms.forms.watches.create" },
  {
    method: "DELETE",
    path: "/v1/forms/{formId}/watches/{watchId}",
    operationId: "forms.forms.watches.delete",
  },
  {
    method: "POST",
    path: "/v1/forms/{formId}/watches/{watchId}:renew",
    operationId: "forms.forms.watches.renew",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The general information for a form. */
export interface Info {
  readonly title?: string;
  readonly description?: string;
  readonly documentTitle?: string;
}

/** Properties of embedded media. */
export interface MediaProperties {
  readonly alignment?: "ALIGNMENT_UNSPECIFIED" | "LEFT" | "RIGHT" | "CENTER";
  readonly width?: number;
}

/** Data representing an image. */
export interface Image {
  readonly altText?: string;
  readonly contentUri?: string;
  readonly properties?: MediaProperties;
  readonly sourceUri?: string;
}

/** Data representing a video. */
export interface Video {
  readonly properties?: MediaProperties;
  readonly youtubeUri?: string;
}

/** An option for a choice question. */
export interface Option {
  readonly value?: string;
  readonly image?: Image;
  readonly isOther?: boolean;
  readonly goToAction?:
    | "GO_TO_ACTION_UNSPECIFIED"
    | "NEXT_SECTION"
    | "RESTART_FORM"
    | "SUBMIT_FORM";
  readonly goToSectionId?: string;
}

/** A radio/checkbox/dropdown question. */
export interface ChoiceQuestion {
  readonly type?: "CHOICE_TYPE_UNSPECIFIED" | "RADIO" | "CHECKBOX" | "DROP_DOWN";
  readonly options?: readonly Option[];
  readonly shuffle?: boolean;
}

/** A text-based question. */
export interface TextQuestion {
  readonly paragraph?: boolean;
}

/** A scale question. */
export interface ScaleQuestion {
  readonly low?: number;
  readonly high?: number;
  readonly lowLabel?: string;
  readonly highLabel?: string;
}

/** A date question. */
export interface DateQuestion {
  readonly includeTime?: boolean;
  readonly includeYear?: boolean;
}

/** A time question. */
export interface TimeQuestion {
  readonly duration?: boolean;
}

/** A file upload question. */
export interface FileUploadQuestion {
  readonly folderId?: string;
  readonly maxFiles?: number;
  readonly maxFileSize?: string;
  readonly types?: readonly string[];
}

/** Configuration for a question that is part of a question group. */
export interface RowQuestion {
  readonly title?: string;
}

/** A single correct answer for a question. */
export interface CorrectAnswer {
  readonly value?: string;
}

/** The answer key for a question. */
export interface CorrectAnswers {
  readonly answers?: readonly CorrectAnswer[];
}

/** Link for text. */
export interface TextLink {
  readonly displayText?: string;
  readonly uri?: string;
}

/** Link to a video. */
export interface VideoLink {
  readonly displayText?: string;
  readonly youtubeUri?: string;
}

/** Supplementary material to the feedback. */
export interface ExtraMaterial {
  readonly link?: TextLink;
  readonly video?: VideoLink;
}

/** Feedback for a respondent about their response to a question. */
export interface Feedback {
  readonly text?: string;
  readonly material?: readonly ExtraMaterial[];
}

/** Grading for a single question. */
export interface Grading {
  readonly pointValue?: number;
  readonly correctAnswers?: CorrectAnswers;
  readonly whenRight?: Feedback;
  readonly whenWrong?: Feedback;
  readonly generalFeedback?: Feedback;
}

/** Any question. The specific type is known by its `kind`. */
export interface Question {
  readonly questionId?: string;
  readonly required?: boolean;
  readonly grading?: Grading;
  readonly choiceQuestion?: ChoiceQuestion;
  readonly textQuestion?: TextQuestion;
  readonly scaleQuestion?: ScaleQuestion;
  readonly dateQuestion?: DateQuestion;
  readonly timeQuestion?: TimeQuestion;
  readonly fileUploadQuestion?: FileUploadQuestion;
  readonly rowQuestion?: RowQuestion;
}

/** A grid of choices shared by every row question. */
export interface Grid {
  readonly columns?: ChoiceQuestion;
  readonly shuffleQuestions?: boolean;
}

/** A question that comprises multiple questions grouped together. */
export interface QuestionGroupItem {
  readonly grid?: Grid;
  readonly image?: Image;
  readonly questions?: readonly Question[];
}

/** A form item containing a single question. */
export interface QuestionItem {
  readonly question?: Question;
  readonly image?: Image;
}

/** An item containing an image. */
export interface ImageItem {
  readonly image?: Image;
}

/** An item containing a video. */
export interface VideoItem {
  readonly caption?: string;
  readonly video?: Video;
}

/** A page break item. */
export interface PageBreakItem {
  readonly [key: string]: never;
}

/** A text item. */
export interface TextItem {
  readonly [key: string]: never;
}

/** A single item of the form. */
export interface Item {
  readonly itemId?: string;
  readonly title?: string;
  readonly description?: string;
  readonly questionItem?: QuestionItem;
  readonly questionGroupItem?: QuestionGroupItem;
  readonly imageItem?: ImageItem;
  readonly videoItem?: VideoItem;
  readonly pageBreakItem?: PageBreakItem;
  readonly textItem?: TextItem;
}

/** Settings related to quiz forms and grading. */
export interface QuizSettings {
  readonly isQuiz?: boolean;
}

/** A form's settings. */
export interface FormSettings {
  readonly quizSettings?: QuizSettings;
}

/** A Google Forms document. */
export interface Form {
  readonly formId?: string;
  readonly info?: Info;
  readonly items?: readonly Item[];
  readonly linkedSheetId?: string;
  readonly responderUri?: string;
  readonly revisionId?: string;
  readonly settings?: FormSettings;
}

/** An answer to a question represented as text. */
export interface TextAnswer {
  readonly value?: string;
}

/** A question's answers as text. */
export interface TextAnswers {
  readonly answers?: readonly TextAnswer[];
}

/** Info for a single file submitted to a file upload question. */
export interface FileUploadAnswer {
  readonly fileId?: string;
  readonly fileName?: string;
  readonly mimeType?: string;
}

/** All submitted files for a file upload question. */
export interface FileUploadAnswers {
  readonly answers?: readonly FileUploadAnswer[];
}

/** Grade information associated with an answer. */
export interface Grade {
  readonly score?: number;
  readonly correct?: boolean;
  readonly feedback?: Feedback;
}

/** The submitted answer for a question. */
export interface Answer {
  readonly questionId?: string;
  readonly textAnswers?: TextAnswers;
  readonly fileUploadAnswers?: FileUploadAnswers;
  readonly grade?: Grade;
}

/** A form response. */
export interface FormResponse {
  readonly answers?: Record<string, Answer>;
  readonly createTime?: string;
  readonly formId?: string;
  readonly lastSubmittedTime?: string;
  readonly respondentEmail?: string;
  readonly responseId?: string;
  readonly totalScore?: number;
}

/** Response to a list responses request. */
export interface ListFormResponsesResponse {
  readonly responses?: readonly FormResponse[];
  readonly nextPageToken?: string;
}

/** A Pub/Sub topic target. */
export interface CloudPubsubTopic {
  readonly topicName?: string;
}

/** The target for notification delivery. */
export interface WatchTarget {
  readonly topic?: CloudPubsubTopic;
}

/** A watch for events for a form. */
export interface Watch {
  readonly id?: string;
  readonly target?: WatchTarget;
  readonly eventType?: "EVENT_TYPE_UNSPECIFIED" | "SCHEMA" | "RESPONSES";
  readonly createTime?: string;
  readonly expireTime?: string;
  readonly state?: "STATE_UNSPECIFIED" | "ACTIVE" | "SUSPENDED";
  readonly errorType?:
    | "ERROR_TYPE_UNSPECIFIED"
    | "PROJECT_NOT_AUTHORIZED"
    | "NO_USER_ACCESS"
    | "OTHER_ERRORS";
}

/** The response of a list watches request. */
export interface ListWatchesResponse {
  readonly watches?: readonly Watch[];
}

/** Create a new watch. */
export interface CreateWatchRequest {
  readonly watch?: Watch;
  readonly watchId?: string;
}

/** Renew an existing watch for seven days. */
export interface RenewWatchRequest {
  readonly [key: string]: never;
}

/** Control over how write requests are executed. */
export interface WriteControl {
  readonly requiredRevisionId?: string;
  readonly targetRevisionId?: string;
}

/** A location in a form. */
export interface Location {
  readonly index?: number;
}

/** Create an item in a form. */
export interface CreateItemRequest {
  readonly item?: Item;
  readonly location?: Location;
}

/** Delete an item in a form. */
export interface DeleteItemRequest {
  readonly location?: Location;
}

/** Move an item in a form. */
export interface MoveItemRequest {
  readonly originalLocation?: Location;
  readonly newLocation?: Location;
}

/** Update the form's info. */
export interface UpdateFormInfoRequest {
  readonly info?: Info;
  readonly updateMask?: string;
}

/** Update an item in a form. */
export interface UpdateItemRequest {
  readonly item?: Item;
  readonly location?: Location;
  readonly updateMask?: string;
}

/** Update the form's settings. */
export interface UpdateSettingsRequest {
  readonly settings?: FormSettings;
  readonly updateMask?: string;
}

/** The kinds of update requests that can be made. */
export interface UpdateRequest {
  readonly createItem?: CreateItemRequest;
  readonly updateItem?: UpdateItemRequest;
  readonly moveItem?: MoveItemRequest;
  readonly deleteItem?: DeleteItemRequest;
  readonly updateFormInfo?: UpdateFormInfoRequest;
  readonly updateSettings?: UpdateSettingsRequest;
}

/** A batch of updates to perform on a form. */
export interface BatchUpdateFormRequest {
  readonly requests?: readonly UpdateRequest[];
  readonly includeFormInResponse?: boolean;
  readonly writeControl?: WriteControl;
}

/** Response to a batch update request. */
export interface BatchUpdateFormResponse {
  readonly form?: Form;
  readonly replies?: readonly UpdateReply[];
  readonly writeControl?: WriteControl;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Common query parameters accepted by every operation. */
export interface CommonParams {
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** Return the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota accounting. */
  quotaUser?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
}

/** Parameters accepted by {@link FormsClient.listResponses}. */
export interface ListResponsesParams extends CommonParams {
  /** Only return responses matching this filter (e.g. `timestamp > 2020-01-01T00:00:00Z`). */
  filter?: string;
  /** Maximum number of responses to return (up to 5000). */
  pageSize?: number;
  /** Page token returned by a previous list call. */
  pageToken?: string;
}

/** Constructor options for {@link FormsClient}. */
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
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://forms.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const defaultFetch: FetchLike = (input, init) =>
  globalThis.fetch(typeof input === "string" || input instanceof URL ? input : input.url, init);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.includes("%2F") || encoded.includes("%5C")) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encoded;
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

function queryOf(params: CommonParams): Record<string, QueryValue> {
  return {
    fields: params.fields,
    key: params.key,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    alt: params.alt,
  };
}

/**
 * Typed client for the Google Forms API.
 *
 * @example
 * const client = new FormsClient({ accessToken: token });
 * const form = await client.getForm("1FAIpQLSe");
 */
export class FormsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly accessToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? defaultFetch;
    this.accessToken = options.accessToken;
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

  /** `POST /v1/forms` — create a new form. */
  async createForm(
    body: Form,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Form> {
    return this.request<Form>("POST", "/v1/forms", queryOf(params), body, options);
  }

  /** `GET /v1/forms/{formId}` — get a form. */
  async getForm(
    formId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Form> {
    return this.request<Form>(
      "GET",
      `/v1/forms/${segment(formId, "formId")}`,
      queryOf(params),
      undefined,
      options
    );
  }

  /** `POST /v1/forms/{formId}:batchUpdate` — apply a batch of updates. */
  async batchUpdate(
    formId: string,
    body: BatchUpdateFormRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<BatchUpdateFormResponse> {
    return this.request<BatchUpdateFormResponse>(
      "POST",
      `/v1/forms/${segment(formId, "formId")}:batchUpdate`,
      queryOf(params),
      body,
      options
    );
  }

  /** `GET /v1/forms/{formId}/responses` — list a form's responses. */
  async listResponses(
    formId: string,
    params: ListResponsesParams = {},
    options: RequestOptions = {}
  ): Promise<ListFormResponsesResponse> {
    return this.request<ListFormResponsesResponse>(
      "GET",
      `/v1/forms/${segment(formId, "formId")}/responses`,
      {
        ...queryOf(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/forms/{formId}/responses/{responseId}` — get one response. */
  async getResponse(
    formId: string,
    responseId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<FormResponse> {
    return this.request<FormResponse>(
      "GET",
      `/v1/forms/${segment(formId, "formId")}/responses/${segment(responseId, "responseId")}`,
      queryOf(params),
      undefined,
      options
    );
  }

  /** `GET /v1/forms/{formId}/watches` — list the watches of a form. */
  async listWatches(
    formId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ListWatchesResponse> {
    return this.request<ListWatchesResponse>(
      "GET",
      `/v1/forms/${segment(formId, "formId")}/watches`,
      queryOf(params),
      undefined,
      options
    );
  }

  /** `POST /v1/forms/{formId}/watches` — create a watch. */
  async createWatch(
    formId: string,
    body: CreateWatchRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Watch> {
    return this.request<Watch>(
      "POST",
      `/v1/forms/${segment(formId, "formId")}/watches`,
      queryOf(params),
      body,
      options
    );
  }

  /** `DELETE /v1/forms/{formId}/watches/{watchId}` — delete a watch. */
  async deleteWatch(
    formId: string,
    watchId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      `/v1/forms/${segment(formId, "formId")}/watches/${segment(watchId, "watchId")}`,
      queryOf(params),
      undefined,
      options
    );
  }

  /** `POST /v1/forms/{formId}/watches/{watchId}:renew` — renew a watch. */
  async renewWatch(
    formId: string,
    watchId: string,
    body: RenewWatchRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Watch> {
    return this.request<Watch>(
      "POST",
      `/v1/forms/${segment(formId, "formId")}/watches/${segment(watchId, "watchId")}:renew`,
      queryOf(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new FormsClient(options)`. */
export function createClient(options: ClientOptions = {}): FormsClient {
  return new FormsClient(options);
}
