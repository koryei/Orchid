/**
 * Zero-dependency TypeScript SDK for the Google Cloud Sensitive Data
 * Protection (DLP) v2 REST API.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`,
 * `AbortController`), so it runs unchanged in browsers, Bun, Deno and
 * Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

/** Google API system parameters accepted by every endpoint. */
export interface SystemParams {
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadType?: string;
  readonly upload_protocol?: string;
  readonly xgafv?: "1" | "2";
}

export interface ListInfoTypesQuery extends SystemParams {
  readonly filter?: string;
  readonly languageCode?: string;
  readonly locationId?: string;
  readonly parent?: string;
}

export interface LocationInfoTypesQuery extends SystemParams {
  readonly filter?: string;
  readonly languageCode?: string;
  readonly locationId?: string;
}

export interface PageQuery extends SystemParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly orderBy?: string;
}

export interface ColumnDataProfileQuery extends PageQuery {
  readonly filter?: string;
}

export interface ProjectDataProfileQuery extends PageQuery {
  readonly filter?: string;
}

export interface TableDataProfileQuery extends PageQuery {
  readonly filter?: string;
}

export interface TemplateQuery extends PageQuery {
  readonly locationId?: string;
}

export interface StoredInfoTypeQuery extends TemplateQuery {
  readonly orderBy?: string;
}

export interface DlpJobQuery extends PageQuery {
  readonly filter?: string;
  readonly locationId?: string;
  readonly type?: "DLP_JOB_TYPE_UNSPECIFIED" | "INSPECT_JOB" | "RISK_ANALYSIS_JOB";
}

export interface JobTriggerQuery extends PageQuery {
  readonly filter?: string;
  readonly locationId?: string;
  readonly type?: "DLP_JOB_TYPE_UNSPECIFIED" | "INSPECT_JOB" | "RISK_ANALYSIS_JOB";
}

export interface DiscoveryConfigQuery extends PageQuery {
  readonly orderBy?: string;
}

export interface PatchStoredInfoTypeBody {
  readonly config?: Json;
  readonly updateMask?: string;
}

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

const DEFAULT_BASE_URL = "https://dlp.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

/**
 * Encodes a resource path parameter. Google resource names legitimately
 * contain `/` separators, so each segment is encoded individually, while
 * empty values, dot segments, backslashes and control characters are rejected
 * so callers cannot traverse or escape the configured origin or inject
 * headers.
 */
export function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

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
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Every `(METHOD, path)` pair declared by the DLP v2 OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/infoTypes", operationId: "dlp.infoTypes.list" },
  { method: "DELETE", path: "/v2/{name}", operationId: "dlp.projects.storedInfoTypes.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "dlp.projects.storedInfoTypes.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "dlp.projects.storedInfoTypes.patch" },
  { method: "POST", path: "/v2/{name}:activate", operationId: "dlp.projects.locations.jobTriggers.activate" },
  { method: "POST", path: "/v2/{name}:cancel", operationId: "dlp.projects.locations.dlpJobs.cancel" },
  { method: "POST", path: "/v2/{name}:finish", operationId: "dlp.projects.locations.dlpJobs.finish" },
  { method: "POST", path: "/v2/{name}:hybridInspect", operationId: "dlp.projects.locations.jobTriggers.hybridInspect" },
  { method: "GET", path: "/v2/{parent}/columnDataProfiles", operationId: "dlp.projects.locations.columnDataProfiles.list" },
  { method: "POST", path: "/v2/{parent}/content:deidentify", operationId: "dlp.projects.locations.content.deidentify" },
  { method: "POST", path: "/v2/{parent}/content:inspect", operationId: "dlp.projects.locations.content.inspect" },
  { method: "POST", path: "/v2/{parent}/content:reidentify", operationId: "dlp.projects.locations.content.reidentify" },
  { method: "GET", path: "/v2/{parent}/deidentifyTemplates", operationId: "dlp.projects.locations.deidentifyTemplates.list" },
  { method: "POST", path: "/v2/{parent}/deidentifyTemplates", operationId: "dlp.projects.locations.deidentifyTemplates.create" },
  { method: "GET", path: "/v2/{parent}/discoveryConfigs", operationId: "dlp.projects.locations.discoveryConfigs.list" },
  { method: "POST", path: "/v2/{parent}/discoveryConfigs", operationId: "dlp.projects.locations.discoveryConfigs.create" },
  { method: "GET", path: "/v2/{parent}/dlpJobs", operationId: "dlp.projects.locations.dlpJobs.list" },
  { method: "POST", path: "/v2/{parent}/dlpJobs", operationId: "dlp.projects.locations.dlpJobs.create" },
  { method: "POST", path: "/v2/{parent}/image:redact", operationId: "dlp.projects.locations.image.redact" },
  { method: "GET", path: "/v2/{parent}/infoTypes", operationId: "dlp.locations.infoTypes.list" },
  { method: "GET", path: "/v2/{parent}/inspectTemplates", operationId: "dlp.projects.locations.inspectTemplates.list" },
  { method: "POST", path: "/v2/{parent}/inspectTemplates", operationId: "dlp.projects.locations.inspectTemplates.create" },
  { method: "GET", path: "/v2/{parent}/jobTriggers", operationId: "dlp.projects.locations.jobTriggers.list" },
  { method: "POST", path: "/v2/{parent}/jobTriggers", operationId: "dlp.projects.locations.jobTriggers.create" },
  { method: "GET", path: "/v2/{parent}/projectDataProfiles", operationId: "dlp.projects.locations.projectDataProfiles.list" },
  { method: "GET", path: "/v2/{parent}/storedInfoTypes", operationId: "dlp.projects.storedInfoTypes.list" },
  { method: "POST", path: "/v2/{parent}/storedInfoTypes", operationId: "dlp.projects.storedInfoTypes.create" },
  { method: "GET", path: "/v2/{parent}/tableDataProfiles", operationId: "dlp.projects.locations.tableDataProfiles.list" },
];

