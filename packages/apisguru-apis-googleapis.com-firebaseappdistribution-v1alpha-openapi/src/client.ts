/**
 * Zero-dependency TypeScript SDK for the Firebase App Distribution API (v1alpha).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */
import { assertSafeHeader, encodePathSegment, encodeResourcePath } from "./segment.tmp.js";

export { assertSafeHeader, encodePathSegment, encodeResourcePath };

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface AabCertificate {
  readonly certificateHashMd5?: string;
  readonly certificateHashSha1?: string;
  readonly certificateHashSha256?: string;
}

export type AabState =
  | "AAB_STATE_UNSPECIFIED"
  | "ACTIVE"
  | "PLAY_ACCOUNT_NOT_LINKED"
  | "NO_APP_WITH_GIVEN_BUNDLE_ID_IN_PLAY_ACCOUNT"
  | "APP_NOT_PUBLISHED"
  | "AAB_STATE_UNAVAILABLE"
  | "PLAY_IAS_TERMS_NOT_ACCEPTED";

export interface App {
  readonly aabCertificate?: AabCertificate;
  readonly aabState?: AabState;
  readonly appId?: string;
  readonly bundleId?: string;
  readonly contactEmail?: string;
  readonly platform?: string;
  readonly projectNumber?: string;
}

export type AppView = "APP_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

export interface ProvisionAppResponse {
  readonly [key: string]: Json | undefined;
}

export interface Jwt {
  readonly token?: string;
}

export interface Release {
  readonly buildVersion?: string;
  readonly displayVersion?: string;
  readonly distributedAt?: string;
  readonly id?: string;
  readonly instanceId?: string;
  readonly lastActivityAt?: string;
  readonly openInvitationCount?: number;
  readonly receivedAt?: string;
  readonly releaseNotesSummary?: string;
  readonly testerCount?: number;
  readonly testerWithInstallCount?: number;
}

export interface GetReleaseByUploadHashResponse {
  readonly release?: Release;
}

export interface EnableAccessOnReleaseRequest {
  readonly buildVersion?: string;
  readonly displayVersion?: string;
  readonly emails?: string[];
  readonly groupIds?: string[];
}

export interface EnableAccessOnReleaseResponse {
  readonly [key: string]: Json | undefined;
}

export interface ReleaseNotes {
  readonly releaseNotes?: string;
}

export interface CreateReleaseNotesRequest {
  readonly releaseNotes?: ReleaseNotes;
}

export interface CreateReleaseNotesResponse {
  readonly [key: string]: Json | undefined;
}

export interface TesterUdid {
  readonly name?: string;
  readonly platform?: string;
  readonly udid?: string;
}

export interface GetTesterUdidsResponse {
  readonly testerUdids?: TesterUdid[];
}

export type UploadErrorCode =
  | "ERROR_UNSPECIFIED"
  | "INVALID_ZIP"
  | "MISSING_PLIST"
  | "MISSING_PROFILE"
  | "VERSION_TOO_LONG"
  | "MISSING_UUIDS"
  | "MISSING_RESOURCES"
  | "MISSING_MANIFEST"
  | "IOS_METADATA_ERROR"
  | "ANDROID_METADATA_ERROR"
  | "UNSUPPORTED_PLATFORM_TYPE"
  | "BUNDLE_ID_MISMATCH"
  | "APK_NOT_ZIP_ALIGNED"
  | "INVALID_CERTIFICATE"
  | "APK_TOO_LARGE"
  | "AAB_NOT_PUBLISHED"
  | "INVALID_PLIST_DEVICE_FAMILIES"
  | "AAB_TOS_NOT_ACCEPTED"
  | "APP_NAME_TOO_LONG"
  | "AAB_DEVELOPER_ACCOUNT_NOT_LINKED"
  | "AAB_NO_APP_WITH_GIVEN_PACKAGE_NAME_IN_ACCOUNT"
  | "AAB_UPLOAD_ERROR";

export type UploadStatus = "STATUS_UNSPECIFIED" | "IN_PROGRESS" | "ALREADY_UPLOADED" | "SUCCESS" | "ERROR";

