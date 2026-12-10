/**
 * Zero-dependency TypeScript SDK for the Circuit REST API v2
 * (`apisguru-apis-circuitsandbox.net-2.9.235-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a form-urlencoded request body. */
export type BodyValue = string | number | boolean | readonly string[] | null | undefined;

/** Scalar type of a declared request parameter. */
export type ParamKind = "str" | "num" | "bool" | "arr";

/** A declared query parameter: name, scalar type and whether the spec marks it required. */
export type ParamSpec = readonly [name: string, kind: ParamKind, required: boolean];

/** A declared form body field: name, scalar type and whether the spec marks it required. */
export type BodyFieldSpec = readonly [name: string, kind: ParamKind, required: boolean];

/** Per-call options. */
export interface RequestOptions {
  /** Caller abort signal, forwarded to the underlying fetch. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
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

/** Parameters of a single {@link OrchidClient.call} invocation. */
export interface CallParams {
  /** Path parameters substituted into `{placeholder}` segments. */
  path?: Readonly<Record<string, string | number>>;
  /** Query string parameters (arrays are repeated, `explode: true`). */
  query?: Readonly<Record<string, QueryValue | readonly string[]>>;
  /** Form-urlencoded body fields. */
  body?: Readonly<Record<string, BodyValue>>;
  /** Per-call options. */
  options?: RequestOptions;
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

type OpSpec = readonly [method: string, path: string, operationId: string, query: string, body: string];

const DEFAULT_BASE_URL = "https://circuitsandbox.net/rest/v2";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function parseKind(raw: string | undefined): ParamKind {
  return raw === "num" || raw === "bool" || raw === "arr" ? raw : "str";
}

function parseSpecs(source: string): readonly ParamSpec[] {
  if (source.length === 0) {
    return [];
  }
  return source.split(",").map((entry): ParamSpec => {
    const required = entry.endsWith("!");
    const [name = "", kind] = (required ? entry.slice(0, -1) : entry).split(":");
    return [name, parseKind(kind), required];
  });
}

/** Query parameters of every operation, keyed by operationId (`!` marks a required one). */
const QUERY_PARAMS: ReadonlyMap<string, readonly ParamSpec[]> = new Map(
  [
    ["getConversations", "modTime:str,direction:str,results:num"],
    ["getConversationsById", "convIds:arr!"],
    ["getCommunityConversations", "sort:str,order:str,includeOwn:bool,startIndex:num,results:num"],
    ["getJoinDetailsMultiple", "convIds:arr!"],
    ["getDirectConversation", "participant:str!"],
    ["getConversationsByLabel", "nextPagePointer:str,pageSize:num"],
    ["resolveInvitationToken", "token:str!"],
    ["searchConversations", "term:str!,includeItemIds:bool,scope:str"],
    ["getConversationItems", "modTime:str,direction:str,results:num"],
    ["getParticipantsByConvId", "pageSize:num!,name:str,type:str,searchPointer:str"],
    ["getSpaces", "timestamp:str,numberOfResults:num"],
    [
      "getDirectory",
      "sortBy:str!,sortOrder:str!,filter:str!,query:str,pagePointer:str,numberOfResults:num",
    ],
    ["getFlaggedItems", "searchDirection:str!,timestamp:str!,searchPointer:str,numberOfResults:num"],
    ["getSpacesByIds", "ids:arr!"],
    ["getLikes", "searchPointer:str,numberOfResults:num"],
    [
      "startBasicSpacesSearch",
      "scope:str!,searchTerm:str!,startTime:str,endTime:str,prioritySpaces:arr",
    ],
    [
      "startDetailedSpaceSearch",
      "scope:str!,searchTerm:str!,startTime:str,endTime:str,spaceId:str!,searchId:str",
    ],
    [
      "getSpaceParticipants",
      "sortBy:str!,sortOrder:str!,filterType:str!,filterValue:str,query:str,searchPointer:str,numberOfResults:num",
    ],
    ["getPendingParticipants", "searchPointer:str,numberOfResults:num"],
    ["searchParticipantsToAdd", "query:str!"],
    ["searchSpaceParticipants", "query:str!"],
    ["v2GetTopicWithReplies", "numberOfReplies:num"],
    ["getSpaceReplies", "searchDirection:str!,timestamp:str,numberOfResults:num"],
    ["getSpaceTopics", "searchDirection:str!,timestamp:str,numberOfResults:num"],
    ["getJournalEntries", "timestamp:num,numberOfEntries:num,direction:str,journalFilter:str"],
    ["searchUser", "name:str!"],
    ["searchUsersList", "name:arr!,returnFullUserInfo:bool,secondaryLookup:bool"],
    ["getPresence", "userIds:arr!"],
    ["getUserByEmailAddress", "secondaryLookup:bool"],
    ["getIncomingWebhookByUser", "pagesize:num,searchpointer:str"],
    ["createIncomingWebhook", "name:str,userId:str,description:str"],
  ].map(([operationId = "", source = ""]) => [operationId, parseSpecs(source)])
);

/** Form-urlencoded body fields of every operation, keyed by operationId. */
const BODY_FIELDS: ReadonlyMap<string, readonly BodyFieldSpec[]> = new Map(
  [
    ["createCommunityConversation", "topic:str!,description:str,participants:arr"],
    ["updateConversationCommunity", "description:str,topic:str"],
    ["addParticipantCommunity", "participants:arr!"],
    ["createDirectConversation", "participant:str!"],
    ["createGroupConversation", "participants:arr!,topic:str"],
    ["updateConversationGroup", "topic:str"],
    ["addParticipantGroup", "participants:arr!"],
    ["assignLabel", "label:str!"],
    ["addTextItem", "attachments:arr,content:str,formMetaData:str,subject:str"],
    ["addTextItemWithParent", "attachments:arr,content:str,formMetaData:str,subject:str"],
    ["updateTextItem", "attachments:arr,content:str,formMetaData:str,subject:str"],
    ["flagItem", "itemCreationTime:str,parentId:str"],
    ["removeModerators", "moderators:arr!"],
    ["addModerators", "moderators:arr!"],
    [
      "createSpace",
      "name:str!,accessModeType:str!,status:str!,role:str!,type:str!,description:str,largePictureBase64:str,smallPictureBase64:str,tags:arr",
    ],
    ["addRecentSpaceSearch", "scope:str!,searchTerm:str!,endTime:str,startTime:str"],
    ["updateTopicTags", "tags:arr!"],
    [
      "updateSpace",
      "accessModeType:str,description:str,largePictureBase64:str,name:str,ownerId:str,role:str,smallPictureBase64:str,status:str,tags:arr,type:str",
    ],
    ["assignLabels", "labels:arr!"],
    ["unassignLabels", "labelIds:arr!"],
    ["addParticipantsToSpace", "userId:arr!,role:str!"],
    ["v2RemoveParticipantsFromSpace", "userIds:arr!"],
    ["updateReadTimestamp", "timestamp:str!"],
    ["updateParticipantInSpace", "userId:str!,role:str!"],
    ["requestSpaceAcces", "reason:str"],
    ["denySpaceAcces", "reason:str"],
    [
      "createSpaceTopic",
      "subject:str!,attachments:arr,complex:bool,content:str,contentTags:arr,formMetaData:str,mentionedUser:str,tags:arr",
    ],
    [
      "updateSpaceTopic",
      "attachments:arr,complex:bool,content:str,contentTags:arr,formMetaData:str,mentionedUsers:arr,subject:str,tags:arr",
    ],
    ["createReply", "attachments:arr,complex:bool,content:str,formMetaData:str,mentionedUser:str"],
    ["updateSpaceReply", "attachments:arr,complex:bool,content:str,formMetaData:str,mentionedUsers:arr"],
    ["v2UpdateWelcomeBoxContent", "displayWelcomeBox:bool"],
    ["pinTopic", "position:num!"],
    ["setUserPresence", "state:str!,clearDND:bool,dndUntil:str,statusMessage:str"],
    ["updateProfile", "firstname:str,jobTitle:str,lastname:str,locale:str"],
    ["addWebHook", "url:str!,filter:arr!"],
    ["addPresenceWebHook", "url:str!,userIds:arr!"],
    ["updatePresenceWebHook", "url:str,userIds:arr"],
    ["updateWebHook", "filter:arr,url:str"],
    ["postWebhookAsSlackMessage", "fileURL:str,filename:str,markdown:bool,subject:str,text:str"],
    ["addLabel", "label:str!"],
  ].map(([operationId = "", source = ""]) => [operationId, parseSpecs(source)])
);

/** Every operation of the OpenAPI document: method, path, operationId, query and body params. */
const OPS: readonly OpSpec[] = [
  ["GET", "/conversations", "getConversations", "q", ""],
  ["GET", "/conversations/byIds", "getConversationsById", "q", ""],
  ["GET", "/conversations/community", "getCommunityConversations", "q", ""],
  ["POST", "/conversations/community", "createCommunityConversation", "", "b"],
  ["PUT", "/conversations/community/{convId}", "updateConversationCommunity", "", "b"],
  ["POST", "/conversations/community/{convId}/join", "joinCommunityConversation", "", ""],
  ["DELETE", "/conversations/community/{convId}/participants", "removeParticipantCommunity", "q", ""],
  ["POST", "/conversations/community/{convId}/participants", "addParticipantCommunity", "", "b"],
  ["GET", "/conversations/conversationdetails", "getJoinDetailsMultiple", "q", ""],
  ["GET", "/conversations/direct", "getDirectConversation", "q", ""],
  ["POST", "/conversations/direct", "createDirectConversation", "", "b"],
  ["GET", "/conversations/favorite", "getFavoriteConversations", "", ""],
  ["POST", "/conversations/group", "createGroupConversation", "", "b"],
  ["PUT", "/conversations/group/{convId}", "updateConversationGroup", "", "b"],
  ["DELETE", "/conversations/group/{convId}/participants", "removeParticipantGroup", "q", ""],
  ["POST", "/conversations/group/{convId}/participants", "addParticipantGroup", "", "b"],
  ["GET", "/conversations/label/{labelId}", "getConversationsByLabel", "q", ""],
  ["GET", "/conversations/messages/flag", "getFlagItemConv", "", ""],
  ["GET", "/conversations/messages/{itemId}", "getSingleConversationtem", "", ""],
  ["POST", "/conversations/moderate/{convId}", "moderateConversation", "", ""],
  ["GET", "/conversations/resolveinvitetoken", "resolveInvitationToken", "q", ""],
  ["GET", "/conversations/search", "searchConversations", "q", ""],
  ["POST", "/conversations/unmoderate/{convId}", "unmoderateConversation", "", ""],
  ["GET", "/conversations/{convId}", "getConversationbyId", "", ""],
  ["DELETE", "/conversations/{convId}/archive", "undoArchiveConversation", "", ""],
  ["POST", "/conversations/{convId}/archive", "archiveConversation", "", ""],
  ["GET", "/conversations/{convId}/conversationdetails", "getJoinDetails", "", ""],
  ["DELETE", "/conversations/{convId}/favorite", "deleteFavorite", "", ""],
  ["POST", "/conversations/{convId}/favorite", "addFavorite", "", ""],
  ["GET", "/conversations/{convId}/items", "getConversationItems", "q", ""],
  ["POST", "/conversations/{convId}/label", "assignLabel", "", "b"],
  ["DELETE", "/conversations/{convId}/label/{labelId}", "unassignLabel", "", ""],
  ["POST", "/conversations/{convId}/messages", "addTextItem", "", "b"],
  ["GET", "/conversations/{convId}/messages/flag", "getFlagItem", "", ""],
  ["DELETE", "/conversations/{convId}/messages/{itemId}", "deleteTextItem", "", ""],
  ["POST", "/conversations/{convId}/messages/{itemId}", "addTextItemWithParent", "", "b"],
  ["PUT", "/conversations/{convId}/messages/{itemId}", "updateTextItem", "", "b"],
  ["DELETE", "/conversations/{convId}/messages/{itemId}/flag", "unFlagItem", "", ""],
  ["POST", "/conversations/{convId}/messages/{itemId}/flag", "flagItem", "", "b"],
  ["DELETE", "/conversations/{convId}/messages/{itemId}/like", "unlikeItem", "", ""],
  ["POST", "/conversations/{convId}/messages/{itemId}/like", "likeItem", "", ""],
  ["DELETE", "/conversations/{convId}/moderators", "removeModerators", "", "b"],
  ["POST", "/conversations/{convId}/moderators", "addModerators", "", "b"],
  ["GET", "/conversations/{convId}/participants", "getParticipantsByConvId", "q", ""],
  ["GET", "/conversations/{convId}/pins", "getPinnedConversations", "", ""],
  ["DELETE", "/conversations/{convId}/pins/{itemId}", "unPinAConversation", "", ""],
  ["POST", "/conversations/{convId}/pins/{itemId}", "pinAConversation", "", ""],
  ["GET", "/rtc/sessions", "getActiveSessions", "", ""],
  ["GET", "/spaces", "getSpaces", "q", ""],
  ["POST", "/spaces/create", "createSpace", "", "b"],
  ["GET", "/spaces/directory", "getDirectory", "q", ""],
  ["GET", "/spaces/exists/{name}", "existsSpaceName", "", ""],
  ["PUT", "/spaces/flag/{itemId}", "flagSpaceItem", "", ""],
  ["GET", "/spaces/flagged", "getFlaggedItems", "q", ""],
  ["GET", "/spaces/ids", "getSpacesByIds", "q", ""],
  ["DELETE", "/spaces/item/{itemId}", "deleteSpaceItem", "", ""],
  ["PUT", "/spaces/like/{itemId}", "likeSpaceItem", "", ""],
  ["GET", "/spaces/likes/{itemId}", "getLikes", "q", ""],
  ["PUT", "/spaces/search/add/recent", "addRecentSpaceSearch", "", "b"],
  ["PUT", "/spaces/search/cancel/{searchId}", "cancelSpaceSearch", "", ""],
  ["GET", "/spaces/search/recent", "getRecentSearches", "", ""],
  ["GET", "/spaces/search/startBasic", "startBasicSpacesSearch", "q", ""],
  ["GET", "/spaces/search/startDetailed", "startDetailedSpaceSearch", "q", ""],
  ["PUT", "/spaces/topic/{topicId}/updateTags", "updateTopicTags", "", "b"],
  ["PUT", "/spaces/unflag/{itemId}", "unflagSpaceItem", "", ""],
  ["PUT", "/spaces/unlike/{itemId}", "unlikeSpaceItem", "", ""],
  ["DELETE", "/spaces/{id}", "deleteSpace", "", ""],
  ["PUT", "/spaces/{id}", "updateSpace", "", "b"],
  ["POST", "/spaces/{id}/join", "joinSpace", "", ""],
  ["POST", "/spaces/{id}/labels/assign", "assignLabels", "", "b"],
  ["DELETE", "/spaces/{id}/labels/unassign", "unassignLabels", "", "b"],
  ["POST", "/spaces/{id}/leave", "leaveSpace", "", ""],
  ["POST", "/spaces/{id}/participant", "addParticipantsToSpace", "", "b"],
  ["POST", "/spaces/{id}/participant/remove", "v2RemoveParticipantsFromSpace", "", "b"],
  ["GET", "/spaces/{id}/participants", "getSpaceParticipants", "q", ""],
  ["GET", "/spaces/{id}/participants/pending", "getPendingParticipants", "q", ""],
  ["GET", "/spaces/{id}/pinnedTopics", "getPinnedTopics", "", ""],
  ["GET", "/spaces/{id}/searchParticipantsToAdd", "searchParticipantsToAdd", "q", ""],
  ["GET", "/spaces/{id}/searchSpaceParticipants", "searchSpaceParticipants", "q", ""],
  ["PUT", "/spaces/{id}/updateTimestamp", "updateReadTimestamp", "", "b"],
  ["PUT", "/spaces/{spaceId}/participant", "updateParticipantInSpace", "", "b"],
  ["GET", "/spaces/{spaceId}/participant/import/", "getParticipantsImportData", "", ""],
  ["POST", "/spaces/{spaceId}/participant/request", "requestSpaceAcces", "", "b"],
  ["POST", "/spaces/{spaceId}/participant/{participantId}/deny", "denySpaceAcces", "", "b"],
  ["POST", "/spaces/{spaceId}/participant/{participantId}/grant", "grantSpaceAcces", "", ""],
  ["POST", "/spaces/{spaceId}/topic", "createSpaceTopic", "", "b"],
  ["GET", "/spaces/{spaceId}/topic/{topicId}", "v2GetTopicWithReplies", "q", ""],
  ["PUT", "/spaces/{spaceId}/topic/{topicId}", "updateSpaceTopic", "", "b"],
  ["GET", "/spaces/{spaceId}/topic/{topicId}/reply", "getSpaceReplies", "q", ""],
  ["POST", "/spaces/{spaceId}/topic/{topicId}/reply", "createReply", "", "b"],
  ["PUT", "/spaces/{spaceId}/topic/{topicId}/reply/{replyId}", "updateSpaceReply", "", "b"],
  ["GET", "/spaces/{spaceId}/topics", "getSpaceTopics", "q", ""],
  ["PUT", "/spaces/{spaceId}/welcomebox/{content}", "v2UpdateWelcomeBoxContent", "", "b"],
  ["PUT", "/spaces/{topicId}/pin", "pinTopic", "", "b"],
  ["PUT", "/spaces/{topicId}/unpin", "unpinTopic", "", ""],
  ["GET", "/telephony/deviceInfos", "v2GetDeviceInfos", "", ""],
  ["GET", "/telephony/telephonyConversationId", "v2GetTelephonyConversationId", "", ""],
  ["GET", "/telephony/{telephonyConversationId}/journal", "getJournalEntries", "q", ""],
  ["GET", "/users", "searchUser", "q", ""],
  ["GET", "/users/labels", "getLabel", "", ""],
  ["POST", "/users/labels", "addLabel", "", "b"],
  ["DELETE", "/users/labels/{labelId}", "removeLabel", "", ""],
  ["GET", "/users/list", "searchUsersList", "q", ""],
  ["GET", "/users/presence", "getPresence", "q", ""],
  ["PUT", "/users/presence", "setUserPresence", "", "b"],
  ["GET", "/users/profile", "getProfile", "", ""],
  ["PUT", "/users/profile", "updateProfile", "", "b"],
  ["GET", "/users/supportinfo", "getSupportInfo", "", ""],
  ["GET", "/users/{emailAddress}/getUserByEmail", "getUserByEmailAddress", "q", ""],
  ["GET", "/users/{id}", "getUserById", "", ""],
  ["GET", "/users/{id}/presence", "getUserPresence", "", ""],
  ["DELETE", "/webhooks", "removeWebHooks", "", ""],
  ["GET", "/webhooks", "getWebHook", "", ""],
  ["POST", "/webhooks", "addWebHook", "", "b"],
  ["POST", "/webhooks/incoming/create/{conversationId}", "createIncomingWebhook", "q", ""],
  ["GET", "/webhooks/incoming/user/{userId}", "getIncomingWebhookByUser", "q", ""],
  ["DELETE", "/webhooks/incoming/{webhookId}", "deleteIncomingWebhook", "", ""],
  ["POST", "/webhooks/incoming/{webhookId}", "postWebhookAsSlackMessage", "", "b"],
  ["POST", "/webhooks/presence", "addPresenceWebHook", "", "b"],
  ["PUT", "/webhooks/presence/{id}", "updatePresenceWebHook", "", "b"],
  ["DELETE", "/webhooks/{id}", "removeWebHook", "", ""],
  ["GET", "/webhooks/{id}", "getWebHookById", "", ""],
  ["PUT", "/webhooks/{id}", "updateWebHook", "", "b"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((op) => ({
  method: op[0],
  path: op[1],
  operationId: op[2],
}));

const OPS_BY_ID: ReadonlyMap<string, OpSpec> = new Map(OPS.map((op) => [op[2], op]));

/** OperationIds that have request parameters (query or form body). */
export const PARAMETERIZED_OPERATIONS: readonly string[] = OPS.filter(
  (op) => op[3].length > 0 || op[4].length > 0
).map((op) => op[2]);

/** Query parameter specs of an operation (empty when it takes none). */
export function queryParamsOf(operationId: string): readonly ParamSpec[] {
  return QUERY_PARAMS.get(operationId) ?? [];
}

/** Form body field specs of an operation (empty when it takes none). */
export function bodyFieldsOf(operationId: string): readonly BodyFieldSpec[] {
  return BODY_FIELDS.get(operationId) ?? [];
}

/** Names of the form body fields the OpenAPI document marks as required. */
export function requiredBodyFieldsOf(operationId: string): readonly string[] {
  return bodyFieldsOf(operationId)
    .filter((field) => field[2])
    .map((field) => field[0]);
}

/** The OpenAPI operation registered for an operationId. */
export function endpointOf(operationId: string): OpSpec | undefined {
  return OPS_BY_ID.get(operationId);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function appendQuery(url: URL, query: Readonly<Record<string, QueryValue | readonly string[]>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        url.searchParams.append(key, entry);
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function encodeBody(body: Readonly<Record<string, BodyValue>>): string {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        form.append(key, entry);
      }
      continue;
    }
    form.set(key, String(value));
  }
  return form.toString();
}

/**
 * Typed client for the Circuit REST API v2.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.CIRCUIT_TOKEN });
 * const conversations = await client.call("getConversations", { query: { results: 25 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string | number>> = {},
    query: Readonly<Record<string, QueryValue | readonly string[]>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${key}" for ${path}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Execute one OpenAPI operation by its operationId. */
  async call<T = unknown>(operationId: string, params: CallParams = {}): Promise<T> {
    const op = OPS_BY_ID.get(operationId);
    if (!op) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    for (const [name, , required] of queryParamsOf(operationId)) {
      if (required && params.query?.[name] === undefined) {
        throw new Error(`Missing required query parameter "${name}" for ${operationId}`);
      }
    }
    for (const name of requiredBodyFieldsOf(operationId)) {
      if (params.body?.[name] === undefined) {
        throw new Error(`Missing required body field "${name}" for ${operationId}`);
      }
    }
    const [method, path] = op;
    const url = this.buildUrl(path, params.path, params.query ?? {});
    const hasBody = params.body !== undefined && Object.keys(params.body).length > 0;
    return this.request<T>(
      method,
      path,
      url,
      hasBody ? encodeBody(params.body ?? {}) : undefined,
      params.options ?? {}
    );
  }

  private async request<T>(
    method: string,
    path: string,
    url: URL,
    body: string | undefined,
    options: RequestOptions
  ): Promise<T> {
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
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
