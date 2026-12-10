/**
 * Zero-dependency TypeScript SDK for the New York Times Community API v3.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface DebugInfo {
  version?: number;
}

export interface AssetLabel {
  labelID?: number;
  labelName?: string;
}

export interface AssetProperty {
  groupID?: number;
  taxonomyID?: number;
}

export interface AssetAllProperty {
  description?: string;
  name?: string;
  properties?: Record<string, unknown>[];
}

export interface CommentAsset {
  "all-properties"?: AssetAllProperty[];
  assetID?: number;
  assetTitle?: string;
  assetURL?: string;
  createDate?: string;
  labels?: AssetLabel[];
  properties?: Record<string, AssetProperty>;
  source?: string;
  taxonomy?: string;
  text?: Record<string, unknown>[];
  updateDate?: string;
  vendorID?: string;
}

export interface Comment {
  approveDate?: string;
  asset?: CommentAsset;
  assetID?: number;
  assetURL?: string;
  commentBody?: string;
  commentID?: number;
  commentSequence?: number;
  commentTitle?: string;
  commentType?: string;
  createDate?: string;
  depth?: number;
  display_name?: string;
  editorsSelection?: boolean | number;
  labels?: AssetLabel[];
  location?: string;
  lft?: number;
  parentID?: number | null;
  parentUserDisplayName?: string | null;
  permID?: string;
  permid?: number;
  picURL?: string;
  recommendationCount?: number;
  recommendations?: number;
  recommendedFlag?: string | null;
  replies?: Record<string, unknown>[];
  replyCount?: number;
  reportAbuseFlag?: string | null;
  rgt?: number;
  sharing?: number;
  status?: string;
  statusID?: number;
  timespeople?: number;
  trusted?: number;
  updateDate?: string;
  userDisplayName?: string | null;
  userID?: number;
  userLocation?: string | null;
  userSubmittedDisplayName?: string | null;
  userSubmittedLocation?: string | null;
  userSubmittedTitle?: string | null;
  userSubmittedURL?: string | null;
  userTitle?: string | null;
  userURL?: string | number | null;
}

export interface ByDateResults {
  api_timestamp?: string;
  comments?: Comment[];
  totalCommentsFound?: number;
  totalCommentsReturned?: number;
}

export interface RecentResults {
  api_timestamp?: string;
  comments?: Comment[];
  totalCommentsReturned?: number;
}

export interface ByUrlResults {
  api_timestamp?: string;
  callerID?: number | null;
  comments?: Comment[];
  depthLimit?: number;
  filter?: string | null;
  page?: number;
  replyLimit?: number;
  sort?: string;
  totalCommentsFound?: number;
  totalCommentsReturned?: number;
  totalEditorsSelectionFound?: number;
  totalEditorsSelectionReturned?: number;
  totalParentCommentsFound?: number;
  totalParentCommentsReturned?: number;
  totalRecommendationsFound?: number;
  totalRecommendationsReturned?: number;
  totalReplyCommentsFound?: number;
  totalReplyCommentsReturned?: number;
  totalReporterReplyCommentsFound?: number;
  totalReporterReplyCommentsReturned?: number;
}

export interface ByUserResults {
  api_timestamp?: string;
  comments?: Comment[];
  totalCommentsFound?: number;
  totalCommentsReturned?: number;
}

export interface CommunityResponse<TResults> {
  copyright?: string;
  debug?: DebugInfo;
  results?: TResults;
  status?: string;
}

export type ByDateResponse = CommunityResponse<ByDateResults>;
export type RecentResponse = CommunityResponse<RecentResults>;
export type ByUrlResponse = CommunityResponse<ByUrlResults>;
export type ByUserResponse = CommunityResponse<ByUserResults>;

export interface ApiKeyParams {
  apiKey: string;
}

export interface ByDateParams extends ApiKeyParams {
  date?: string;
}

export interface ByUrlParams extends ApiKeyParams {
  url?: string;
}

export interface ByUserParams extends ApiKeyParams {
  userID?: number;
}

export interface RetryOptions {
  baseDelayMs?: number;
  maxRetries?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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
  { method: "GET", path: "/user-content/by-date.json", operationId: "GET_user-content-by-date-json" },
  { method: "GET", path: "/user-content/recent.json", operationId: "GET_user-content-recent-json" },
  { method: "GET", path: "/user-content/url.json", operationId: "GET_user-content-url-json" },
  { method: "GET", path: "/user-content/user.json", operationId: "GET_user-content-user-json" },
];

const DEFAULT_BASE_URL = "http://api.nytimes.com/svc/community/v3";

type QueryValue = string | number | undefined;

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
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

function requireApiKey(apiKey: string): string {
  if (!apiKey) {
    throw new Error("apiKey is required");
  }
  return apiKey;
}

export class CommunityClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(path: string, query: Record<string, QueryValue>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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

  /** Comments by date (GET /user-content/by-date.json). */
  async commentsByDate(params: ByDateParams): Promise<ByDateResponse> {
    const apiKey = requireApiKey(params.apiKey);
    return this.request<ByDateResponse>("/user-content/by-date.json", {
      "api-key": apiKey,
      date: params.date,
    });
  }

  /** Recent user comments (GET /user-content/recent.json). */
  async commentsRecent(params: ApiKeyParams): Promise<RecentResponse> {
    const apiKey = requireApiKey(params.apiKey);
    return this.request<RecentResponse>("/user-content/recent.json", { "api-key": apiKey });
  }

  /** Comments by article URL (GET /user-content/url.json). */
  async commentsByUrl(params: ByUrlParams): Promise<ByUrlResponse> {
    const apiKey = requireApiKey(params.apiKey);
    return this.request<ByUrlResponse>("/user-content/url.json", {
      "api-key": apiKey,
      url: params.url,
    });
  }

  /** Comments by user (GET /user-content/user.json). */
  async commentsByUser(params: ByUserParams): Promise<ByUserResponse> {
    const apiKey = requireApiKey(params.apiKey);
    return this.request<ByUserResponse>("/user-content/user.json", {
      "api-key": apiKey,
      userID: params.userID,
    });
  }
}

export function createClient(options: ClientOptions = {}): CommunityClient {
  return new CommunityClient(options);
}
