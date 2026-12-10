/**
 * Zero-dependency TypeScript SDK for the Google Cloud Profiler API (v2).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "PATCH", path: "/v2/{name}", operationId: "cloudprofiler.projects.profiles.patch" },
  { method: "GET", path: "/v2/{parent}/profiles", operationId: "cloudprofiler.projects.profiles.list" },
  { method: "POST", path: "/v2/{parent}/profiles", operationId: "cloudprofiler.projects.profiles.create" },
  {
    method: "POST",
    path: "/v2/{parent}/profiles:createOffline",
    operationId: "cloudprofiler.projects.profiles.createOffline",
  },
];

export type ProfileType =
  | "PROFILE_TYPE_UNSPECIFIED"
  | "CPU"
  | "WALL"
  | "HEAP"
  | "THREADS"
  | "CONTENTION"
  | "PEAK_HEAP"
  | "HEAP_ALLOC";

export interface Deployment {
  labels?: Record<string, string>;
  projectId?: string;
  target?: string;
}

export interface CreateProfileRequest {
  deployment?: Deployment;
  profileType?: ProfileType[];
}

export interface Profile {
  deployment?: Deployment;
  duration?: string;
  labels?: Record<string, string>;
  name?: string;
  profileBytes?: string;
  profileType?: ProfileType;
  startTime?: string;
}

export interface ListProfilesResponse {
  nextPageToken?: string;
  profiles?: Profile[];
  skippedProfiles?: number;
}

/** Google common query parameters shared by every v2 operation. */
export interface GoogleQueryParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

export interface PatchProfileParams extends GoogleQueryParams {
  name: string;
  updateMask?: string;
  profile?: Profile;
}

export interface ListProfilesParams extends GoogleQueryParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

export interface CreateProfileParams extends GoogleQueryParams {
  parent: string;
  request: CreateProfileRequest;
}

export interface CreateOfflineProfileParams extends GoogleQueryParams {
  parent: string;
  profile: Profile;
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

const DEFAULT_BASE_URL = "https://cloudprofiler.googleapis.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value.length > 0) {
      url.searchParams.set(key, value);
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

function toQuery(params: GoogleQueryParams): Record<string, string | undefined> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint === undefined ? undefined : String(params.prettyPrint),
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CloudProfilerClient {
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        payload = JSON.stringify(body);
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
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
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** UpdateProfile updates the profile bytes and labels of an online profile (PATCH /v2/{name}). */
  async patchProfile(params: PatchProfileParams): Promise<Profile> {
    const path = expandPath("/v2/{name}", { name: params.name });
    const query = { ...toQuery(params), updateMask: params.updateMask };
    return this.request<Profile>("PATCH", path, query, params.profile);
  }

  /** ListProfiles lists profiles the caller may view (GET /v2/{parent}/profiles). */
  async listProfiles(params: ListProfilesParams): Promise<ListProfilesResponse> {
    const path = expandPath("/v2/{parent}/profiles", { parent: params.parent });
    const query = {
      ...toQuery(params),
      pageSize: params.pageSize === undefined ? undefined : String(params.pageSize),
      pageToken: params.pageToken,
    };
    return this.request<ListProfilesResponse>("GET", path, query);
  }

  /** CreateProfile creates an online profile resource (POST /v2/{parent}/profiles). */
  async createProfile(params: CreateProfileParams): Promise<Profile> {
    const path = expandPath("/v2/{parent}/profiles", { parent: params.parent });
    return this.request<Profile>("POST", path, toQuery(params), params.request);
  }

  /** CreateOfflineProfile uploads a finished profile (POST /v2/{parent}/profiles:createOffline). */
  async createOfflineProfile(params: CreateOfflineProfileParams): Promise<Profile> {
    const path = expandPath("/v2/{parent}/profiles:createOffline", { parent: params.parent });
    return this.request<Profile>("POST", path, toQuery(params), params.profile);
  }
}

export function createClient(options: ClientOptions = {}): CloudProfilerClient {
  return new CloudProfilerClient(options);
}
