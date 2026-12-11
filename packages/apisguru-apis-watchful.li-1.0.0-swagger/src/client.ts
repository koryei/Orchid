import {
  assertSafeHeader,
  redactSecrets,
  sanitizeJson,
  sanitizePathParam,
  sanitizeQuery,
  scrubSecrets,
} from "./security.js";
import { retryDelay } from "./retry.js";

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Route tuple: HTTP method, path template, then the argument/response flags:
 * `i` id path parameter, `q` query object, `b` body, `t` text, `p` PDF. */
type Route = readonly [method: string, path: string, flags: string];

/**
 * Compact route table: the single source of truth for the endpoint manifest
 * and the client method implementations.
 */
const R = {
  getAudits: ["GET", "/audits", "q"],
  getFieldsAudits: ["GET", "/audits/metadata", ""],
  deleteAuditById: ["DELETE", "/audits/{id}", "i"],
  getAuditById: ["GET", "/audits/{id}", "iq"],
  getExtensions: ["GET", "/extensions", "q"],
  getFieldsExtensions: ["GET", "/extensions/metadata", ""],
  ignoreExtensionUpdate: ["POST", "/extensions/{id}/ignore", "i"],
  unignoreExtensionUpdate: ["POST", "/extensions/{id}/unignore", "i"],
  updateExtension: ["POST", "/extensions/{id}/update", "i"],
  getFeedbacks: ["GET", "/feedbacks", "q"],
  createFeedbacks: ["POST", "/feedbacks", "b"],
  getFieldsFeedbacks: ["GET", "/feedbacks/metadata", ""],
  getLogs: ["GET", "/logs", "q"],
  getExportLogs: ["GET", "/logs/export", "qt"],
  getFieldsLogs: ["GET", "/logs/metadata", ""],
  getTypesLogs: ["GET", "/logs/types", ""],
  deleteLogById: ["DELETE", "/logs/{id}", "i"],
  postPackages: ["POST", "/packages", "b"],
  getSiteReport: ["GET", "/reports/sites/{id}", "iqpt"],
  getTagReport: ["GET", "/reports/tags/{id}", "iqpt"],
  getSites: ["GET", "/sites", "q"],
  createSite: ["POST", "/sites", "b"],
  getFieldsSites: ["GET", "/sites/metadata", ""],
  deleteSiteById: ["DELETE", "/sites/{id}", "i"],
  getSiteById: ["GET", "/sites/{id}", "iq"],
  updateSite: ["PUT", "/sites/{id}", "ib"],
  getSiteAudits: ["GET", "/sites/{id}/audits", "iq"],
  createAudits: ["POST", "/sites/{id}/audits", "i"],
  addSiteToBackupQueue: ["POST", "/sites/{id}/backupnow", "i"],
  getBackupProfiles: ["GET", "/sites/{id}/backupprofiles", "i"],
  getListBackups: ["GET", "/sites/{id}/backups", "i"],
  startSiteBackup: ["POST", "/sites/{id}/backupstart", "i"],
  stepSiteBackup: ["POST", "/sites/{id}/backupstep", "i"],
  getSiteExtensions: ["GET", "/sites/{id}/extensions", "iq"],
  installExtension: ["POST", "/sites/{id}/extensions", "iq"],
  getSiteLogs: ["GET", "/sites/{id}/logs", "iq"],
  CreateLog: ["POST", "/sites/{id}/logs", "ib"],
  deleteMonitor: ["DELETE", "/sites/{id}/monitor", "i"],
  postMonitor: ["POST", "/sites/{id}/monitor", "i"],
  scanner: ["GET", "/sites/{id}/scanner", "i"],
  seoAnalyze: ["GET", "/sites/{id}/seo", "i"],
  getSiteTags: ["GET", "/sites/{id}/tags", "iq"],
  postTags: ["POST", "/sites/{id}/tags", "ib"],
  updateJoomla: ["POST", "/sites/{id}/updatejoomla", "i"],
  getUptime: ["GET", "/sites/{id}/uptime", "i"],
  validateSite: ["GET", "/sites/{id}/validate", "i"],
  validateDebugSite: ["GET", "/sites/{id}/validatedebug", "i"],
  getSsoUsers: ["GET", "/ssousers", ""],
  CreateSsoUsers: ["POST", "/ssousers", "b"],
  deleteSsoUserById: ["DELETE", "/ssousers/{id}", "i"],
  getSsoUsersById: ["GET", "/ssousers/{id}", "iq"],
  UpdateSsoUsers: ["PUT", "/ssousers/{id}", "ib"],
  getTags: ["GET", "/tags", "q"],
  CreateTags: ["POST", "/tags", "b"],
  getFieldsTags: ["GET", "/tags/metadata", ""],
  deleteTagById: ["DELETE", "/tags/{id}", "i"],
  getTagById: ["GET", "/tags/{id}", "iq"],
  updateTag: ["PUT", "/tags/{id}", "ib"],
  getSitesByTags: ["GET", "/tags/{id}/sites", "iq"],
} as const satisfies Record<string, Route>;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(R).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

