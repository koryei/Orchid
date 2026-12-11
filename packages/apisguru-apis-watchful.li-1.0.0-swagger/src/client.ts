/**
 * Zero-dependency TypeScript SDK for the watchful.li API
 * (`apisguru-apis-watchful.li-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Hostile-input handling (SSRF, traversal, prototype pollution, CRLF, secret
 * leakage, payload DoS) is delegated to `./security.js`.
 */
import {
  assertSafeHeader,
  assertSafePayload,
  redactSecrets,
  sanitizeJson,
  sanitizePathParam,
  sanitizeQuery,
  scrubSecrets,
} from "./security.js";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/audits", operationId: "getAudits" },
  { method: "GET", path: "/audits/metadata", operationId: "getFieldsAudits" },
  { method: "DELETE", path: "/audits/{id}", operationId: "deleteAuditById" },
  { method: "GET", path: "/audits/{id}", operationId: "getAuditById" },
  { method: "GET", path: "/extensions", operationId: "getExtensions" },
  { method: "GET", path: "/extensions/metadata", operationId: "getFieldsExtensions" },
  { method: "POST", path: "/extensions/{id}/ignore", operationId: "ignoreExtensionUpdate" },
  { method: "POST", path: "/extensions/{id}/unignore", operationId: "unignoreExtensionUpdate" },
  { method: "POST", path: "/extensions/{id}/update", operationId: "updateExtension" },
  { method: "GET", path: "/feedbacks", operationId: "getFeedbacks" },
  { method: "POST", path: "/feedbacks", operationId: "createFeedbacks" },
  { method: "GET", path: "/feedbacks/metadata", operationId: "getFieldsFeedbacks" },
  { method: "GET", path: "/logs", operationId: "getLogs" },
  { method: "GET", path: "/logs/export", operationId: "getExportLogs" },
  { method: "GET", path: "/logs/metadata", operationId: "getFieldsLogs" },
  { method: "GET", path: "/logs/types", operationId: "getTypesLogs" },
  { method: "DELETE", path: "/logs/{id}", operationId: "deleteLogById" },
  { method: "POST", path: "/packages", operationId: "postPackages" },
  { method: "GET", path: "/reports/sites/{id}", operationId: "getSiteReport" },
  { method: "GET", path: "/reports/tags/{id}", operationId: "getTagReport" },
  { method: "GET", path: "/sites", operationId: "getSites" },
  { method: "POST", path: "/sites", operationId: "createSite" },
  { method: "GET", path: "/sites/metadata", operationId: "getFieldsSites" },
  { method: "DELETE", path: "/sites/{id}", operationId: "deleteSiteById" },
  { method: "GET", path: "/sites/{id}", operationId: "getSiteById" },
  { method: "PUT", path: "/sites/{id}", operationId: "updateSite" },
  { method: "GET", path: "/sites/{id}/audits", operationId: "getSiteAudits" },
  { method: "POST", path: "/sites/{id}/audits", operationId: "createAudits" },
  { method: "POST", path: "/sites/{id}/backupnow", operationId: "addSiteToBackupQueue" },
  { method: "GET", path: "/sites/{id}/backupprofiles", operationId: "getBackupProfiles" },
  { method: "GET", path: "/sites/{id}/backups", operationId: "getListBackups" },
  { method: "POST", path: "/sites/{id}/backupstart", operationId: "startSiteBackup" },
  { method: "POST", path: "/sites/{id}/backupstep", operationId: "stepSiteBackup" },
  { method: "GET", path: "/sites/{id}/extensions", operationId: "getSiteExtensions" },
  { method: "POST", path: "/sites/{id}/extensions", operationId: "installExtension" },
  { method: "GET", path: "/sites/{id}/logs", operationId: "getSiteLogs" },
  { method: "POST", path: "/sites/{id}/logs", operationId: "CreateLog" },
  { method: "DELETE", path: "/sites/{id}/monitor", operationId: "deleteMonitor" },
  { method: "POST", path: "/sites/{id}/monitor", operationId: "postMonitor" },
  { method: "GET", path: "/sites/{id}/scanner", operationId: "scanner" },
  { method: "GET", path: "/sites/{id}/seo", operationId: "seoAnalyze" },
  { method: "GET", path: "/sites/{id}/tags", operationId: "getSiteTags" },
  { method: "POST", path: "/sites/{id}/tags", operationId: "postTags" },
  { method: "POST", path: "/sites/{id}/updatejoomla", operationId: "updateJoomla" },
  { method: "GET", path: "/sites/{id}/uptime", operationId: "getUptime" },
  { method: "GET", path: "/sites/{id}/validate", operationId: "validateSite" },
  { method: "GET", path: "/sites/{id}/validatedebug", operationId: "validateDebugSite" },
  { method: "GET", path: "/ssousers", operationId: "getSsoUsers" },
  { method: "POST", path: "/ssousers", operationId: "CreateSsoUsers" },
  { method: "DELETE", path: "/ssousers/{id}", operationId: "deleteSsoUserById" },
  { method: "GET", path: "/ssousers/{id}", operationId: "getSsoUsersById" },
  { method: "PUT", path: "/ssousers/{id}", operationId: "UpdateSsoUsers" },
  { method: "GET", path: "/tags", operationId: "getTags" },
  { method: "POST", path: "/tags", operationId: "CreateTags" },
  { method: "GET", path: "/tags/metadata", operationId: "getFieldsTags" },
  { method: "DELETE", path: "/tags/{id}", operationId: "deleteTagById" },
  { method: "GET", path: "/tags/{id}", operationId: "getTagById" },
  { method: "PUT", path: "/tags/{id}", operationId: "updateTag" },
  { method: "GET", path: "/tags/{id}/sites", operationId: "getSitesByTags" },
];

