/**
 * Zero-dependency TypeScript SDK for the Etherpad HTTP API
 * (`apisguru-apis-etherpad.local-1.2.15-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every `(METHOD, path)` pair of the OpenAPI document is
 * exposed through {@link SDK_ENDPOINTS} and through a typed operation pair on
 * {@link OrchidClient}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryInput = Record<string, string | number | boolean | null | undefined>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `apikey` query parameter (`ApiKey` security scheme). */
  apiKey?: string;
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

/** Standard Etherpad response envelope. */
export interface ApiEnvelope<T = unknown> {
  readonly code?: number;
  readonly message?: string;
  readonly data?: T;
}

export interface AuthorIdData {
  readonly authorID?: string;
}
export interface GroupIdData {
  readonly groupID?: string;
}
export interface SessionIdData {
  readonly sessionID?: string;
}
export interface ReadOnlyIdData {
  readonly readOnlyID?: string;
}
export interface HtmlData {
  readonly html?: string;
}
export interface TextData {
  readonly text?: string;
}
export interface PadIdsData {
  readonly padIDs?: readonly string[];
}
export interface GroupIdsData {
  readonly groupIDs?: readonly string[];
}
export interface AuthorIdsData {
  readonly authorIDs?: readonly string[];
}
export interface RevisionsData {
  readonly revisions?: number;
}
export interface LastEditedData {
  readonly lastEdited?: number;
}
export interface PublicStatusData {
  readonly publicStatus?: boolean;
}
export interface PadUsersCountData {
  readonly padUsersCount?: number;
}
export interface AuthorInfo {
  readonly id?: string;
  readonly name?: string;
  readonly colorId?: string;
  readonly timestamp?: number;
}
export interface AuthorInfoData {
  readonly info?: AuthorInfo;
}
export interface ChatMessage {
  readonly text?: string;
  readonly time?: number;
  readonly userId?: string;
  readonly userName?: string;
}
export interface ChatHeadData {
  readonly chatHead?: ChatMessage;
}
export interface ChatMessagesData {
  readonly messages?: readonly ChatMessage[];
}
export interface PadUsersData {
  readonly padUsers?: readonly AuthorInfo[];
}
export interface SessionInfo {
  readonly id?: string;
  readonly groupID?: string;
  readonly authorID?: string;
  readonly validUntil?: number;
}
export interface SessionInfoData {
  readonly info?: SessionInfo;
}
export interface SessionsData {
  readonly sessions?: readonly SessionInfo[];
}

export type PadIdParams = { padID?: string };
export type TextParams = { padID?: string; text?: string };
export type ChatParams = { padID?: string; text?: string; authorID?: string; time?: string };
export type CopyParams = { sourceID?: string; destinationID?: string; force?: string };
export type RevParams = { padID?: string; rev?: string };
export type GroupIdParams = { groupID?: string };
export type AuthorIdParams = { authorID?: string };
export type SessionIdParams = { sessionID?: string };
export type ChatHistoryParams = { padID?: string; start?: string; end?: string };
export type CreateAuthorParams = { name?: string };
export type AuthorMapperParams = { authorMapper?: string; name?: string };
export type DiffHtmlParams = { padID?: string; startRev?: string; endRev?: string };
export type GroupMapperParams = { groupMapper?: string };
export type GroupPadParams = { groupID?: string; padName?: string; text?: string };
export type SessionParams = { groupID?: string; authorID?: string; validUntil?: string };
export type HtmlParams = { padID?: string; html?: string };
export type PublicStatusParams = { padID?: string; publicStatus?: string };
export type ClientsMessageParams = { padID?: string; msg?: string };
export type RoIdParams = { roID?: string };

/** The `GET`/`POST` pair a single OpenAPI path exposes. */
export interface OperationPair<Q extends QueryInput, R> {
  readonly get: (params?: Q, options?: RequestOptions) => Promise<R>;
  readonly post: (params?: Q, options?: RequestOptions) => Promise<R>;
}