export const DEFAULT_BASE_URL = "https://watchful.li/api/v1";

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type QueryValue = string | number | boolean | null | undefined;

export type Audit = { id: number };
export type Audits = Audit[];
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
export type Feedback = { id: number };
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
export type PostLog = { log_date?: string; log_entry: string; log_level: number };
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
export type Tag = {
  id: number;
  name: string;
  nbSites?: number;
  type?: "default" | "success" | "warning" | "important" | "info" | "inverse";
};
export type TagType = "" | "default" | "success" | "warning" | "important" | "info" | "inverse";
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
export type SiteLogType = Exclude<LogType, "custom">;

export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  refreshAccessToken?: () => Promise<string> | string;
  fetch?: FetchLike;
}

export interface RequestOptions {
  signal?: AbortSignal;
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

export type GetAuditsParams = { limit?: number; limitstart?: number; order?: string };
export type GetAuditByIdParams = { fields?: string };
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
export type GetFeedbacksParams = { fields?: string };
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
export type GetSiteReportParams = {
  from?: string;
  to?: string;
  reports?: string;
  log_type?: SiteLogType;
  compare?: 0 | 1;
};
export type GetTagReportParams = GetSiteReportParams;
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
export type GetByIdParams = { fields?: string };
export type PagedParams = { fields?: string; limit?: number; limitstart?: number; order?: string };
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
export type GetSiteTagsParams = {
  name?: string;
  type?: TagType;
  fields?: string;
  limit?: number;
  limitstart?: number;
  order?: string;
};
export type GetTagsParams = GetSiteTagsParams;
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

const RETRYABLE = new Set([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

interface CallOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  accept?: string;
  responseType?: "json" | "text";
  signal?: AbortSignal;
}

function parseBody(text: string, ok: boolean, type: "json" | "text"): unknown {
  if (type === "text") return text;
  if (text === "") return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

export class OrchidClient {
  readonly baseUrl: string;
  private token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly refreshFn: (() => Promise<string> | string) | undefined;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<void> | null = null;

  declare getAudits: (p?: GetAuditsParams, o?: RequestOptions) => Promise<Audit[]>;
  declare getFieldsAudits: (o?: RequestOptions) => Promise<string>;
  declare deleteAuditById: (id: number, o?: RequestOptions) => Promise<string>;
  declare getAuditById: (id: number, p?: GetAuditByIdParams, o?: RequestOptions) => Promise<Audit>;
  declare getExtensions: (p?: GetExtensionsParams, o?: RequestOptions) => Promise<Extension[]>;
  declare getFieldsExtensions: (o?: RequestOptions) => Promise<string>;
  declare ignoreExtensionUpdate: (id: number, o?: RequestOptions) => Promise<string>;
  declare unignoreExtensionUpdate: (id: number, o?: RequestOptions) => Promise<string>;
  declare updateExtension: (id: number, o?: RequestOptions) => Promise<string>;
  declare getFeedbacks: (p?: GetFeedbacksParams, o?: RequestOptions) => Promise<Feedback[]>;
  declare createFeedbacks: (body: Feedback, o?: RequestOptions) => Promise<Audit>;
  declare getFieldsFeedbacks: (o?: RequestOptions) => Promise<string>;
  declare getLogs: (p?: GetLogsParams, o?: RequestOptions) => Promise<Log[]>;
  declare getExportLogs: (p: GetExportLogsParams, o?: RequestOptions) => Promise<string>;
  declare getFieldsLogs: (o?: RequestOptions) => Promise<string>;
  declare getTypesLogs: (o?: RequestOptions) => Promise<string>;
  declare deleteLogById: (id: number, o?: RequestOptions) => Promise<string>;
  declare postPackages: (body?: unknown, o?: RequestOptions) => Promise<unknown>;
  declare getSiteReport: (id: number, p?: GetSiteReportParams, o?: RequestOptions) => Promise<string>;
  declare getTagReport: (id: number, p?: GetTagReportParams, o?: RequestOptions) => Promise<string>;
  declare getSites: (p?: GetSitesParams, o?: RequestOptions) => Promise<Site[]>;
  declare createSite: (body: PostSite, o?: RequestOptions) => Promise<Site>;
  declare getFieldsSites: (o?: RequestOptions) => Promise<string>;
  declare deleteSiteById: (id: number, o?: RequestOptions) => Promise<string>;
  declare getSiteById: (id: number, p?: GetByIdParams, o?: RequestOptions) => Promise<Site>;
  declare updateSite: (id: number, body: PostSite, o?: RequestOptions) => Promise<Site>;
  declare getSiteAudits: (id: number, p?: PagedParams, o?: RequestOptions) => Promise<Audits>;
  declare createAudits: (id: number, o?: RequestOptions) => Promise<Audit>;
  declare addSiteToBackupQueue: (id: number, o?: RequestOptions) => Promise<Site>;
  declare getBackupProfiles: (id: number, o?: RequestOptions) => Promise<unknown>;
  declare getListBackups: (id: number, o?: RequestOptions) => Promise<unknown>;
  declare startSiteBackup: (id: number, o?: RequestOptions) => Promise<Site>;
  declare stepSiteBackup: (id: number, o?: RequestOptions) => Promise<Site>;
  declare getSiteExtensions: (id: number, p?: PagedParams, o?: RequestOptions) => Promise<Extension[]>;
  declare installExtension: (id: number, url: string, o?: RequestOptions) => Promise<unknown>;
  declare getSiteLogs: (id: number, p?: GetSiteLogsParams, o?: RequestOptions) => Promise<Log[]>;
  declare createLog: (id: number, body: PostLog, o?: RequestOptions) => Promise<Log>;
  declare deleteMonitor: (id: number, o?: RequestOptions) => Promise<unknown>;
  declare postMonitor: (id: number, o?: RequestOptions) => Promise<unknown>;
  declare scanner: (id: number, o?: RequestOptions) => Promise<string>;
  declare seoAnalyze: (id: number, o?: RequestOptions) => Promise<string>;
  declare getSiteTags: (id: number, p?: GetSiteTagsParams, o?: RequestOptions) => Promise<Tag[]>;
  declare postTags: (id: number, body: Tag, o?: RequestOptions) => Promise<Site>;
  declare updateJoomla: (id: number, o?: RequestOptions) => Promise<string>;
  declare getUptime: (id: number, o?: RequestOptions) => Promise<unknown>;
  declare validateSite: (id: number, o?: RequestOptions) => Promise<Log>;
  declare validateDebugSite: (id: number, o?: RequestOptions) => Promise<Log>;
  declare getSsoUsers: (o?: RequestOptions) => Promise<SsoUsers[]>;
  declare createSsoUsers: (body: SsoUsers, o?: RequestOptions) => Promise<SsoUsers>;
  declare deleteSsoUserById: (id: number, o?: RequestOptions) => Promise<string>;
  declare getSsoUsersById: (id: number, p?: GetByIdParams, o?: RequestOptions) => Promise<SsoUsers>;
  declare updateSsoUsers: (id: number, body: SsoUsers, o?: RequestOptions) => Promise<SsoUsers>;
  declare getTags: (p?: GetTagsParams, o?: RequestOptions) => Promise<Tag[]>;
  declare createTags: (body: Tag, o?: RequestOptions) => Promise<Tag>;
  declare getFieldsTags: (o?: RequestOptions) => Promise<string>;
  declare deleteTagById: (id: number, o?: RequestOptions) => Promise<string>;
  declare getTagById: (id: number, p?: GetByIdParams, o?: RequestOptions) => Promise<Tag>;
  declare updateTag: (id: number, body: Tag, o?: RequestOptions) => Promise<Tag>;
  declare getSitesByTags: (id: number, p?: GetSitesByTagsParams, o?: RequestOptions) => Promise<Site[]>;

  static {
    for (const [name, [method, path, flags]] of Object.entries(R) as [string, Route][]) {
      const fn = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
        return this.dispatch(method, path, flags, args);
      };
      const lower = name.charAt(0).toLowerCase() + name.slice(1);
      for (const key of lower === name ? [name] : [name, lower]) {
        Object.defineProperty(this.prototype, key, { value: fn });
      }
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs !== undefined && options.timeoutMs > 0 ? options.timeoutMs : 15_000;
    this.retries = Math.max(0, Math.trunc(options.maxRetries ?? 2));
    this.delay = Math.max(1, options.baseDelayMs ?? 50);
    this.refreshFn = options.refreshAccessToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  buildUrl(
    template: string,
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
      throw new Error("Base URL has credentials");
    }
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      return sanitizePathParam(value);
    });
    if (path.startsWith("//") || ABSOLUTE_URL.test(path) || path.includes("\\")) {
      throw new Error("SSRF blocked");
    }
    const url = new URL(`${base.origin}${base.pathname}${path.startsWith("/") ? path : `/${path}`}`);
    const safe = sanitizeQuery(query ?? {});
    for (const key of Object.keys(safe)) {
      const value = safe[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private dispatch(method: string, path: string, flags: string, args: unknown[]): Promise<unknown> {
    const slots = flags.replace(/[^iqb]/g, "").length;
    const options = (args.length > slots ? args[slots] : {}) as RequestOptions;
    const call: CallOptions = { signal: options.signal };
    let index = 0;
    for (const flag of flags) {
      if (flag === "i") call.pathParams = { id: args[index++] as number };
      else if (flag === "q") {
        const value = args[index++];
        call.query = (typeof value === "string" ? { url: value } : value) as
          | Record<string, QueryValue>
          | undefined;
      } else if (flag === "b") call.body = args[index++];
      else if (flag === "t") call.responseType = "text";
      else if (flag === "p") call.accept = "application/pdf";
    }
    return this.call(method, path, call);
  }

  private redact(message: string): string {
    return scrubSecrets(redactSecrets(message, [this.token, ...Object.values(this.headers)]));
  }

  private async refresh(): Promise<void> {
    const fn = this.refreshFn;
    if (fn === undefined) return;
    if (this.refreshPromise === null) {
      this.refreshPromise = (async (): Promise<void> => {
        try {
          this.token = await fn();
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    await this.refreshPromise;
  }

  private buildHeaders(o: CallOptions, body: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    if (this.token !== undefined && !headers.has("Authorization")) {
      const authorization = `Bearer ${this.token}`;
      assertSafeHeader("Authorization", authorization);
      headers.set("Authorization", authorization);
    }
    headers.set("Accept", o.accept ?? "application/json");
    if (body !== undefined) headers.set("Content-Type", "application/json");
    return headers;
  }

  private async call(method: string, template: string, o: CallOptions = {}): Promise<unknown> {
    const url = this.buildUrl(template, o.pathParams, o.query);
    const body =
      o.body === undefined
        ? undefined
        : typeof o.body === "string"
          ? o.body
          : JSON.stringify(sanitizeJson(o.body));
    let last: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      if (isAborted(o.signal)) {
        throw new Error(this.redact("Request aborted by caller"));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      o.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(o, body);
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, o.responseType ?? "json");

        if (response.ok) return parsed;
        if (response.status === 401 && this.refreshFn !== undefined && !refreshed) {
          refreshed = true;
          try {
            await this.refresh();
          } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            throw new ApiError(this.redact(`Token refresh failed: ${reason}`), 401, parsed);
          }
          attempt -= 1;
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          await sleep(retryDelay(attempt, this.delay, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${template}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        last = new Error(this.redact(error instanceof Error ? error.message : String(error)));
        if (attempt < this.retries && !isAborted(o.signal)) {
          await sleep(this.delay * (attempt + 1));
          continue;
        }
        throw last;
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (last instanceof Error) throw last;
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