/** Default API root taken from the OpenAPI server list. */
export const DEFAULT_BASE_URL = "https://watchful.li/api/v1";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Audit record. */
export type Audit = { id: number };

/** Audit list. */
export type Audits = Audit[];

/** Installed extension of a site. */
export type Extension = {
  date?: string;
  ext_name?: string;
  idx_site: number;
  newVersion?: string;
  type: string;
  url?: string;
  vUpdate?: number;
  version?: string;
};

/** Feedback record. */
export type Feedback = { id: number };

/** Log record. */
export type Log = {
  "Site name"?: string;
  id_log: number;
  idx_site: number;
  log_date: string;
  log_entry: string;
  log_level: number;
  log_type?: string;
  userid: number;
};

/** Payload used to create a custom log entry. */
export type PostLog = { log_date?: string; log_entry: string; log_level: number };

/** Payload used to create or update a site. */
export type PostSite = {
  access_url: string;
  admin_url?: string;
  akeebaProfile?: string;
  backupSchedule?: string;
  dateBackup?: string;
  name?: string;
  notes?: string;
  published?: boolean;
  secret_word?: string;
  tags?: string;
  word_akeeba?: string;
  word_check?: string;
};

/** Site record. */
export type Site = {
  access_url?: string;
  admin_url?: string;
  akeebaProfile?: string;
  backupSchedule?: string;
  canBackup?: boolean;
  canUpdate?: boolean;
  dateBackup?: string;
  date_last_check?: string;
  error?: boolean;
  ip?: string;
  jUpdate?: boolean;
  j_version?: string;
  monitorid?: boolean;
  name?: string;
  nbUpdates?: string;
  new_j_version?: string;
  notes?: string;
  published?: boolean;
  secret_word?: string;
  siteid: number;
  tags?: unknown[];
  up?: boolean;
  word_akeeba?: string;
  word_check?: string;
};

/** Single sign-on user record. */
export type SsoUsers = {
  email: string;
  groupid: number;
  id: number;
  lastLoginDate?: string;
  lastLoginSite?: number;
  name: string;
  password: string;
  userid: number;
  username: string;
};

/** Tag record. */
export type Tag = {
  id: number;
  name: string;
  nbSites?: number;
  type?: "default" | "success" | "warning" | "important" | "info" | "inverse";
};

/** Bootstrap colour accepted by the tag endpoints. */
export type TagType = "" | "default" | "success" | "warning" | "important" | "info" | "inverse";

/** Log type accepted by the log listing endpoint. */
export type LogType =
  | ""
  | "plugin_sends_error"
  | "curlerror"
  | "modified_file"
  | "word_not_in_homepage"
  | "file_not_exists"
  | "update_available"
  | "new_extension"
  | "deleted_extension"
  | "extension_not_saved"
  | "modified_value_files"
  | "custom";

/** Log type accepted by the site log and report endpoints. */
export type SiteLogType = Exclude<LogType, "custom">;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Token sent as the `Authorization` header (watchful.li uses an API key). */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /**
   * Single-flight credential refresh invoked once for concurrent 401s.
   * Resolves with the new access token.
   */
  refreshAccessToken?: () => Promise<string> | string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Query parameters of `GET /audits`. */