const DEFAULT_BASE_URL = "http://etherpad.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATION_NAMES: readonly string[] = [
  "appendChatMessage",
  "appendText",
  "checkToken",
  "copyPad",
  "copyPadWithoutHistory",
  "createAuthor",
  "createAuthorIfNotExistsFor",
  "createDiffHTML",
  "createGroup",
  "createGroupIfNotExistsFor",
  "createGroupPad",
  "createPad",
  "createSession",
  "deleteGroup",
  "deletePad",
  "deleteSession",
  "getAttributePool",
  "getAuthorName",
  "getChatHead",
  "getChatHistory",
  "getHTML",
  "getLastEdited",
  "getPadID",
  "getPublicStatus",
  "getReadOnlyID",
  "getRevisionChangeset",
  "getRevisionsCount",
  "getSavedRevisionsCount",
  "getSessionInfo",
  "getStats",
  "getText",
  "listAllGroups",
  "listAllPads",
  "listAuthorsOfPad",
  "listPads",
  "listPadsOfAuthor",
  "listSavedRevisions",
  "listSessionsOfAuthor",
  "listSessionsOfGroup",
  "movePad",
  "padUsers",
  "padUsersCount",
  "restoreRevision",
  "saveRevision",
  "sendClientsMessage",
  "setHTML",
  "setPublicStatus",
  "setText",
];