export interface GetUploadStatusResponse {
  readonly errorCode?: UploadErrorCode;
  readonly message?: string;
  readonly release?: Release;
  readonly status?: UploadStatus;
}

export interface AppCrash {
  readonly message?: string;
  readonly stackTrace?: string;
}

export interface TestDevice {
  readonly locale?: string;
  readonly model: string;
  readonly orientation?: string;
  readonly version: string;
}

export type DeviceTestState = "TEST_STATE_UNSPECIFIED" | "IN_PROGRESS" | "PASSED" | "FAILED" | "INCONCLUSIVE";

export interface RoboStats {
  readonly actionsPerformed?: number;
  readonly crawlDuration?: string;
  readonly distinctVisitedScreens?: number;
  readonly mainActivityCrawlTimedOut?: boolean;
}

export interface DeviceExecution {
  readonly appCrash?: AppCrash;
  readonly crawlGraphUri?: string;
  readonly device?: TestDevice;
  readonly failedReason?: string;
  readonly inconclusiveReason?: string;
  readonly resultsStoragePath?: string;
  readonly roboStats?: RoboStats;
  readonly screenshotUris?: string[];
  readonly state?: DeviceTestState;
  readonly videoUri?: string;
}

export interface LoginCredentialFieldHints {
  readonly passwordResourceName?: string;
  readonly usernameResourceName?: string;
}

export interface LoginCredential {
  readonly fieldHints?: LoginCredentialFieldHints;
  readonly google?: boolean;
  readonly password?: string;
  readonly username?: string;
}

export interface ReleaseTest {
  readonly createTime?: string;
  readonly deviceExecutions?: DeviceExecution[];
  readonly loginCredential?: LoginCredential;
  readonly name?: string;
}

export interface RoboCrawler {
  readonly loginCredential?: LoginCredential;
}

export interface TestConfig {
  readonly name?: string;
  readonly roboCrawler?: RoboCrawler;
  readonly testDevices?: TestDevice[];
}

export interface ListReleaseTestsResponse {
  readonly nextPageToken?: string;
  readonly releaseTests?: ReleaseTest[];
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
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

const DEFAULT_BASE_URL = "https://firebaseappdistribution.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const RESOURCE_PARAMS = new Set(["name", "parent", "project"]);

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return RESOURCE_PARAMS.has(key) ? encodeResourcePath(value) : encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1alpha/apps/{mobilesdkAppId}", operationId: "firebaseappdistribution.apps.get" },
  { method: "POST", path: "/v1alpha/apps/{mobilesdkAppId}", operationId: "firebaseappdistribution.apps.provisionApp" },
  { method: "GET", path: "/v1alpha/apps/{mobilesdkAppId}/jwt", operationId: "firebaseappdistribution.apps.getJwt" },
  {
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}/release_by_hash/{uploadHash}",
    operationId: "firebaseappdistribution.apps.release_by_hash.get",
  },
  {
    method: "POST",
    path: "/v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/enable_access",
    operationId: "firebaseappdistribution.apps.releases.enable_access",
  },
  {
    method: "POST",
    path: "/v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/notes",
    operationId: "firebaseappdistribution.apps.releases.notes.create",
  },
  {
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}/testers:getTesterUdids",
    operationId: "firebaseappdistribution.apps.testers.getTesterUdids",
  },
  {
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}/upload_status/{uploadToken}",
    operationId: "firebaseappdistribution.apps.upload_status.get",
  },
  { method: "GET", path: "/v1alpha/{name}", operationId: "firebaseappdistribution.projects.apps.releases.tests.get" },
  {
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "firebaseappdistribution.projects.apps.updateTestConfig",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/tests",
    operationId: "firebaseappdistribution.projects.apps.releases.tests.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/tests",
    operationId: "firebaseappdistribution.projects.apps.releases.tests.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{project}/testers:udids",
    operationId: "firebaseappdistribution.projects.testers.getUdids",
  },
];