export type GetAuditsParams = { limit?: number; limitstart?: number; order?: string };
/** Query parameters of `GET /audits/{id}`. */
export type GetAuditByIdParams = { fields?: string };
/** Query parameters of `GET /extensions`. */
export type GetExtensionsParams = {
  ext_name?: string;
  siteids?: string;
  ext_prefix?: string;
  version?: string;
  vUpdate?: 0 | 1;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};
/** Query parameters of `GET /feedbacks`. */
export type GetFeedbacksParams = { fields?: string };
/** Query parameters of `GET /logs`. */
export type GetLogsParams = {
  log_type?: LogType;
  log_entry?: string;
  from?: string;
  to?: string;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};
/** Query parameters of `GET /logs/export`. */
export type GetExportLogsParams = {
  format: "csv" | "pdf";
  site?: number;
  filter_type?: LogType;
  search?: string;
  startdate?: string;
  enddate?: string;
  limit?: number;
  startid?: number;
};
/** Query parameters of `GET /reports/sites/{id}`. */
export type GetSiteReportParams = {
  from?: string;
  to?: string;
  reports?: string;
  log_type?: SiteLogType;
  compare?: 0 | 1;
};
/** Query parameters of `GET /reports/tags/{id}`. */
export type GetTagReportParams = GetSiteReportParams;
/** Query parameters of `GET /sites`. */
export type GetSitesParams = {
  siteids?: string;
  name?: string;
  access_url?: string;
  j_version?: string;
  ip?: string;
  jUpdate?: 0 | 1;
  canUpdate?: 0 | 1;
  published?: 0 | 1;
  error?: string;
  nbUpdates?: string;
  up?: 0 | 1;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};
/** Query parameters of `GET /sites/{id}` and `GET /ssousers/{id}` and `GET /tags/{id}`. */
export type GetByIdParams = { fields?: string };
/** Query parameters of the paginated site collections. */
export type PagedParams = { fields?: string; limit?: number; limitstart?: number; order?: string };
/** Query parameters of `GET /sites/{id}/logs`. */
export type GetSiteLogsParams = {
  log_entry?: string;
  log_type?: SiteLogType;
  from?: string;
  to?: string;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};
/** Query parameters of `GET /sites/{id}/tags`. */
export type GetSiteTagsParams = {
  name?: string;
  type?: TagType;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};
/** Query parameters of `GET /tags`. */
export type GetTagsParams = {
  name?: string;
  type?: TagType;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};
/** Query parameters of `GET /tags/{id}/sites`. */
export type GetSitesByTagsParams = {
  name?: string;
  access_url?: string;
  j_version?: string;
  ip?: string;
  jUpdate?: 0 | 1;
  published?: 0 | 1;
  error?: string;
  nbUpdates?: string;
  up?: 0 | 1;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Absolute URLs, authority-relative paths and backslashes are SSRF vectors. */
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

function stripTrailingSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, responseType: "json" | "text"): unknown {
  if (responseType === "text") {
    return text;
  }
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

interface CallOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  contentType?: string;
  accept?: string;
  responseType?: "json" | "text";
  signal?: AbortSignal;
}

