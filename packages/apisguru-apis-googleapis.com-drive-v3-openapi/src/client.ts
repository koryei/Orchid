/**
 * Zero-dependency TypeScript SDK for the Google Drive API v3
 * (`apisguru-apis-googleapis.com-drive-v3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { AccessTokenProvider } from "./auth";
import {
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafeQueryKey,
  assertSafeQueryValue,
  assertSameOrigin,
  encodePathParam,
} from "./harden";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact `[method, path, operationId suffix]` route table for the whole document. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/about", "about.get"],
  ["GET", "/apps", "apps.list"],
  ["GET", "/apps/{appId}", "apps.get"],
  ["GET", "/changes", "changes.list"],
  ["GET", "/changes/startPageToken", "changes.getStartPageToken"],
  ["POST", "/changes/watch", "changes.watch"],
  ["POST", "/channels/stop", "channels.stop"],
  ["GET", "/drives", "drives.list"],
  ["POST", "/drives", "drives.create"],
  ["DELETE", "/drives/{driveId}", "drives.delete"],
  ["GET", "/drives/{driveId}", "drives.get"],
  ["PATCH", "/drives/{driveId}", "drives.update"],
  ["POST", "/drives/{driveId}/hide", "drives.hide"],
  ["POST", "/drives/{driveId}/unhide", "drives.unhide"],
  ["GET", "/files", "files.list"],
  ["POST", "/files", "files.create"],
  ["GET", "/files/generateIds", "files.generateIds"],
  ["DELETE", "/files/trash", "files.emptyTrash"],
  ["DELETE", "/files/{fileId}", "files.delete"],
  ["GET", "/files/{fileId}", "files.get"],
  ["PATCH", "/files/{fileId}", "files.update"],
  ["GET", "/files/{fileId}/comments", "comments.list"],
  ["POST", "/files/{fileId}/comments", "comments.create"],
  ["DELETE", "/files/{fileId}/comments/{commentId}", "comments.delete"],
  ["GET", "/files/{fileId}/comments/{commentId}", "comments.get"],
  ["PATCH", "/files/{fileId}/comments/{commentId}", "comments.update"],
  ["GET", "/files/{fileId}/comments/{commentId}/replies", "replies.list"],
  ["POST", "/files/{fileId}/comments/{commentId}/replies", "replies.create"],
  ["DELETE", "/files/{fileId}/comments/{commentId}/replies/{replyId}", "replies.delete"],
  ["GET", "/files/{fileId}/comments/{commentId}/replies/{replyId}", "replies.get"],
  ["PATCH", "/files/{fileId}/comments/{commentId}/replies/{replyId}", "replies.update"],
  ["POST", "/files/{fileId}/copy", "files.copy"],
  ["GET", "/files/{fileId}/export", "files.export"],
  ["GET", "/files/{fileId}/listLabels", "files.listLabels"],
  ["POST", "/files/{fileId}/modifyLabels", "files.modifyLabels"],
  ["GET", "/files/{fileId}/permissions", "permissions.list"],
  ["POST", "/files/{fileId}/permissions", "permissions.create"],
  ["DELETE", "/files/{fileId}/permissions/{permissionId}", "permissions.delete"],
  ["GET", "/files/{fileId}/permissions/{permissionId}", "permissions.get"],
  ["PATCH", "/files/{fileId}/permissions/{permissionId}", "permissions.update"],
  ["GET", "/files/{fileId}/revisions", "revisions.list"],
  ["DELETE", "/files/{fileId}/revisions/{revisionId}", "revisions.delete"],
  ["GET", "/files/{fileId}/revisions/{revisionId}", "revisions.get"],
  ["PATCH", "/files/{fileId}/revisions/{revisionId}", "revisions.update"],
  ["POST", "/files/{fileId}/watch", "files.watch"],
  ["GET", "/teamdrives", "teamdrives.list"],
  ["POST", "/teamdrives", "teamdrives.create"],
  ["DELETE", "/teamdrives/{teamDriveId}", "teamdrives.delete"],
  ["GET", "/teamdrives/{teamDriveId}", "teamdrives.get"],
  ["PATCH", "/teamdrives/{teamDriveId}", "teamdrives.update"],
];

const OPERATION_PREFIX = "drive.";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId: `${OPERATION_PREFIX}${operationId}`,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted by write operations. */
export type JsonObject = Record<string, unknown>;

