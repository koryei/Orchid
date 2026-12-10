/**
 * Zero-dependency TypeScript SDK for the Google Drive Activity API (appsactivity v1).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Photo information for a user. */
export interface Photo {
  url?: string;
}

/** A representation of a user. */
export interface User {
  isDeleted?: boolean;
  isMe?: boolean;
  name?: string;
  permissionId?: string;
  photo?: Photo;
}

/** Contains information about a parent object, such as a Drive folder. */
export interface Parent {
  id?: string;
  isRoot?: boolean;
  title?: string;
}

/** Changes in an object's parents as a result of a move event. */
export interface Move {
  addedParents?: Parent[];
  removedParents?: Parent[];
}

/** Permissions and access allowed for a Drive object. */
export interface Permission {
  name?: string;
  permissionId?: string;
  role?: "commenter" | "fileOrganizer" | "owner" | "publishedReader" | "reader" | "writer";
  type?: "anyone" | "domain" | "group" | "user";
  user?: User;
  withLink?: boolean;
}

/** Permissions that changed as a result of a permissionChange event. */
export interface PermissionChange {
  addedPermissions?: Permission[];
  removedPermissions?: Permission[];
}

/** Contains information about a rename event. */
export interface Rename {
  newTitle?: string;
  oldTitle?: string;
}

/** Information about the object modified by the event. */
export interface Target {
  id?: string;
  mimeType?: string;
  name?: string;
}

export type EventType =
  | "comment"
  | "create"
  | "edit"
  | "emptyTrash"
  | "move"
  | "permissionChange"
  | "rename"
  | "trash"
  | "unknown"
  | "untrash"
  | "upload";

/** Represents the changes associated with an action taken by a user. */
export interface Event {
  additionalEventTypes?: EventType[];
  eventTimeMillis?: string;
  fromUserDeletion?: boolean;
  move?: Move;
  permissionChanges?: PermissionChange[];
  primaryEventType?: EventType;
  rename?: Rename;
  target?: Target;
  user?: User;
}

/** A combined view of multiple events. */
export interface Activity {
  combinedEvent?: Event;
  singleEvents?: Event[];
}

/** The response from the list request. */
export interface ListActivitiesResponse {
  activities?: Activity[];
  nextPageToken?: string;
}

/** Error envelope returned by the Google API for failures. */
export interface GoogleApiError {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

/** Query parameters accepted by `GET /activities`. */
export interface ListActivitiesParams {
  /** Identifies the Drive folder containing the items for which to return activities. */
  ancestorId?: string;
  /** Identifies the Drive item to return activities for. */
  fileId?: string;
  /** Grouping strategy for singleEvents items in the combinedEvent object. */
  groupingStrategy?: "driveUi" | "none";
  /** Maximum number of events to return on a page. */
  pageSize?: number;
  /** Token to retrieve a specific page of results. */
  pageToken?: string;
  /** The Google service from which to return activities, e.g. drive.google.com. */
  source?: string;
  /** ID used for ACL checks; use `me` for the authenticated user. */
  userId?: string;
  /** Data format for the response. */
  alt?: "json";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string that represents a user for quota purposes. */
  quotaUser?: string;
  /** Deprecated. Please use quotaUser instead. */
  userIp?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
  apiKey?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/activities", operationId: "appsactivity.activities.list" },
];

export const DEFAULT_BASE_URL = "https://www.googleapis.com/appsactivity/v1";

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/** Client for the Google Drive Activity API (appsactivity v1). */
export class AppsActivityClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
  }

  private async request<T>(method: string, path: string, query: QueryParams = {}): Promise<T> {
    const merged: QueryParams = { ...query };
    if (this.apiKey !== undefined && merged.key === undefined) {
      merged.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, path, merged);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      if (this.accessToken !== undefined) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Returns a list of activities visible to the current logged in user. */
  listActivities(params: ListActivitiesParams = {}): Promise<ListActivitiesResponse> {
    return this.request<ListActivitiesResponse>("GET", "/activities", {
      "drive.ancestorId": params.ancestorId,
      "drive.fileId": params.fileId,
      groupingStrategy: params.groupingStrategy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      source: params.source,
      userId: params.userId,
      alt: params.alt,
      fields: params.fields,
      key: params.key,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      userIp: params.userIp,
    });
  }
}

export function createClient(options: ClientOptions = {}): AppsActivityClient {
  return new AppsActivityClient(options);
}
