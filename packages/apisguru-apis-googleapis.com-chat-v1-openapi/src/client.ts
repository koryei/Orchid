/**
 * Zero-dependency TypeScript SDK for the Google Chat API
 * (`apisguru-apis-googleapis.com-chat-v1-openapi`).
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
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/v1/media/{resourceName}", operationId: "chat.media.download" },
  { method: "GET", path: "/v1/spaces", operationId: "chat.spaces.list" },
  { method: "POST", path: "/v1/spaces", operationId: "chat.spaces.create" },
  { method: "GET", path: "/v1/spaces:findDirectMessage", operationId: "chat.spaces.findDirectMessage" },
  { method: "POST", path: "/v1/spaces:setup", operationId: "chat.spaces.setup" },
  { method: "DELETE", path: "/v1/{name}", operationId: "chat.spaces.messages.reactions.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "chat.spaces.messages.attachments.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "chat.spaces.messages.patch" },
  { method: "PUT", path: "/v1/{name}", operationId: "chat.spaces.messages.update" },
  { method: "POST", path: "/v1/{name}:completeImport", operationId: "chat.spaces.completeImport" },
  { method: "POST", path: "/v1/{parent}/attachments:upload", operationId: "chat.media.upload" },
  { method: "GET", path: "/v1/{parent}/members", operationId: "chat.spaces.members.list" },
  { method: "POST", path: "/v1/{parent}/members", operationId: "chat.spaces.members.create" },
  { method: "GET", path: "/v1/{parent}/messages", operationId: "chat.spaces.messages.list" },
  { method: "POST", path: "/v1/{parent}/messages", operationId: "chat.spaces.messages.create" },
  { method: "GET", path: "/v1/{parent}/reactions", operationId: "chat.spaces.messages.reactions.list" },
  { method: "POST", path: "/v1/{parent}/reactions", operationId: "chat.spaces.messages.reactions.create" },
] as const satisfies readonly EndpointSpec[];

/** Identifier of one of the operations exposed by the SDK. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

const ENDPOINTS: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Look up the OpenAPI metadata of an operation id. */
export function endpointFor(operationId: OperationId): EndpointSpec {
  const endpoint = ENDPOINTS.get(operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Media resource returned by the download endpoint. */
export interface Media {
  resourceName?: string;
}

/** An attachment in Google Chat. */
export interface Attachment {
  name?: string;
  contentName?: string;
  contentType?: string;
  thumbnailUri?: string;
  downloadUri?: string;
  source?: string;
  attachmentDataRef?: { resourceName?: string; attachmentUploadToken?: string };
  driveDataRef?: { driveFileId?: string };
}

/** A space in Google Chat. */
export interface Space {
  name?: string;
  displayName?: string;
  spaceType?: string;
  spaceThreadingState?: string;
  spaceHistoryState?: string;
  singleUserBotDm?: boolean;
  threaded?: boolean;
  importMode?: boolean;
  externalUserAllowed?: boolean;
  adminInstalled?: boolean;
  type?: string;
  createTime?: string;
  spaceDetails?: { description?: string; guidelines?: string };
}

/** A Google Chat user or app. */
export interface User {
  name?: string;
  displayName?: string;
  domainId?: string;
  type?: string;
  isAnonymous?: boolean;
}

/** A Google Group in Google Chat. */
export interface Group {
  name?: string;
}

/** A membership relation in Google Chat. */
export interface Membership {
  name?: string;
  state?: string;
  role?: string;
  createTime?: string;
  deleteTime?: string;
  member?: User;
  groupMember?: Group;
}

/** An emoji used as a reaction to a message. */
export interface Emoji {
  unicode?: string;
  customEmoji?: { uid?: string };
}

/** A reaction to a message. */
export interface Reaction {
  name?: string;
  user?: User;
  emoji?: Emoji;
}

/** A thread in a Google Chat space. */
export interface Thread {
  name?: string;
  threadKey?: string;
}

/** A message in a Google Chat space. */
export interface Message {
  name?: string;
  text?: string;
  formattedText?: string;
  argumentText?: string;
  fallbackText?: string;
  createTime?: string;
  lastUpdateTime?: string;
  deleteTime?: string;
  thread?: Thread;
  space?: Space;
  sender?: User;
  attachment?: Attachment[];
  threadReply?: boolean;
  clientAssignedMessageId?: string;
}

/** Page of spaces. */
export interface ListSpacesResponse {
  spaces?: Space[];
  nextPageToken?: string;
}

/** Page of memberships. */
export interface ListMembershipsResponse {
  memberships?: Membership[];
  nextPageToken?: string;
}

/** Page of messages. */
export interface ListMessagesResponse {
  messages?: Message[];
  nextPageToken?: string;
}

/** Page of reactions. */
export interface ListReactionsResponse {
  reactions?: Reaction[];
  nextPageToken?: string;
}

/** Response of the import completion endpoint. */
export interface CompleteImportSpaceResponse {
  space?: Space;
}

/** Response of the attachment upload endpoint. */
export interface UploadAttachmentResponse {
  attachmentDataRef?: { resourceName?: string; attachmentUploadToken?: string };
}

/** Generic empty response body. */
export interface Empty {
  [field: string]: never;
}

/** Constructor options for {@link ChatClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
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

/** Per-call options accepted by every typed SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Low-level description of a single operation invocation. */
export interface CallOptions {
  /** Values for the `{placeholder}` segments of the operation path. */
  path?: Record<string, string>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** Request body, serialized as JSON unless it already is a string. */
  body?: unknown;
  /** Content type of the request body (default `application/json`). */
  contentType?: string;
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

const DEFAULT_BASE_URL = "https://chat.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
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

function expandPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params?.[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return value
      .split("/")
      .map((segment: string): string => {
        if (segment === "." || segment === "..") {
          throw new Error(`Invalid path parameter segment: ${segment}`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

/**
 * Typed client for the Google Chat API.
 *
 * @example
 * const client = new ChatClient({ apiKey: process.env.GOOGLE_API_KEY });
 * const spaces = await client.spacesList({ pageSize: 10 });
 */
export class ChatClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** Invoke any operation by its OpenAPI operation id. */
  async call<T = unknown>(operationId: OperationId, options: CallOptions = {}): Promise<T> {
    const endpoint = endpointFor(operationId);
    const path = expandPath(endpoint.path, options.path);
    const query = this.apiKey ? { ...options.query, key: this.apiKey } : options.query;
    const url = this.buildUrl(path, query);
    return (await this.send(endpoint.method, path, url, options)) as T;
  }

  /** `GET /v1/media/{resourceName}` - downloads media. */
  mediaDownload(params: MediaDownloadParams, options: RequestOptions = {}): Promise<Media> {
    return this.call<Media>("chat.media.download", {
      path: { resourceName: params.resourceName },
      query: { alt: params.alt },
      signal: options.signal,
    });
  }

  /** `GET /v1/spaces` - lists spaces the caller is a member of. */
  spacesList(params: SpacesListParams = {}, options: RequestOptions = {}): Promise<ListSpacesResponse> {
    return this.call<ListSpacesResponse>("chat.spaces.list", {
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v1/spaces` - creates a named space. */
  spacesCreate(params: SpacesCreateParams = {}, options: RequestOptions = {}): Promise<Space> {
    return this.call<Space>("chat.spaces.create", {
      query: { requestId: params.requestId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /v1/spaces:findDirectMessage` - finds an existing direct message. */
  spacesFindDirectMessage(
    params: SpacesFindDirectMessageParams = {},
    options: RequestOptions = {}
  ): Promise<Space> {
    return this.call<Space>("chat.spaces.findDirectMessage", {
      query: { name: params.name },
      signal: options.signal,
    });
  }

  /** `POST /v1/spaces:setup` - creates a space and adds users to it. */
  spacesSetup(params: SpacesSetupParams = {}, options: RequestOptions = {}): Promise<Space> {
    return this.call<Space>("chat.spaces.setup", { body: params.body, signal: options.signal });
  }

  /** `DELETE /v1/{name}` - deletes a reaction to a message. */
  spacesMessagesReactionsDelete(
    params: SpacesMessagesReactionsDeleteParams,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.call<Empty>("chat.spaces.messages.reactions.delete", {
      path: { name: params.name },
      query: { force: params.force },
      signal: options.signal,
    });
  }

  /** `GET /v1/{name}` - gets the metadata of a message attachment. */
  spacesMessagesAttachmentsGet(
    params: SpacesMessagesAttachmentsGetParams,
    options: RequestOptions = {}
  ): Promise<Attachment> {
    return this.call<Attachment>("chat.spaces.messages.attachments.get", {
      path: { name: params.name },
      signal: options.signal,
    });
  }

  /** `PATCH /v1/{name}` - updates a message. */
  spacesMessagesPatch(params: SpacesMessagesPatchParams, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("chat.spaces.messages.patch", {
      path: { name: params.name },
      query: { allowMissing: params.allowMissing, updateMask: params.updateMask },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT /v1/{name}` - updates a message. */
  spacesMessagesUpdate(params: SpacesMessagesUpdateParams, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("chat.spaces.messages.update", {
      path: { name: params.name },
      query: { allowMissing: params.allowMissing, updateMask: params.updateMask },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:completeImport` - completes the import process of a space. */
  spacesCompleteImport(
    params: SpacesCompleteImportParams,
    options: RequestOptions = {}
  ): Promise<CompleteImportSpaceResponse> {
    return this.call<CompleteImportSpaceResponse>("chat.spaces.completeImport", {
      path: { name: params.name },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/attachments:upload` - uploads an attachment. */
  mediaUpload(params: MediaUploadParams, options: RequestOptions = {}): Promise<UploadAttachmentResponse> {
    return this.call<UploadAttachmentResponse>("chat.media.upload", {
      path: { parent: params.parent },
      query: { uploadType: "media" },
      body: params.data ?? JSON.stringify({ filename: params.filename }),
      contentType: "application/octet-stream",
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/members` - lists memberships in a space. */
  spacesMembersList(
    params: SpacesMembersListParams,
    options: RequestOptions = {}
  ): Promise<ListMembershipsResponse> {
    return this.call<ListMembershipsResponse>("chat.spaces.members.list", {
      path: { parent: params.parent },
      query: {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        showGroups: params.showGroups,
        showInvited: params.showInvited,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/members` - creates a membership. */
  spacesMembersCreate(params: SpacesMembersCreateParams, options: RequestOptions = {}): Promise<Membership> {
    return this.call<Membership>("chat.spaces.members.create", {
      path: { parent: params.parent },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/messages` - lists messages in a space. */
  spacesMessagesList(
    params: SpacesMessagesListParams,
    options: RequestOptions = {}
  ): Promise<ListMessagesResponse> {
    return this.call<ListMessagesResponse>("chat.spaces.messages.list", {
      path: { parent: params.parent },
      query: {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        showDeleted: params.showDeleted,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/messages` - creates a message in a space. */
  spacesMessagesCreate(params: SpacesMessagesCreateParams, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("chat.spaces.messages.create", {
      path: { parent: params.parent },
      query: {
        messageId: params.messageId,
        messageReplyOption: params.messageReplyOption,
        requestId: params.requestId,
        threadKey: params.threadKey,
      },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/reactions` - lists reactions to a message. */
  spacesMessagesReactionsList(
    params: SpacesMessagesReactionsListParams,
    options: RequestOptions = {}
  ): Promise<ListReactionsResponse> {
    return this.call<ListReactionsResponse>("chat.spaces.messages.reactions.list", {
      path: { parent: params.parent },
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/reactions` - creates a reaction on a message. */
  spacesMessagesReactionsCreate(
    params: SpacesMessagesReactionsCreateParams,
    options: RequestOptions = {}
  ): Promise<Reaction> {
    return this.call<Reaction>("chat.spaces.messages.reactions.create", {
      path: { parent: params.parent },
      body: params.body,
      signal: options.signal,
    });
  }

  private async send(method: string, path: string, url: URL, options: CallOptions): Promise<unknown> {
    const bodyInit: string | undefined =
      options.body === undefined
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);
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
        if (bodyInit !== undefined) {
          headers.set("Content-Type", options.contentType ?? "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyInit !== undefined) {
          init.body = bodyInit;
        }

        const response = await this.fetchFn(url, init);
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

/** Parameters accepted by {@link ChatClient.mediaDownload}. */
export interface MediaDownloadParams {
  resourceName: string;
  alt?: "json" | "media" | "proto";
}

/** Parameters accepted by {@link ChatClient.spacesList}. */
export interface SpacesListParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link ChatClient.spacesCreate}. */
export interface SpacesCreateParams {
  requestId?: string;
  body?: Space;
}

/** Parameters accepted by {@link ChatClient.spacesFindDirectMessage}. */
export interface SpacesFindDirectMessageParams {
  name?: string;
}

/** Parameters accepted by {@link ChatClient.spacesSetup}. */
export interface SpacesSetupParams {
  body?: {
    space?: Space;
    memberships?: Membership[];
    requestId?: string;
  };
}

/** Parameters accepted by {@link ChatClient.spacesMessagesReactionsDelete}. */
export interface SpacesMessagesReactionsDeleteParams {
  name: string;
  force?: boolean;
}

/** Parameters accepted by {@link ChatClient.spacesMessagesAttachmentsGet}. */
export interface SpacesMessagesAttachmentsGetParams {
  name: string;
}

/** Parameters accepted by {@link ChatClient.spacesMessagesPatch}. */
export interface SpacesMessagesPatchParams {
  name: string;
  allowMissing?: boolean;
  updateMask?: string;
  body?: Message;
}

/** Parameters accepted by {@link ChatClient.spacesMessagesUpdate}. */
export interface SpacesMessagesUpdateParams {
  name: string;
  allowMissing?: boolean;
  updateMask?: string;
  body?: Message;
}

/** Parameters accepted by {@link ChatClient.spacesCompleteImport}. */
export interface SpacesCompleteImportParams {
  name: string;
  body?: Record<string, never>;
}

/** Parameters accepted by {@link ChatClient.mediaUpload}. */
export interface MediaUploadParams {
  parent: string;
  filename: string;
  data?: string;
}

/** Parameters accepted by {@link ChatClient.spacesMembersList}. */
export interface SpacesMembersListParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
  showGroups?: boolean;
  showInvited?: boolean;
}

/** Parameters accepted by {@link ChatClient.spacesMembersCreate}. */
export interface SpacesMembersCreateParams {
  parent: string;
  body?: Membership;
}

/** Parameters accepted by {@link ChatClient.spacesMessagesList}. */
export interface SpacesMessagesListParams {
  parent: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  showDeleted?: boolean;
}

/** Parameters accepted by {@link ChatClient.spacesMessagesCreate}. */
export interface SpacesMessagesCreateParams {
  parent: string;
  messageId?: string;
  messageReplyOption?: "MESSAGE_REPLY_OPTION_UNSPECIFIED" | "REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD" | "REPLY_MESSAGE_OR_FAIL";
  requestId?: string;
  threadKey?: string;
  body?: Message;
}

/** Parameters accepted by {@link ChatClient.spacesMessagesReactionsList}. */
export interface SpacesMessagesReactionsListParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link ChatClient.spacesMessagesReactionsCreate}. */
export interface SpacesMessagesReactionsCreateParams {
  parent: string;
  body?: Reaction;
}

/** Convenience factory mirroring `new ChatClient(options)`. */
export function createClient(options: ClientOptions = {}): ChatClient {
  return new ChatClient(options);
}