/**
 * Typed client for the watchful.li REST API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.WATCHFUL_API_KEY });
 * const sites = await client.getSites({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly refreshFn: (() => Promise<string> | string) | undefined;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<void> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = stripTrailingSlash(options.baseUrl ?? DEFAULT_BASE_URL);
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.refreshFn = options.refreshAccessToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects absolute URLs, protocol-relative paths, embedded credentials,
   * non-HTTP(S) schemes and any path parameter carrying traversal sequences.
   */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string | number>,
    query?: Record<string, QueryValue>
  ): URL {
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (resolved.startsWith("//") || ABSOLUTE_URL.test(resolved) || resolved.includes("\\")) {
      throw new Error("Absolute URL not allowed in path (SSRF blocked)");
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${base.pathname}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not contain credentials");
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(sanitizeQuery(query ?? {}))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /audits` - get a list of audits. */
  getAudits(params: GetAuditsParams = {}, options: RequestOptions = {}): Promise<Audit[]> {
    return this.call<Audit[]>("GET", "/audits", { query: params, signal: options.signal });
  }

  /** `GET /audits/metadata` - get the list of fields. */
  getFieldsAudits(options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/audits/metadata", { signal: options.signal });
  }

  /** `DELETE /audits/{id}` - delete a specific audit. */
  deleteAuditById(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("DELETE", "/audits/{id}", { pathParams: { id }, signal: options.signal });
  }

  /** `GET /audits/{id}` - find audit by ID. */
  getAuditById(id: number, params: GetAuditByIdParams = {}, options: RequestOptions = {}): Promise<Audit> {
    return this.call<Audit>("GET", "/audits/{id}", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /extensions` - get a list of extensions. */
  getExtensions(params: GetExtensionsParams = {}, options: RequestOptions = {}): Promise<Extension[]> {
    return this.call<Extension[]>("GET", "/extensions", { query: params, signal: options.signal });
  }

  /** `GET /extensions/metadata` - get the list of fields. */
  getFieldsExtensions(options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/extensions/metadata", { signal: options.signal });
  }

  /** `POST /extensions/{id}/ignore` - set 'ignore updates' for a given extension. */
  ignoreExtensionUpdate(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("POST", "/extensions/{id}/ignore", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `POST /extensions/{id}/unignore` - remove 'ignore updates' for a given extension. */
  unignoreExtensionUpdate(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("POST", "/extensions/{id}/unignore", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `POST /extensions/{id}/update` - update the extension on the remote site. */
  updateExtension(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("POST", "/extensions/{id}/update", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /feedbacks` - get feedbacks. */
  getFeedbacks(params: GetFeedbacksParams = {}, options: RequestOptions = {}): Promise<Feedback[]> {
    return this.call<Feedback[]>("GET", "/feedbacks", { query: params, signal: options.signal });
  }

  /** `POST /feedbacks` - create a feedback. */
  createFeedbacks(body: Feedback, options: RequestOptions = {}): Promise<Audit> {
    return this.call<Audit>("POST", "/feedbacks", { body, signal: options.signal });
  }

  /** `GET /feedbacks/metadata` - get the list of fields. */
  getFieldsFeedbacks(options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/feedbacks/metadata", { signal: options.signal });
  }

  /** `GET /logs` - get a list of logs. */
  getLogs(params: GetLogsParams = {}, options: RequestOptions = {}): Promise<Log[]> {
    return this.call<Log[]>("GET", "/logs", { query: params, signal: options.signal });
  }

  /** `GET /logs/export` - get a CSV or PDF file containing the list of logs. */
  getExportLogs(params: GetExportLogsParams, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/logs/export", {
      query: params,
      responseType: "text",
      signal: options.signal,
    });
  }

  /** `GET /logs/metadata` - get the list of fields. */
  getFieldsLogs(options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/logs/metadata", { signal: options.signal });
  }

  /** `GET /logs/types` - get the list of log types. */
  getTypesLogs(options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/logs/types", { signal: options.signal });
  }

  /** `DELETE /logs/{id}` - delete a specific log. */
  deleteLogById(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("DELETE", "/logs/{id}", { pathParams: { id }, signal: options.signal });
  }

  /** `POST /packages` - upload a package. */
  postPackages(body?: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.call<unknown>("POST", "/packages", { body, signal: options.signal });
  }

  /** `GET /reports/sites/{id}` - returns a PDF report for a specific site. */
  getSiteReport(id: number, params: GetSiteReportParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/reports/sites/{id}", {
      pathParams: { id },
      query: params,
      accept: "application/pdf",
      responseType: "text",
      signal: options.signal,
    });
  }

  /** `GET /reports/tags/{id}` - returns a PDF report for a specific tag. */
  getTagReport(id: number, params: GetTagReportParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/reports/tags/{id}", {
      pathParams: { id },
      query: params,
      accept: "application/pdf",
      responseType: "text",
      signal: options.signal,
    });
  }

  /** `GET /sites` - get a list of sites. */
  getSites(params: GetSitesParams = {}, options: RequestOptions = {}): Promise<Site[]> {
    return this.call<Site[]>("GET", "/sites", { query: params, signal: options.signal });
  }

  /** `POST /sites` - create a site. */
  createSite(body: PostSite, options: RequestOptions = {}): Promise<Site> {
    return this.call<Site>("POST", "/sites", { body, signal: options.signal });
  }

  /** `GET /sites/metadata` - get the list of fields. */
  getFieldsSites(options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/sites/metadata", { signal: options.signal });
  }

  /** `DELETE /sites/{id}` - delete a specific site. */
  deleteSiteById(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("DELETE", "/sites/{id}", { pathParams: { id }, signal: options.signal });
  }

  /** `GET /sites/{id}` - find a site by ID. */
  getSiteById(id: number, params: GetByIdParams = {}, options: RequestOptions = {}): Promise<Site> {
    return this.call<Site>("GET", "/sites/{id}", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `PUT /sites/{id}` - update a site. */
  updateSite(id: number, body: PostSite, options: RequestOptions = {}): Promise<Site> {
    return this.call<Site>("PUT", "/sites/{id}", { pathParams: { id }, body, signal: options.signal });
  }

  /** `GET /sites/{id}/audits` - return audits for a specific website. */
  getSiteAudits(id: number, params: PagedParams = {}, options: RequestOptions = {}): Promise<Audits> {
    return this.call<Audits>("GET", "/sites/{id}/audits", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/audits` - create an audit for the site. */
  createAudits(id: number, options: RequestOptions = {}): Promise<Audit> {
    return this.call<Audit>("POST", "/sites/{id}/audits", { pathParams: { id }, signal: options.signal });
  }

  /** `POST /sites/{id}/backupnow` - add the site to the backup queue. */
  addSiteToBackupQueue(id: number, options: RequestOptions = {}): Promise<Site> {
    return this.call<Site>("POST", "/sites/{id}/backupnow", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/backupprofiles` - return backup profile. */
  getBackupProfiles(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.call<unknown>("GET", "/sites/{id}/backupprofiles", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/backups` - list of latest backups. */
  getListBackups(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.call<unknown>("GET", "/sites/{id}/backups", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/backupstart` - start a remote backup for the site. */
  startSiteBackup(id: number, options: RequestOptions = {}): Promise<Site> {
    return this.call<Site>("POST", "/sites/{id}/backupstart", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/backupstep` - step (continue) a remote backup for the site. */
  stepSiteBackup(id: number, options: RequestOptions = {}): Promise<Site> {
    return this.call<Site>("POST", "/sites/{id}/backupstep", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/extensions` - get extensions for a site. */
  getSiteExtensions(id: number, params: PagedParams = {}, options: RequestOptions = {}): Promise<Extension[]> {
    return this.call<Extension[]>("GET", "/sites/{id}/extensions", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/extensions` - install an extension on a site. */
  installExtension(id: number, url: string, options: RequestOptions = {}): Promise<unknown> {
    return this.call<unknown>("POST", "/sites/{id}/extensions", {
      pathParams: { id },
      query: { url },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/logs` - return logs for a specific website. */
  getSiteLogs(id: number, params: GetSiteLogsParams = {}, options: RequestOptions = {}): Promise<Log[]> {
    return this.call<Log[]>("GET", "/sites/{id}/logs", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/logs` - create a custom log for a specific website. */
  createLog(id: number, body: PostLog, options: RequestOptions = {}): Promise<Log> {
    return this.call<Log>("POST", "/sites/{id}/logs", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /sites/{id}/monitor` - delete the uptime monitor. */
  deleteMonitor(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.call<unknown>("DELETE", "/sites/{id}/monitor", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/monitor` - create the uptime monitor. */
  postMonitor(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.call<unknown>("POST", "/sites/{id}/monitor", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/scanner` - scan the site for malware. */
  scanner(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/sites/{id}/scanner", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/seo` - SEO analyse for a page. */
  seoAnalyze(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/sites/{id}/seo", { pathParams: { id }, signal: options.signal });
  }

  /** `GET /sites/{id}/tags` - return tags for a specific website. */
  getSiteTags(id: number, params: GetSiteTagsParams = {}, options: RequestOptions = {}): Promise<Tag[]> {
    return this.call<Tag[]>("GET", "/sites/{id}/tags", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/tags` - add tags for a specific website. */
  postTags(id: number, body: Tag, options: RequestOptions = {}): Promise<Site> {
    return this.call<Site>("POST", "/sites/{id}/tags", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** `POST /sites/{id}/updatejoomla` - update Joomla core on the remote site. */
  updateJoomla(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("POST", "/sites/{id}/updatejoomla", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/uptime` - return uptime data. */
  getUptime(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.call<unknown>("GET", "/sites/{id}/uptime", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/validate` - validate the site, return the new logs. */
  validateSite(id: number, options: RequestOptions = {}): Promise<Log> {
    return this.call<Log>("GET", "/sites/{id}/validate", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /sites/{id}/validatedebug` - validate the site, return the debug information. */
  validateDebugSite(id: number, options: RequestOptions = {}): Promise<Log> {
    return this.call<Log>("GET", "/sites/{id}/validatedebug", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /ssousers` - get a list of SSO users. */
  getSsoUsers(options: RequestOptions = {}): Promise<SsoUsers[]> {
    return this.call<SsoUsers[]>("GET", "/ssousers", { signal: options.signal });
  }

  /** `POST /ssousers` - create a SSO user. */
  createSsoUsers(body: SsoUsers, options: RequestOptions = {}): Promise<SsoUsers> {
    return this.call<SsoUsers>("POST", "/ssousers", { body, signal: options.signal });
  }

  /** `DELETE /ssousers/{id}` - delete a specific SSO user. */
  deleteSsoUserById(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("DELETE", "/ssousers/{id}", { pathParams: { id }, signal: options.signal });
  }

  /** `GET /ssousers/{id}` - find a SSO user by ID. */
  getSsoUsersById(id: number, params: GetByIdParams = {}, options: RequestOptions = {}): Promise<SsoUsers> {
    return this.call<SsoUsers>("GET", "/ssousers/{id}", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `PUT /ssousers/{id}` - update a SSO user. */
  updateSsoUsers(id: number, body: SsoUsers, options: RequestOptions = {}): Promise<SsoUsers> {
    return this.call<SsoUsers>("PUT", "/ssousers/{id}", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** `GET /tags` - get a list of tags. */
  getTags(params: GetTagsParams = {}, options: RequestOptions = {}): Promise<Tag[]> {
    return this.call<Tag[]>("GET", "/tags", { query: params, signal: options.signal });
  }

  /** `POST /tags` - create a tag. */
  createTags(body: Tag, options: RequestOptions = {}): Promise<Tag> {
    return this.call<Tag>("POST", "/tags", { body, signal: options.signal });
  }

  /** `GET /tags/metadata` - get the list of fields. */
  getFieldsTags(options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", "/tags/metadata", { signal: options.signal });
  }

  /** `DELETE /tags/{id}` - delete a specific tag. */
  deleteTagById(id: number, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("DELETE", "/tags/{id}", { pathParams: { id }, signal: options.signal });
  }

  /** `GET /tags/{id}` - find a tag by ID. */
  getTagById(id: number, params: GetByIdParams = {}, options: RequestOptions = {}): Promise<Tag> {
    return this.call<Tag>("GET", "/tags/{id}", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** `PUT /tags/{id}` - update a tag. */
  updateTag(id: number, body: Tag, options: RequestOptions = {}): Promise<Tag> {
    return this.call<Tag>("PUT", "/tags/{id}", { pathParams: { id }, body, signal: options.signal });
  }

  /** `GET /tags/{id}/sites` - find sites by tag ID. */
  getSitesByTags(id: number, params: GetSitesByTagsParams = {}, options: RequestOptions = {}): Promise<Site[]> {
    return this.call<Site[]>("GET", "/tags/{id}/sites", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** Mask every credential this client knows about inside a message. */
  private redact(message: string): string {
    const secrets: (string | undefined)[] = [this.accessToken, ...Object.values(this.headers)];
    return scrubSecrets(redactSecrets(message, secrets));
  }

  /**
   * Single-flight credential refresh: concurrent 401s share one refresh call
   * and every waiter observes the new token.
   */
  private async refreshAccessToken(): Promise<void> {
    const refresh = this.refreshFn;
    if (refresh === undefined) {
      return;
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = (async (): Promise<void> => {
        try {
          const next = await refresh();
          this.accessToken = next;
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    await this.refreshPromise;
  }

  private async call<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          assertSafeHeader("Authorization", `Bearer ${this.accessToken}`);
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        const accept = options.accept ?? "application/json";
        assertSafeHeader("Accept", accept);
        headers.set("Accept", accept);

        let bodyText: string | undefined;
        if (options.body !== undefined) {
          const contentType = options.contentType ?? "application/json";
          assertSafeHeader("Content-Type", contentType);
          headers.set("Content-Type", contentType);
          assertSafePayload(options.body);
          bodyText = typeof options.body === "string" ? options.body : JSON.stringify(sanitizeJson(options.body));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, options.responseType ?? "json");

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refreshFn !== undefined && !refreshed) {
          refreshed = true;
          await this.refreshAccessToken();
          attempt -= 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${pathTemplate}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const message = this.redact(error instanceof Error ? error.message : String(error));
        lastError = new Error(message);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