/**
 * 100% of the operations defined in the OpenAPI document.
 *
 * Every path of this API is a flat `/<operationName>` resource that answers
 * both `GET` and `POST`, so the manifest is derived from the operation names.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_NAMES.flatMap((name) => [
  { method: "GET", path: `/${name}`, operationId: `${name}UsingGET` },
  { method: "POST", path: `/${name}`, operationId: `${name}UsingPOST` },
]);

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
 * Typed client for the Etherpad HTTP API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const pad = await client.listAllPads.get();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  readonly appendChatMessage: OperationPair<ChatParams, ApiEnvelope> = this.pair("/appendChatMessage");
  readonly appendText: OperationPair<TextParams, ApiEnvelope> = this.pair("/appendText");
  readonly checkToken: OperationPair<QueryInput, ApiEnvelope> = this.pair("/checkToken");
  readonly copyPad: OperationPair<CopyParams, ApiEnvelope> = this.pair("/copyPad");
  readonly copyPadWithoutHistory: OperationPair<CopyParams, ApiEnvelope> =
    this.pair("/copyPadWithoutHistory");
  readonly createAuthor: OperationPair<CreateAuthorParams, ApiEnvelope<AuthorIdData>> =
    this.pair("/createAuthor");
  readonly createAuthorIfNotExistsFor: OperationPair<AuthorMapperParams, ApiEnvelope<AuthorIdData>> =
    this.pair("/createAuthorIfNotExistsFor");
  readonly createDiffHTML: OperationPair<DiffHtmlParams, ApiEnvelope> = this.pair("/createDiffHTML");
  readonly createGroup: OperationPair<QueryInput, ApiEnvelope<GroupIdData>> = this.pair("/createGroup");
  readonly createGroupIfNotExistsFor: OperationPair<GroupMapperParams, ApiEnvelope<GroupIdData>> =
    this.pair("/createGroupIfNotExistsFor");
  readonly createGroupPad: OperationPair<GroupPadParams, ApiEnvelope> = this.pair("/createGroupPad");
  readonly createPad: OperationPair<TextParams, ApiEnvelope> = this.pair("/createPad");
  readonly createSession: OperationPair<SessionParams, ApiEnvelope<SessionIdData>> =
    this.pair("/createSession");
  readonly deleteGroup: OperationPair<GroupIdParams, ApiEnvelope> = this.pair("/deleteGroup");
  readonly deletePad: OperationPair<PadIdParams, ApiEnvelope> = this.pair("/deletePad");
  readonly deleteSession: OperationPair<SessionIdParams, ApiEnvelope> = this.pair("/deleteSession");
  readonly getAttributePool: OperationPair<PadIdParams, ApiEnvelope> = this.pair("/getAttributePool");
  readonly getAuthorName: OperationPair<AuthorIdParams, ApiEnvelope<AuthorInfoData>> =
    this.pair("/getAuthorName");
  readonly getChatHead: OperationPair<PadIdParams, ApiEnvelope<ChatHeadData>> = this.pair("/getChatHead");
  readonly getChatHistory: OperationPair<ChatHistoryParams, ApiEnvelope<ChatMessagesData>> =
    this.pair("/getChatHistory");
  readonly getHTML: OperationPair<RevParams, ApiEnvelope<HtmlData>> = this.pair("/getHTML");
  readonly getLastEdited: OperationPair<PadIdParams, ApiEnvelope<LastEditedData>> =
    this.pair("/getLastEdited");
  readonly getPadID: OperationPair<RoIdParams, ApiEnvelope> = this.pair("/getPadID");
  readonly getPublicStatus: OperationPair<PadIdParams, ApiEnvelope<PublicStatusData>> =
    this.pair("/getPublicStatus");
  readonly getReadOnlyID: OperationPair<PadIdParams, ApiEnvelope<ReadOnlyIdData>> =
    this.pair("/getReadOnlyID");
  readonly getRevisionChangeset: OperationPair<RevParams, ApiEnvelope> =
    this.pair("/getRevisionChangeset");
  readonly getRevisionsCount: OperationPair<PadIdParams, ApiEnvelope<RevisionsData>> =
    this.pair("/getRevisionsCount");
  readonly getSavedRevisionsCount: OperationPair<PadIdParams, ApiEnvelope> =
    this.pair("/getSavedRevisionsCount");
  readonly getSessionInfo: OperationPair<SessionIdParams, ApiEnvelope<SessionInfoData>> =
    this.pair("/getSessionInfo");
  readonly getStats: OperationPair<QueryInput, ApiEnvelope> = this.pair("/getStats");
  readonly getText: OperationPair<RevParams, ApiEnvelope<TextData>> = this.pair("/getText");
  readonly listAllGroups: OperationPair<QueryInput, ApiEnvelope<GroupIdsData>> =
    this.pair("/listAllGroups");
  readonly listAllPads: OperationPair<QueryInput, ApiEnvelope<PadIdsData>> = this.pair("/listAllPads");
  readonly listAuthorsOfPad: OperationPair<PadIdParams, ApiEnvelope<AuthorIdsData>> =
    this.pair("/listAuthorsOfPad");
  readonly listPads: OperationPair<GroupIdParams, ApiEnvelope<PadIdsData>> = this.pair("/listPads");
  readonly listPadsOfAuthor: OperationPair<AuthorIdParams, ApiEnvelope<PadIdsData>> =
    this.pair("/listPadsOfAuthor");
  readonly listSavedRevisions: OperationPair<PadIdParams, ApiEnvelope> = this.pair("/listSavedRevisions");
  readonly listSessionsOfAuthor: OperationPair<AuthorIdParams, ApiEnvelope<SessionsData>> =
    this.pair("/listSessionsOfAuthor");
  readonly listSessionsOfGroup: OperationPair<GroupIdParams, ApiEnvelope<SessionsData>> =
    this.pair("/listSessionsOfGroup");
  readonly movePad: OperationPair<CopyParams, ApiEnvelope> = this.pair("/movePad");
  readonly padUsers: OperationPair<PadIdParams, ApiEnvelope<PadUsersData>> = this.pair("/padUsers");
  readonly padUsersCount: OperationPair<PadIdParams, ApiEnvelope<PadUsersCountData>> =
    this.pair("/padUsersCount");
  readonly restoreRevision: OperationPair<RevParams, ApiEnvelope> = this.pair("/restoreRevision");
  readonly saveRevision: OperationPair<RevParams, ApiEnvelope> = this.pair("/saveRevision");
  readonly sendClientsMessage: OperationPair<ClientsMessageParams, ApiEnvelope> =
    this.pair("/sendClientsMessage");
  readonly setHTML: OperationPair<HtmlParams, ApiEnvelope> = this.pair("/setHTML");
  readonly setPublicStatus: OperationPair<PublicStatusParams, ApiEnvelope> =
    this.pair("/setPublicStatus");
  readonly setText: OperationPair<TextParams, ApiEnvelope> = this.pair("/setText");

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an origin-locked URL for a known endpoint path. */
  buildUrl(path: string, query: QueryInput = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("..") || relative.includes("\\")) {
      throw new Error(`Unsafe path: ${relative}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation by method and path. */
  async request<R>(
    method: string,
    path: string,
    params: QueryInput = {},
    options: RequestOptions = {}
  ): Promise<R> {
    const query: QueryInput = { ...params };
    if (this.apiKey !== undefined && query.apikey === undefined) {
      query.apikey = this.apiKey;
    }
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
          return parsed as R;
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

  private pair<Q extends QueryInput, R>(path: string): OperationPair<Q, R> {
    return {
      get: (params?: Q, options?: RequestOptions) =>
        this.request<R>("GET", path, params ?? {}, options ?? {}),
      post: (params?: Q, options?: RequestOptions) =>
        this.request<R>("POST", path, params ?? {}, options ?? {}),
    };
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