/** Parameters shared by every Google API v3 method (`$.xgafv`, `alt`, `fields`, ...). */
export interface SystemParams {
  dollarXgafv?: string;
  accessToken?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by {@link DriveClient.aboutGet}. */
export type AboutGetParams = SystemParams;

/** Parameters accepted by {@link DriveClient.appsList}. */
export interface AppsListParams extends SystemParams {
  appFilterExtensions?: string;
  appFilterMimeTypes?: string;
  languageCode?: string;
}

/** Parameters accepted by {@link DriveClient.appsGet}. */
export interface AppsGetParams extends SystemParams {
  appId: string;
}

/** Parameters accepted by {@link DriveClient.changesList} and {@link DriveClient.changesWatch}. */
export interface ChangesParams extends SystemParams {
  pageToken: string;
  driveId?: string;
  includeCorpusRemovals?: boolean;
  includeItemsFromAllDrives?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  includeRemoved?: boolean;
  includeTeamDriveItems?: boolean;
  pageSize?: number;
  restrictToMyDrive?: boolean;
  spaces?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  teamDriveId?: string;
}

/** Parameters accepted by {@link DriveClient.changesWatch}. */
export interface ChangesWatchParams extends ChangesParams {
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.changesGetStartPageToken}. */
export interface StartPageTokenParams extends SystemParams {
  driveId?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  teamDriveId?: string;
}

/** Parameters accepted by {@link DriveClient.channelsStop}. */
export interface ChannelsStopParams extends SystemParams {
  body?: JsonObject;
}

/** Parameters accepted by shared-drive collection calls. */
export interface DrivesListParams extends SystemParams {
  pageSize?: number;
  pageToken?: string;
  q?: string;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.drivesCreate}. */
export interface DrivesWriteParams extends SystemParams {
  requestId: string;
  useDomainAdminAccess?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by single shared-drive calls (get, delete, hide, unhide). */
export interface DrivesGetParams extends SystemParams {
  driveId: string;
  allowItemDeletion?: boolean;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.drivesUpdate}. */
export interface DrivesUpdateParams extends DrivesGetParams {
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.filesList}. */
export interface FilesListParams extends SystemParams {
  corpora?: string;
  corpus?: string;
  driveId?: string;
  includeItemsFromAllDrives?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  includeTeamDriveItems?: boolean;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  q?: string;
  spaces?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  teamDriveId?: string;
}

/** Parameters accepted by file write operations (create, copy, update). */
export interface FileWriteParams extends SystemParams {
  fileId?: string;
  addParents?: string;
  enforceSingleParent?: boolean;
  ignoreDefaultVisibility?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  keepRevisionForever?: boolean;
  ocrLanguage?: string;
  removeParents?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  useContentAsIndexableText?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.filesGenerateIds}. */
export interface GenerateIdsParams extends SystemParams {
  count?: number;
  space?: string;
  type?: string;
}

/** Parameters accepted by {@link DriveClient.filesEmptyTrash}. */
export interface EmptyTrashParams extends SystemParams {
  driveId?: string;
  enforceSingleParent?: boolean;
}

/** Parameters accepted by file-scoped single-resource calls. */
export interface FileIdParams extends SystemParams {
  fileId: string;
  acknowledgeAbuse?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.filesExport}. */
export interface FilesExportParams extends SystemParams {
  fileId: string;
  mimeType: string;
}

/** Parameters accepted by {@link DriveClient.filesListLabels}. */
export interface FilesListLabelsParams extends SystemParams {
  fileId: string;
  maxResults?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link DriveClient.filesModifyLabels}. */
export interface FilesModifyLabelsParams extends SystemParams {
  fileId: string;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.filesWatch}. */
export interface FilesWatchParams extends FileIdParams {
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.commentsList}. */
export interface CommentsListParams extends SystemParams {
  fileId: string;
  includeDeleted?: boolean;
  pageSize?: number;
  pageToken?: string;
  startModifiedTime?: string;
}

/** Parameters accepted by comment calls. */
export interface CommentParams extends SystemParams {
  fileId: string;
  commentId: string;
  includeDeleted?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.commentsCreate}. */
export interface CommentCreateParams extends SystemParams {
  fileId: string;
  body?: JsonObject;
}

/** Parameters accepted by reply list calls. */
export interface RepliesListParams extends SystemParams {
  fileId: string;
  commentId: string;
  includeDeleted?: boolean;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link DriveClient.repliesCreate}. */
export interface ReplyCreateParams extends SystemParams {
  fileId: string;
  commentId: string;
  body?: JsonObject;
}

/** Parameters accepted by reply calls targeting one reply. */
export interface ReplyParams extends SystemParams {
  fileId: string;
  commentId: string;
  replyId: string;
  includeDeleted?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by permission collection calls. */
export interface PermissionsParams extends SystemParams {
  fileId: string;
  includePermissionsForView?: string;
  pageSize?: number;
  pageToken?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  useDomainAdminAccess?: boolean;
  emailMessage?: string;
  enforceSingleParent?: boolean;
  moveToNewOwnersRoot?: boolean;
  sendNotificationEmail?: boolean;
  transferOwnership?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by permission calls targeting one permission. */
export interface PermissionParams extends SystemParams {
  fileId: string;
  permissionId: string;
  removeExpiration?: boolean;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  transferOwnership?: boolean;
  useDomainAdminAccess?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.revisionsList}. */
export interface RevisionsListParams extends SystemParams {
  fileId: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by revision calls targeting one revision. */
export interface RevisionParams extends SystemParams {
  fileId: string;
  revisionId: string;
  acknowledgeAbuse?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by Team Drive collection calls. */
export interface TeamdrivesListParams extends SystemParams {
  pageSize?: number;
  pageToken?: string;
  q?: string;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.teamdrivesCreate}. */
export interface TeamdrivesCreateParams extends SystemParams {
  requestId: string;
  body?: JsonObject;
}

/** Parameters accepted by Team Drive calls targeting one Team Drive. */
export interface TeamdriveParams extends SystemParams {
  teamDriveId: string;
  useDomainAdminAccess?: boolean;
  body?: JsonObject;
}

/** Constructor options for {@link DriveClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a bearer credential. */
  accessToken?: string;
  /** Lazy OAuth token source refreshed on demand (takes precedence over `accessToken`). */
  tokenProvider?: AccessTokenProvider;
  /** API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/drive/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const DEFAULT_MAX_RETRIES = 2;
const MAX_RETRY_DELAY_MS = 2_000;

/**
 * Space-separated query parameter names per operation key (`METHOD /path`),
 * derived from the parameter definitions of the OpenAPI document.
 */
const PARAM_TABLE: Readonly<Record<string, string>> = {
  "GET /apps": "appFilterExtensions appFilterMimeTypes languageCode",
  "GET /changes":
    "pageToken driveId includeCorpusRemovals includeItemsFromAllDrives includeLabels includePermissionsForView includeRemoved includeTeamDriveItems pageSize restrictToMyDrive spaces supportsAllDrives supportsTeamDrives teamDriveId",
  "GET /changes/startPageToken": "driveId supportsAllDrives supportsTeamDrives teamDriveId",
  "POST /changes/watch":
    "pageToken driveId includeCorpusRemovals includeItemsFromAllDrives includeLabels includePermissionsForView includeRemoved includeTeamDriveItems pageSize restrictToMyDrive spaces supportsAllDrives supportsTeamDrives teamDriveId",
  "GET /drives": "pageSize pageToken q useDomainAdminAccess",
  "POST /drives": "requestId",
  "DELETE /drives/{driveId}": "allowItemDeletion useDomainAdminAccess",
  "GET /drives/{driveId}": "useDomainAdminAccess",
  "PATCH /drives/{driveId}": "useDomainAdminAccess",
  "GET /files":
    "corpora corpus driveId includeItemsFromAllDrives includeLabels includePermissionsForView includeTeamDriveItems orderBy pageSize pageToken q spaces supportsAllDrives supportsTeamDrives teamDriveId",
  "POST /files":
    "enforceSingleParent ignoreDefaultVisibility includeLabels includePermissionsForView keepRevisionForever ocrLanguage supportsAllDrives supportsTeamDrives useContentAsIndexableText",
  "GET /files/generateIds": "count space type",
  "DELETE /files/trash": "driveId enforceSingleParent",
  "DELETE /files/{fileId}": "enforceSingleParent supportsAllDrives supportsTeamDrives",
  "GET /files/{fileId}":
    "acknowledgeAbuse includeLabels includePermissionsForView supportsAllDrives supportsTeamDrives",
  "PATCH /files/{fileId}":
    "addParents enforceSingleParent includeLabels includePermissionsForView keepRevisionForever ocrLanguage removeParents supportsAllDrives supportsTeamDrives useContentAsIndexableText",
  "GET /files/{fileId}/comments": "includeDeleted pageSize pageToken startModifiedTime",
  "GET /files/{fileId}/comments/{commentId}": "includeDeleted",
  "GET /files/{fileId}/comments/{commentId}/replies": "includeDeleted pageSize pageToken",
  "GET /files/{fileId}/comments/{commentId}/replies/{replyId}": "includeDeleted",
  "POST /files/{fileId}/copy":
    "enforceSingleParent ignoreDefaultVisibility includeLabels includePermissionsForView keepRevisionForever ocrLanguage supportsAllDrives supportsTeamDrives",
  "GET /files/{fileId}/export": "mimeType",
  "GET /files/{fileId}/listLabels": "maxResults pageToken",
  "GET /files/{fileId}/permissions":
    "includePermissionsForView pageSize pageToken supportsAllDrives supportsTeamDrives useDomainAdminAccess",
  "POST /files/{fileId}/permissions":
    "emailMessage enforceSingleParent moveToNewOwnersRoot sendNotificationEmail supportsAllDrives supportsTeamDrives transferOwnership useDomainAdminAccess",
  "DELETE /files/{fileId}/permissions/{permissionId}":
    "supportsAllDrives supportsTeamDrives useDomainAdminAccess",
  "GET /files/{fileId}/permissions/{permissionId}":
    "supportsAllDrives supportsTeamDrives useDomainAdminAccess",
  "PATCH /files/{fileId}/permissions/{permissionId}":
    "removeExpiration supportsAllDrives supportsTeamDrives transferOwnership useDomainAdminAccess",
  "GET /files/{fileId}/revisions": "pageSize pageToken",
  "GET /files/{fileId}/revisions/{revisionId}": "acknowledgeAbuse",
  "POST /files/{fileId}/watch":
    "acknowledgeAbuse includeLabels includePermissionsForView supportsAllDrives supportsTeamDrives",
  "GET /teamdrives": "pageSize pageToken q useDomainAdminAccess",
  "POST /teamdrives": "requestId",
  "GET /teamdrives/{teamDriveId}": "useDomainAdminAccess",
  "PATCH /teamdrives/{teamDriveId}": "useDomainAdminAccess",
};

const PARAM_MAP: Record<string, readonly string[]> = {};
for (const [key, names] of Object.entries(PARAM_TABLE)) {
  PARAM_MAP[key] = names.split(" ");
}

/** Query parameter names per operation key (`METHOD /path`), shared with the MCP server. */
export const ENDPOINT_QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = PARAM_MAP;

/** System parameters (`$.xgafv`, `access_token`, ...) accepted by every path of the document. */
const SYSTEM_PARAMS: readonly (readonly [string, string])[] = [
  ["$.xgafv", "dollarXgafv"],
  ["access_token", "accessToken"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauth_token", "oauthToken"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["upload_protocol", "uploadProtocol"],
  ["uploadType", "uploadType"],
];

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

function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const parsed = new URL(trimmed);
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL userinfo is not allowed (SSRF blocked)");
  }
  return trimmed;
}

/** Arguments accepted by {@link DriveClient.request}. */
export interface CallOptions {
  pathParams?: Record<string, string>;
  query?: object;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Typed client for the Google Drive API v3, covering 100% of the operations
 * declared in the OpenAPI document.
 */
export class DriveClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: AccessTokenProvider | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = normalizeBaseUrl(rawBase);
    this.origin = new URL(this.baseUrl).origin;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${normalized}`);
    assertSameOrigin(url, this.origin);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const raw = String(value);
        assertSafeQueryKey(key);
        assertSafeQueryValue(key, raw);
        url.searchParams.set(key, raw);
      }
    }
    return url;
  }

  /** Dispatch one operation by HTTP method and OpenAPI path template. */
  async request<T = unknown>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const httpMethod = method.toUpperCase();
    if (!HTTP_METHODS.has(httpMethod)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) =>
      encodePathParam(name, (options.pathParams ?? {})[name] ?? "")
    );
    const source = (options.query ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      assertSafeQueryKey(key);
    }
    const provided: Record<string, unknown> = { ...source };
    const query: Record<string, QueryValue> = {};
    for (const [paramName, propName] of SYSTEM_PARAMS) {
      const value = provided[propName] as QueryValue;
      if (value !== undefined) {
        query[paramName] = value;
      }
    }
    for (const propName of PARAM_MAP[`${httpMethod} ${pathTemplate}`] ?? []) {
      const value = provided[propName] as QueryValue;
      if (value !== undefined) {
        query[propName] = value;
      }
    }
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    if (options.body !== undefined && typeof options.body === "object" && options.body !== null) {
      assertSafeJson(options.body);
    }
    return this.send<T>(httpMethod, path, query, options.body, options.signal);
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [headerName, headerValue] of Object.entries(this.headers)) {
          headers.set(headerName, assertSafeHeaderValue(headerName, headerValue));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          payload = typeof body === "string" ? body : JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }
        const provider = this.tokenProvider;
        const token = provider === undefined ? this.accessToken : await provider.getToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue("Authorization", token)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.tokenProvider?.invalidate?.();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || signal?.aborted) {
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
        signal?.removeEventListener("abort", forwardAbort);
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
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private op<T>(method: string, template: string, params: object, options: RequestOptions): Promise<T> {
    const values = params as Record<string, unknown>;
    const pathParams: Record<string, string> = {};
    for (const match of template.matchAll(/\{([^}]+)\}/g)) {
      const name = match[1] as string;
      pathParams[name] = String(values[name] ?? "");
    }
    return this.request<T>(method, template, {
      pathParams,
      query: values,
      body: values.body,
      signal: options.signal,
    });
  }

  /** `GET /about` (drive.about.get) — information about the user, Drive and system capabilities. */
  aboutGet(params: AboutGetParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/about", params, options);
  }

  /** `GET /apps` (drive.apps.list) — lists a user's installed apps. */
  appsList(params: AppsListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/apps", params, options);
  }

  /** `GET /apps/{appId}` (drive.apps.get) — gets a specific app. */
  appsGet(params: AppsGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/apps/{appId}", params, options);
  }

  /** `GET /changes` (drive.changes.list) — lists the changes for a user or shared drive. */
  changesList(params: ChangesParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/changes", params, options);
  }

  /** `GET /changes/startPageToken` (drive.changes.getStartPageToken) — page token for future changes. */
  changesGetStartPageToken(
    params: StartPageTokenParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.op("GET", "/changes/startPageToken", params, options);
  }

  /** `POST /changes/watch` (drive.changes.watch) — subscribes to changes for a user. */
  changesWatch(params: ChangesWatchParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/changes/watch", params, options);
  }

  /** `POST /channels/stop` (drive.channels.stop) — stops watching resources through this channel. */
  channelsStop(params: ChannelsStopParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/channels/stop", params, options);
  }

  /** `GET /drives` (drive.drives.list) — lists the user's shared drives. */
  drivesList(params: DrivesListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/drives", params, options);
  }

  /** `POST /drives` (drive.drives.create) — creates a shared drive. */
  drivesCreate(params: DrivesWriteParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/drives", params, options);
  }

  /** `DELETE /drives/{driveId}` (drive.drives.delete) — permanently deletes a shared drive. */
  drivesDelete(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/drives/{driveId}", params, options);
  }

  /** `GET /drives/{driveId}` (drive.drives.get) — gets a shared drive's metadata by ID. */
  drivesGet(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/drives/{driveId}", params, options);
  }

  /** `PATCH /drives/{driveId}` (drive.drives.update) — updates the metadata for a shared drive. */
  drivesUpdate(params: DrivesUpdateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PATCH", "/drives/{driveId}", params, options);
  }

  /** `POST /drives/{driveId}/hide` (drive.drives.hide) — hides a shared drive from the default view. */
  drivesHide(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/drives/{driveId}/hide", params, options);
  }

  /** `POST /drives/{driveId}/unhide` (drive.drives.unhide) — restores a shared drive to the default view. */
  drivesUnhide(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/drives/{driveId}/unhide", params, options);
  }

  /** `GET /files` (drive.files.list) — lists the user's files. */
  filesList(params: FilesListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files", params, options);
  }

  /** `POST /files` (drive.files.create) — creates a new file. */
  filesCreate(params: FileWriteParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/files", params, options);
  }

  /** `GET /files/generateIds` (drive.files.generateIds) — generates IDs for create or copy requests. */
  filesGenerateIds(params: GenerateIdsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/generateIds", params, options);
  }

  /** `DELETE /files/trash` (drive.files.emptyTrash) — permanently deletes all trashed files. */
  filesEmptyTrash(params: EmptyTrashParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/files/trash", params, options);
  }

  /** `DELETE /files/{fileId}` (drive.files.delete) — permanently deletes a file owned by the user. */
  filesDelete(params: FileIdParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/files/{fileId}", params, options);
  }

  /** `GET /files/{fileId}` (drive.files.get) — gets a file's metadata or content by ID. */
  filesGet(params: FileIdParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}", params, options);
  }

  /** `PATCH /files/{fileId}` (drive.files.update) — updates a file's metadata and/or content. */
  filesUpdate(params: FileWriteParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PATCH", "/files/{fileId}", params, options);
  }

  /** `GET /files/{fileId}/comments` (drive.comments.list) — lists a file's comments. */
  commentsList(params: CommentsListParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/comments", params, options);
  }

  /** `POST /files/{fileId}/comments` (drive.comments.create) — creates a comment on a file. */
  commentsCreate(params: CommentCreateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/files/{fileId}/comments", params, options);
  }

  /** `DELETE /files/{fileId}/comments/{commentId}` (drive.comments.delete) — deletes a comment. */
  commentsDelete(params: CommentParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/files/{fileId}/comments/{commentId}", params, options);
  }

  /** `GET /files/{fileId}/comments/{commentId}` (drive.comments.get) — gets a comment by ID. */
  commentsGet(params: CommentParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/comments/{commentId}", params, options);
  }

  /** `PATCH /files/{fileId}/comments/{commentId}` (drive.comments.update) — updates a comment. */
  commentsUpdate(params: CommentParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PATCH", "/files/{fileId}/comments/{commentId}", params, options);
  }

  /** `GET /files/{fileId}/comments/{commentId}/replies` (drive.replies.list) — lists a comment's replies. */
  repliesList(params: RepliesListParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/comments/{commentId}/replies", params, options);
  }

  /** `POST /files/{fileId}/comments/{commentId}/replies` (drive.replies.create) — creates a reply. */
  repliesCreate(params: ReplyCreateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/files/{fileId}/comments/{commentId}/replies", params, options);
  }

  /** `DELETE /files/{fileId}/comments/{commentId}/replies/{replyId}` (drive.replies.delete). */
  repliesDelete(params: ReplyParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/files/{fileId}/comments/{commentId}/replies/{replyId}", params, options);
  }

  /** `GET /files/{fileId}/comments/{commentId}/replies/{replyId}` (drive.replies.get). */
  repliesGet(params: ReplyParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/comments/{commentId}/replies/{replyId}", params, options);
  }

  /** `PATCH /files/{fileId}/comments/{commentId}/replies/{replyId}` (drive.replies.update). */
  repliesUpdate(params: ReplyParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PATCH", "/files/{fileId}/comments/{commentId}/replies/{replyId}", params, options);
  }

  /** `POST /files/{fileId}/copy` (drive.files.copy) — creates a copy of a file. */
  filesCopy(params: FileWriteParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/files/{fileId}/copy", params, options);
  }

  /** `GET /files/{fileId}/export` (drive.files.export) — exports a Workspace document to a MIME type. */
  filesExport(params: FilesExportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/export", params, options);
  }

  /** `GET /files/{fileId}/listLabels` (drive.files.listLabels) — lists the labels on a file. */
  filesListLabels(params: FilesListLabelsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/listLabels", params, options);
  }

  /** `POST /files/{fileId}/modifyLabels` (drive.files.modifyLabels) — modifies a file's labels. */
  filesModifyLabels(params: FilesModifyLabelsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/files/{fileId}/modifyLabels", params, options);
  }

  /** `GET /files/{fileId}/permissions` (drive.permissions.list) — lists a file's permissions. */
  permissionsList(params: PermissionsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/permissions", params, options);
  }

  /** `POST /files/{fileId}/permissions` (drive.permissions.create) — creates a permission. */
  permissionsCreate(params: PermissionsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/files/{fileId}/permissions", params, options);
  }

  /** `DELETE /files/{fileId}/permissions/{permissionId}` (drive.permissions.delete). */
  permissionsDelete(params: PermissionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/files/{fileId}/permissions/{permissionId}", params, options);
  }

  /** `GET /files/{fileId}/permissions/{permissionId}` (drive.permissions.get). */
  permissionsGet(params: PermissionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/permissions/{permissionId}", params, options);
  }

  /** `PATCH /files/{fileId}/permissions/{permissionId}` (drive.permissions.update). */
  permissionsUpdate(params: PermissionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PATCH", "/files/{fileId}/permissions/{permissionId}", params, options);
  }

  /** `GET /files/{fileId}/revisions` (drive.revisions.list) — lists a file's revisions. */
  revisionsList(params: RevisionsListParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/revisions", params, options);
  }

  /** `DELETE /files/{fileId}/revisions/{revisionId}` (drive.revisions.delete). */
  revisionsDelete(params: RevisionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/files/{fileId}/revisions/{revisionId}", params, options);
  }

  /** `GET /files/{fileId}/revisions/{revisionId}` (drive.revisions.get). */
  revisionsGet(params: RevisionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/files/{fileId}/revisions/{revisionId}", params, options);
  }

  /** `PATCH /files/{fileId}/revisions/{revisionId}` (drive.revisions.update). */
  revisionsUpdate(params: RevisionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PATCH", "/files/{fileId}/revisions/{revisionId}", params, options);
  }

  /** `POST /files/{fileId}/watch` (drive.files.watch) — subscribes to changes to a file. */
  filesWatch(params: FilesWatchParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/files/{fileId}/watch", params, options);
  }

  /** `GET /teamdrives` (drive.teamdrives.list) — lists Team Drives (deprecated, use drives.list). */
  teamdrivesList(params: TeamdrivesListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/teamdrives", params, options);
  }

  /** `POST /teamdrives` (drive.teamdrives.create) — creates a Team Drive (deprecated). */
  teamdrivesCreate(params: TeamdrivesCreateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/teamdrives", params, options);
  }

  /** `DELETE /teamdrives/{teamDriveId}` (drive.teamdrives.delete) — deletes a Team Drive (deprecated). */
  teamdrivesDelete(params: TeamdriveParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/teamdrives/{teamDriveId}", params, options);
  }

  /** `GET /teamdrives/{teamDriveId}` (drive.teamdrives.get) — gets a Team Drive (deprecated). */
  teamdrivesGet(params: TeamdriveParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/teamdrives/{teamDriveId}", params, options);
  }

  /** `PATCH /teamdrives/{teamDriveId}` (drive.teamdrives.update) — updates a Team Drive (deprecated). */
  teamdrivesUpdate(params: TeamdriveParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PATCH", "/teamdrives/{teamDriveId}", params, options);
  }
}

/** Convenience factory mirroring `new DriveClient(options)`. */
export function createClient(options: ClientOptions = {}): DriveClient {
  return new DriveClient(options);
}
