/**
 * Zero-dependency TypeScript SDK for the Firebase Management API (`v1beta1`),
 * generated from `specs/valid/apisguru-apis-googleapis.com-firebase-v1beta1-openapi.json`.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

interface OperationDef extends EndpointSpec {
  readonly pathParams: readonly string[];
  readonly hasBody: boolean;
}

const OPS: readonly OperationDef[] = [
  {
    method: "GET",
    path: "/v1beta1/availableProjects",
    operationId: "firebase.availableProjects.list",
    pathParams: [],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/v1beta1/projects",
    operationId: "firebase.projects.list",
    pathParams: [],
    hasBody: false,
  },
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "firebase.projects.androidApps.sha.delete",
    pathParams: ["name"],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "firebase.projects.webApps.getConfig",
    pathParams: ["name"],
    hasBody: false,
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "firebase.projects.webApps.patch",
    pathParams: ["name"],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:remove",
    operationId: "firebase.projects.webApps.remove",
    pathParams: ["name"],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:undelete",
    operationId: "firebase.projects.webApps.undelete",
    pathParams: ["name"],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/androidApps",
    operationId: "firebase.projects.androidApps.list",
    pathParams: ["parent"],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/androidApps",
    operationId: "firebase.projects.androidApps.create",
    pathParams: ["parent"],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/availableLocations",
    operationId: "firebase.projects.availableLocations.list",
    pathParams: ["parent"],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/defaultLocation:finalize",
    operationId: "firebase.projects.defaultLocation.finalize",
    pathParams: ["parent"],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/iosApps",
    operationId: "firebase.projects.iosApps.list",
    pathParams: ["parent"],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/iosApps",
    operationId: "firebase.projects.iosApps.create",
    pathParams: ["parent"],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/sha",
    operationId: "firebase.projects.androidApps.sha.list",
    pathParams: ["parent"],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/sha",
    operationId: "firebase.projects.androidApps.sha.create",
    pathParams: ["parent"],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/webApps",
    operationId: "firebase.projects.webApps.list",
    pathParams: ["parent"],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/webApps",
    operationId: "firebase.projects.webApps.create",
    pathParams: ["parent"],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}:addGoogleAnalytics",
    operationId: "firebase.projects.addGoogleAnalytics",
    pathParams: ["parent"],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}:removeAnalytics",
    operationId: "firebase.projects.removeAnalytics",
    pathParams: ["parent"],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}:searchApps",
    operationId: "firebase.projects.searchApps",
    pathParams: ["parent"],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v1beta1/{project}:addFirebase",
    operationId: "firebase.projects.addFirebase",
    pathParams: ["project"],
    hasBody: true,
  },
];

const OPS_BY_ID: ReadonlyMap<string, OperationDef> = new Map(OPS.map((op) => [op.operationId, op]));

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Google API system query parameters accepted by every method. */
export interface GoogleQueryParams {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key of the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

const GOOGLE_QUERY_KEYS: readonly (readonly [keyof GoogleQueryParams, string])[] = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

function googleQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [field, name] of GOOGLE_QUERY_KEYS) {
    const value = params[field];
    if (value !== undefined) {
      out[name] = value;
    }
  }
  return out;
}

/** A generic empty message used by several responses. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Google RPC status payload carried by failed operations. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** Default auto-provisioned resources of a project (deprecated upstream). */
export interface DefaultResources {
  hostingSite?: string;
  locationId?: string;
  realtimeDatabaseInstance?: string;
  storageBucket?: string;
}

/** A Firebase project. */
export interface FirebaseProject {
  name?: string;
  projectId?: string;
  projectNumber?: string;
  displayName?: string;
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "DELETED";
  etag?: string;
  annotations?: Record<string, string>;
  resources?: DefaultResources;
}

/** Reference to a Google Cloud Platform project. */
export interface ProjectInfo {
  project?: string;
  displayName?: string;
  locationId?: string;
}

/** Details of a Firebase App for Android. */
export interface AndroidApp {
  name?: string;
  appId?: string;
  displayName?: string;
  packageName?: string;
  projectId?: string;
  apiKeyId?: string;
  etag?: string;
  expireTime?: string;
  sha1Hashes?: readonly string[];
  sha256Hashes?: readonly string[];
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "DELETED";
}

/** Details of a Firebase App for iOS. */
export interface IosApp {
  name?: string;
  appId?: string;
  displayName?: string;
  bundleId?: string;
  appStoreId?: string;
  teamId?: string;
  projectId?: string;
  apiKeyId?: string;
  etag?: string;
  expireTime?: string;
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "DELETED";
}