export class FirebaseAppDistributionClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    else if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Firebase App Distribution request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  getApp(mobilesdkAppId: string, appView?: AppView): Promise<App> {
    return this.request<App>("GET", "/v1alpha/apps/{mobilesdkAppId}", { mobilesdkAppId }, {
      query: { appView },
    });
  }

  provisionApp(mobilesdkAppId: string): Promise<ProvisionAppResponse> {
    return this.request<ProvisionAppResponse>("POST", "/v1alpha/apps/{mobilesdkAppId}", { mobilesdkAppId });
  }

  getJwt(mobilesdkAppId: string): Promise<Jwt> {
    return this.request<Jwt>("GET", "/v1alpha/apps/{mobilesdkAppId}/jwt", { mobilesdkAppId });
  }

  getReleaseByUploadHash(mobilesdkAppId: string, uploadHash: string): Promise<GetReleaseByUploadHashResponse> {
    return this.request<GetReleaseByUploadHashResponse>(
      "GET",
      "/v1alpha/apps/{mobilesdkAppId}/release_by_hash/{uploadHash}",
      { mobilesdkAppId, uploadHash }
    );
  }

  enableAccessOnRelease(
    mobilesdkAppId: string,
    releaseId: string,
    body?: EnableAccessOnReleaseRequest
  ): Promise<EnableAccessOnReleaseResponse> {
    return this.request<EnableAccessOnReleaseResponse>(
      "POST",
      "/v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/enable_access",
      { mobilesdkAppId, releaseId },
      { body }
    );
  }

  createReleaseNotes(
    mobilesdkAppId: string,
    releaseId: string,
    body: CreateReleaseNotesRequest
  ): Promise<CreateReleaseNotesResponse> {
    return this.request<CreateReleaseNotesResponse>(
      "POST",
      "/v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/notes",
      { mobilesdkAppId, releaseId },
      { body }
    );
  }

  getTesterUdids(mobilesdkAppId: string, project?: string): Promise<GetTesterUdidsResponse> {
    return this.request<GetTesterUdidsResponse>(
      "GET",
      "/v1alpha/apps/{mobilesdkAppId}/testers:getTesterUdids",
      { mobilesdkAppId },
      { query: { project } }
    );
  }

  getUploadStatus(mobilesdkAppId: string, uploadToken: string): Promise<GetUploadStatusResponse> {
    return this.request<GetUploadStatusResponse>(
      "GET",
      "/v1alpha/apps/{mobilesdkAppId}/upload_status/{uploadToken}",
      { mobilesdkAppId, uploadToken }
    );
  }

  getReleaseTest(name: string): Promise<ReleaseTest> {
    return this.request<ReleaseTest>("GET", "/v1alpha/{name}", { name });
  }

  updateTestConfig(name: string, testConfig: TestConfig, updateMask?: string): Promise<TestConfig> {
    return this.request<TestConfig>("PATCH", "/v1alpha/{name}", { name }, {
      query: { updateMask },
      body: testConfig,
    });
  }

  listReleaseTests(parent: string, pageSize?: number, pageToken?: string): Promise<ListReleaseTestsResponse> {
    return this.request<ListReleaseTestsResponse>("GET", "/v1alpha/{parent}/tests", { parent }, {
      query: { pageSize, pageToken },
    });
  }

  createReleaseTest(parent: string, releaseTest: ReleaseTest, releaseTestId?: string): Promise<ReleaseTest> {
    return this.request<ReleaseTest>("POST", "/v1alpha/{parent}/tests", { parent }, {
      query: { releaseTestId },
      body: releaseTest,
    });
  }

  getProjectTesterUdids(project: string, mobilesdkAppId?: string): Promise<GetTesterUdidsResponse> {
    return this.request<GetTesterUdidsResponse>("GET", "/v1alpha/{project}/testers:udids", { project }, {
      query: { mobilesdkAppId },
    });
  }
}

export function createClient(config: ClientConfig = {}): FirebaseAppDistributionClient {
  return new FirebaseAppDistributionClient(config);
}