function toQuery(params?: object): QueryParams | undefined {
  if (!params) return undefined;
  const query: { [key: string]: QueryValue } = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key === "xgafv" ? "$.xgafv" : key] = value;
    }
  }
  return query;
}

export class DlpClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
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
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`DLP request failed with status ${response.status}`, response.status, parseBody(text));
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

  private call<T = Json>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    params?: object,
    body?: unknown
  ): Promise<T> {
    return this.send(method, pathTemplate, pathParams, { query: toQuery(params), body }) as Promise<T>;
  }

  /** GET /v2/infoTypes */
  listInfoTypes(params?: ListInfoTypesQuery): Promise<Json> {
    return this.call("GET", "/v2/infoTypes", undefined, params);
  }

  /** DELETE /v2/{name} */
  deleteStoredInfoType(name: string, params?: SystemParams): Promise<Json> {
    return this.call("DELETE", "/v2/{name}", { name }, params);
  }

  /** GET /v2/{name} */
  getStoredInfoType(name: string, params?: SystemParams): Promise<Json> {
    return this.call("GET", "/v2/{name}", { name }, params);
  }

  /** PATCH /v2/{name} */
  patchStoredInfoType(name: string, body?: PatchStoredInfoTypeBody, params?: SystemParams): Promise<Json> {
    return this.call("PATCH", "/v2/{name}", { name }, params, body);
  }

  /** POST /v2/{name}:activate */
  activateJobTrigger(name: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{name}:activate", { name }, params, body);
  }

  /** POST /v2/{name}:cancel */
  cancelDlpJob(name: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{name}:cancel", { name }, params, body);
  }

  /** POST /v2/{name}:finish */
  finishDlpJob(name: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{name}:finish", { name }, params, body);
  }

  /** POST /v2/{name}:hybridInspect */
  hybridInspectJobTrigger(name: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{name}:hybridInspect", { name }, params, body);
  }

  /** GET /v2/{parent}/columnDataProfiles */
  listColumnDataProfiles(parent: string, params?: ColumnDataProfileQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/columnDataProfiles", { parent }, params);
  }

  /** POST /v2/{parent}/content:deidentify */
  deidentifyContent(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/content:deidentify", { parent }, params, body);
  }

  /** POST /v2/{parent}/content:inspect */
  inspectContent(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/content:inspect", { parent }, params, body);
  }

  /** POST /v2/{parent}/content:reidentify */
  reidentifyContent(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/content:reidentify", { parent }, params, body);
  }

  /** GET /v2/{parent}/deidentifyTemplates */
  listDeidentifyTemplates(parent: string, params?: TemplateQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/deidentifyTemplates", { parent }, params);
  }

  /** POST /v2/{parent}/deidentifyTemplates */
  createDeidentifyTemplate(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/deidentifyTemplates", { parent }, params, body);
  }

  /** GET /v2/{parent}/discoveryConfigs */
  listDiscoveryConfigs(parent: string, params?: DiscoveryConfigQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/discoveryConfigs", { parent }, params);
  }

  /** POST /v2/{parent}/discoveryConfigs */
  createDiscoveryConfig(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/discoveryConfigs", { parent }, params, body);
  }

  /** GET /v2/{parent}/dlpJobs */
  listDlpJobs(parent: string, params?: DlpJobQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/dlpJobs", { parent }, params);
  }

  /** POST /v2/{parent}/dlpJobs */
  createDlpJob(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/dlpJobs", { parent }, params, body);
  }

  /** POST /v2/{parent}/image:redact */
  redactImage(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/image:redact", { parent }, params, body);
  }

  /** GET /v2/{parent}/infoTypes */
  listLocationInfoTypes(parent: string, params?: LocationInfoTypesQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/infoTypes", { parent }, params);
  }

  /** GET /v2/{parent}/inspectTemplates */
  listInspectTemplates(parent: string, params?: TemplateQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/inspectTemplates", { parent }, params);
  }

  /** POST /v2/{parent}/inspectTemplates */
  createInspectTemplate(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/inspectTemplates", { parent }, params, body);
  }

  /** GET /v2/{parent}/jobTriggers */
  listJobTriggers(parent: string, params?: JobTriggerQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/jobTriggers", { parent }, params);
  }

  /** POST /v2/{parent}/jobTriggers */
  createJobTrigger(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/jobTriggers", { parent }, params, body);
  }

  /** GET /v2/{parent}/projectDataProfiles */
  listProjectDataProfiles(parent: string, params?: ProjectDataProfileQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/projectDataProfiles", { parent }, params);
  }

  /** GET /v2/{parent}/storedInfoTypes */
  listStoredInfoTypes(parent: string, params?: StoredInfoTypeQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/storedInfoTypes", { parent }, params);
  }

  /** POST /v2/{parent}/storedInfoTypes */
  createStoredInfoType(parent: string, body?: Json, params?: SystemParams): Promise<Json> {
    return this.call("POST", "/v2/{parent}/storedInfoTypes", { parent }, params, body);
  }

  /** GET /v2/{parent}/tableDataProfiles */
  listTableDataProfiles(parent: string, params?: TableDataProfileQuery): Promise<Json> {
    return this.call("GET", "/v2/{parent}/tableDataProfiles", { parent }, params);
  }
}

export function createClient(config: ClientConfig = {}): DlpClient {
  return new DlpClient(config);
}