/** Details of a Firebase App for the web. */
export interface WebApp {
  name?: string;
  appId?: string;
  displayName?: string;
  appUrls?: readonly string[];
  projectId?: string;
  apiKeyId?: string;
  etag?: string;
  expireTime?: string;
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "DELETED";
  webId?: string;
}

/** Configuration artifact of a web app. */
export interface WebAppConfig {
  apiKey?: string;
  appId?: string;
  authDomain?: string;
  databaseURL?: string;
  locationId?: string;
  measurementId?: string;
  messagingSenderId?: string;
  projectId?: string;
  storageBucket?: string;
}

/** A SHA-1 or SHA-256 certificate associated with an Android app. */
export interface ShaCertificate {
  name?: string;
  shaHash?: string;
  certType?: "SHA_CERTIFICATE_TYPE_UNSPECIFIED" | "SHA_1" | "SHA_256";
}

/** High-level summary of an App. */
export interface FirebaseAppInfo {
  name?: string;
  appId?: string;
  displayName?: string;
  namespace?: string;
  platform?: "PLATFORM_UNSPECIFIED" | "IOS" | "ANDROID" | "WEB";
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "DELETED";
  apiKeyId?: string;
  expireTime?: string;
}

/** A Google Analytics property associated with a project. */
export interface AnalyticsProperty {
  id?: string;
  displayName?: string;
  analyticsAccountId?: string;
}

/** Mapping of a Firebase App to a Google Analytics data stream. */
export interface StreamMapping {
  app?: string;
  streamId?: string;
  measurementId?: string;
}

/** Analytics details of a project. */
export interface AnalyticsDetails {
  analyticsProperty?: AnalyticsProperty;
  streamMappings?: readonly StreamMapping[];
}

/** A GCP resource location available to a project (deprecated upstream). */
export interface Location {
  locationId?: string;
  type?: "LOCATION_TYPE_UNSPECIFIED" | "REGIONAL" | "MULTI_REGIONAL";
  features?: readonly string[];
}

export interface ListAvailableProjectsResponse {
  projectInfo?: readonly ProjectInfo[];
  nextPageToken?: string;
}

export interface ListFirebaseProjectsResponse {
  results?: readonly FirebaseProject[];
  nextPageToken?: string;
}

export interface ListAndroidAppsResponse {
  apps?: readonly AndroidApp[];
  nextPageToken?: string;
}

export interface ListIosAppsResponse {
  apps?: readonly IosApp[];
  nextPageToken?: string;
}

export interface ListWebAppsResponse {
  apps?: readonly WebApp[];
  nextPageToken?: string;
}

export interface ListAvailableLocationsResponse {
  locations?: readonly Location[];
  nextPageToken?: string;
}

export interface ListShaCertificatesResponse {
  certificates?: readonly ShaCertificate[];
}

export interface SearchFirebaseAppsResponse {
  apps?: readonly FirebaseAppInfo[];
  nextPageToken?: string;
}

export interface ListAvailableProjectsParams extends GoogleQueryParams {
  pageSize?: number;
  pageToken?: string;
}

export interface ListProjectsParams extends GoogleQueryParams {
  pageSize?: number;
  pageToken?: string;
  showDeleted?: boolean;
}

export interface DeleteShaCertificateParams extends GoogleQueryParams {
  name: string;
}

export interface GetWebAppConfigParams extends GoogleQueryParams {
  name: string;
}

export interface PatchWebAppParams extends GoogleQueryParams {
  name: string;
  updateMask?: string;
  body?: WebApp;
}

export interface RemoveWebAppParams extends GoogleQueryParams {
  name: string;
  body?: {
    allowMissing?: boolean;
    etag?: string;
    immediate?: boolean;
    validateOnly?: boolean;
  };
}

export interface UndeleteWebAppParams extends GoogleQueryParams {
  name: string;
  body?: {
    etag?: string;
    validateOnly?: boolean;
  };
}

export interface ListAppsParams extends GoogleQueryParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
  showDeleted?: boolean;
}

export interface ListAvailableLocationsParams extends GoogleQueryParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

export interface ListShaCertificatesParams extends GoogleQueryParams {
  parent: string;
}

export interface CreateAndroidAppParams extends GoogleQueryParams {
  parent: string;
  body?: AndroidApp;
}

export interface CreateIosAppParams extends GoogleQueryParams {
  parent: string;
  body?: IosApp;
}

export interface CreateWebAppParams extends GoogleQueryParams {
  parent: string;
  body?: WebApp;
}

export interface CreateShaCertificateParams extends GoogleQueryParams {
  parent: string;
  body?: ShaCertificate;
}

export interface FinalizeDefaultLocationParams extends GoogleQueryParams {
  parent: string;
  body?: { locationId?: string };
}

export interface AddGoogleAnalyticsParams extends GoogleQueryParams {
  parent: string;
  body?: { analyticsAccountId?: string; analyticsPropertyId?: string };
}

export interface RemoveAnalyticsParams extends GoogleQueryParams {
  parent: string;
  body?: { analyticsPropertyId?: string };
}

export interface SearchAppsParams extends GoogleQueryParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
  showDeleted?: boolean;
}

export interface AddFirebaseParams extends GoogleQueryParams {
  project: string;
  body?: { locationId?: string };
}

/** Constructor options for {@link FirebaseClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  /** Supplies a bearer token for the `Authorization` header. */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Low-level invocation payload shared by every generated method. */
export interface CallInput {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://firebase.googleapis.com/";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Unsafe path parameter segment");
      }
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        decoded = segment;
      }
      if (decoded === "." || decoded === "..") {
        throw new Error("Unsafe path parameter segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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
 * Typed client for the Firebase Management API.
 *
 * @example
 * const client = new FirebaseClient({ getAuthHeader: () => `Bearer ${token}` });
 * const projects = await client.listProjects({ pageSize: 20 });
 */
export class FirebaseClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getAuthHeader = options.getAuthHeader;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** Invoke any operation by its OpenAPI `operationId`. */
  async invoke<T>(operationId: string, input: CallInput = {}, options: RequestOptions = {}): Promise<T> {
    const def = OPS_BY_ID.get(operationId);
    if (!def) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const url = this.buildUrl(def.path, input.pathParams ?? {}, input.query ?? {});
    const hasBody = def.hasBody && input.body !== undefined;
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
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }
        let payload: string | undefined;
        if (hasBody) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(input.body);
        }

        const response = await this.fetchFn(url, {
          method: def.method,
          headers,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${def.method} ${def.path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /v1beta1/availableProjects` */
  listAvailableProjects(
    params: ListAvailableProjectsParams = {},
    options: RequestOptions = {}
  ): Promise<ListAvailableProjectsResponse> {
    return this.invoke(
      "firebase.availableProjects.list",
      {
        query: { ...googleQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      },
      options
    );
  }

  /** `GET /v1beta1/projects` */
  listProjects(
    params: ListProjectsParams = {},
    options: RequestOptions = {}
  ): Promise<ListFirebaseProjectsResponse> {
    return this.invoke(
      "firebase.projects.list",
      {
        query: {
          ...googleQuery(params),
          pageSize: params.pageSize,
          pageToken: params.pageToken,
          showDeleted: params.showDeleted,
        },
      },
      options
    );
  }

  /** `DELETE /v1beta1/{name}` */
  deleteShaCertificate(params: DeleteShaCertificateParams, options: RequestOptions = {}): Promise<Empty> {
    return this.invoke(
      "firebase.projects.androidApps.sha.delete",
      { pathParams: { name: params.name }, query: googleQuery(params) },
      options
    );
  }

  /** `GET /v1beta1/{name}` */
  getWebAppConfig(params: GetWebAppConfigParams, options: RequestOptions = {}): Promise<WebAppConfig> {
    return this.invoke(
      "firebase.projects.webApps.getConfig",
      { pathParams: { name: params.name }, query: googleQuery(params) },
      options
    );
  }

  /** `PATCH /v1beta1/{name}` */
  patchWebApp(params: PatchWebAppParams, options: RequestOptions = {}): Promise<WebApp> {
    return this.invoke(
      "firebase.projects.webApps.patch",
      {
        pathParams: { name: params.name },
        query: { ...googleQuery(params), updateMask: params.updateMask },
        body: params.body,
      },
      options
    );
  }

  /** `POST /v1beta1/{name}:remove` */
  removeWebApp(params: RemoveWebAppParams, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke(
      "firebase.projects.webApps.remove",
      { pathParams: { name: params.name }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `POST /v1beta1/{name}:undelete` */
  undeleteWebApp(params: UndeleteWebAppParams, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke(
      "firebase.projects.webApps.undelete",
      { pathParams: { name: params.name }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `GET /v1beta1/{parent}/androidApps` */
  listAndroidApps(
    params: ListAppsParams,
    options: RequestOptions = {}
  ): Promise<ListAndroidAppsResponse> {
    return this.invoke(
      "firebase.projects.androidApps.list",
      {
        pathParams: { parent: params.parent },
        query: {
          ...googleQuery(params),
          pageSize: params.pageSize,
          pageToken: params.pageToken,
          showDeleted: params.showDeleted,
        },
      },
      options
    );
  }

  /** `POST /v1beta1/{parent}/androidApps` */
  createAndroidApp(params: CreateAndroidAppParams, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke(
      "firebase.projects.androidApps.create",
      { pathParams: { parent: params.parent }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `GET /v1beta1/{parent}/availableLocations` */
  listAvailableLocations(
    params: ListAvailableLocationsParams,
    options: RequestOptions = {}
  ): Promise<ListAvailableLocationsResponse> {
    return this.invoke(
      "firebase.projects.availableLocations.list",
      {
        pathParams: { parent: params.parent },
        query: { ...googleQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      },
      options
    );
  }

  /** `POST /v1beta1/{parent}/defaultLocation:finalize` */
  finalizeDefaultLocation(
    params: FinalizeDefaultLocationParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke(
      "firebase.projects.defaultLocation.finalize",
      { pathParams: { parent: params.parent }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `GET /v1beta1/{parent}/iosApps` */
  listIosApps(params: ListAppsParams, options: RequestOptions = {}): Promise<ListIosAppsResponse> {
    return this.invoke(
      "firebase.projects.iosApps.list",
      {
        pathParams: { parent: params.parent },
        query: {
          ...googleQuery(params),
          pageSize: params.pageSize,
          pageToken: params.pageToken,
          showDeleted: params.showDeleted,
        },
      },
      options
    );
  }

  /** `POST /v1beta1/{parent}/iosApps` */
  createIosApp(params: CreateIosAppParams, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke(
      "firebase.projects.iosApps.create",
      { pathParams: { parent: params.parent }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `GET /v1beta1/{parent}/sha` */
  listShaCertificates(
    params: ListShaCertificatesParams,
    options: RequestOptions = {}
  ): Promise<ListShaCertificatesResponse> {
    return this.invoke(
      "firebase.projects.androidApps.sha.list",
      { pathParams: { parent: params.parent }, query: googleQuery(params) },
      options
    );
  }

  /** `POST /v1beta1/{parent}/sha` */
  createShaCertificate(
    params: CreateShaCertificateParams,
    options: RequestOptions = {}
  ): Promise<ShaCertificate> {
    return this.invoke(
      "firebase.projects.androidApps.sha.create",
      { pathParams: { parent: params.parent }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `GET /v1beta1/{parent}/webApps` */
  listWebApps(params: ListAppsParams, options: RequestOptions = {}): Promise<ListWebAppsResponse> {
    return this.invoke(
      "firebase.projects.webApps.list",
      {
        pathParams: { parent: params.parent },
        query: {
          ...googleQuery(params),
          pageSize: params.pageSize,
          pageToken: params.pageToken,
          showDeleted: params.showDeleted,
        },
      },
      options
    );
  }

  /** `POST /v1beta1/{parent}/webApps` */
  createWebApp(params: CreateWebAppParams, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke(
      "firebase.projects.webApps.create",
      { pathParams: { parent: params.parent }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `POST /v1beta1/{parent}:addGoogleAnalytics` */
  addGoogleAnalytics(
    params: AddGoogleAnalyticsParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke(
      "firebase.projects.addGoogleAnalytics",
      { pathParams: { parent: params.parent }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `POST /v1beta1/{parent}:removeAnalytics` */
  removeAnalytics(params: RemoveAnalyticsParams, options: RequestOptions = {}): Promise<Empty> {
    return this.invoke(
      "firebase.projects.removeAnalytics",
      { pathParams: { parent: params.parent }, query: googleQuery(params), body: params.body },
      options
    );
  }

  /** `GET /v1beta1/{parent}:searchApps` */
  searchApps(params: SearchAppsParams, options: RequestOptions = {}): Promise<SearchFirebaseAppsResponse> {
    return this.invoke(
      "firebase.projects.searchApps",
      {
        pathParams: { parent: params.parent },
        query: {
          ...googleQuery(params),
          filter: params.filter,
          pageSize: params.pageSize,
          pageToken: params.pageToken,
          showDeleted: params.showDeleted,
        },
      },
      options
    );
  }

  /** `POST /v1beta1/{project}:addFirebase` */
  addFirebase(params: AddFirebaseParams, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke(
      "firebase.projects.addFirebase",
      { pathParams: { project: params.project }, query: googleQuery(params), body: params.body },
      options
    );
  }
}

/** Convenience factory mirroring `new FirebaseClient(options)`. */
export function createClient(options: ClientOptions = {}): FirebaseClient {
  return new FirebaseClient(options);
}
