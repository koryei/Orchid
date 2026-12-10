/**
 * Zero-dependency TypeScript SDK for the Container Analysis API
 * (`apisguru-apis-googleapis.com-containeranalysis-v1beta1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "containeranalysis.projects.occurrences.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "containeranalysis.projects.occurrences.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "containeranalysis.projects.occurrences.patch" },
  { method: "GET", path: "/v1beta1/{name}/notes", operationId: "containeranalysis.projects.occurrences.getNotes" },
  { method: "GET", path: "/v1beta1/{name}/occurrences", operationId: "containeranalysis.projects.notes.occurrences.list" },
  { method: "POST", path: "/v1beta1/{name}:exportSBOM", operationId: "containeranalysis.projects.resources.exportSBOM" },
  {
    method: "POST",
    path: "/v1beta1/{name}:generatePackagesSummary",
    operationId: "containeranalysis.projects.resources.generatePackagesSummary",
  },
  { method: "GET", path: "/v1beta1/{parent}/notes", operationId: "containeranalysis.projects.notes.list" },
  { method: "POST", path: "/v1beta1/{parent}/notes", operationId: "containeranalysis.projects.notes.create" },
  {
    method: "POST",
    path: "/v1beta1/{parent}/notes:batchCreate",
    operationId: "containeranalysis.projects.notes.batchCreate",
  },
  { method: "GET", path: "/v1beta1/{parent}/occurrences", operationId: "containeranalysis.projects.occurrences.list" },
  { method: "POST", path: "/v1beta1/{parent}/occurrences", operationId: "containeranalysis.projects.occurrences.create" },
  {
    method: "POST",
    path: "/v1beta1/{parent}/occurrences:batchCreate",
    operationId: "containeranalysis.projects.occurrences.batchCreate",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/occurrences:vulnerabilitySummary",
    operationId: "containeranalysis.projects.occurrences.getVulnerabilitySummary",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "containeranalysis.projects.occurrences.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "containeranalysis.projects.occurrences.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "containeranalysis.projects.occurrences.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value the Container Analysis API may return. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Loose JSON document shape returned by the Container Analysis API. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Request body accepted by write operations. */
export type JsonBody = Record<string, unknown>;

/** Path parameter values used to expand an OpenAPI path template. */
export type PathParams = Record<string, string>;

/** Common Google API system parameters supported on every operation. */
export interface SystemParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: string | undefined;
  /** OAuth access token query parameter. */
  accessToken?: string | undefined;
  /** Data format for the response: json, media or proto. */
  alt?: string | undefined;
  /** JSONP callback name. */
  callback?: string | undefined;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string | undefined;
  /** API key identifying the project for quota and billing. */
  key?: string | undefined;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string | undefined;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean | undefined;
  /** Quota bucket for server-side applications. */
  quotaUser?: string | undefined;
  /** Upload protocol for media requests. */
  uploadProtocol?: string | undefined;
  /** Legacy upload protocol for media requests. */
  uploadType?: string | undefined;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer access token sent as the `Authorization` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Google API system parameters appended to the query string. */
  system?: SystemParams;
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

const DEFAULT_BASE_URL = "https://containeranalysis.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function encodePathValue(value: string): string {
  const normalized = value.replace(/^\/+/, "");
  if (normalized.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  const segments = normalized.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Path parameter must not contain traversal segments");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function toQuery(system: SystemParams | undefined): Record<string, QueryValue> {
  if (!system) {
    return {};
  }
  return {
    "$.xgafv": system.xgafv,
    access_token: system.accessToken,
    alt: system.alt,
    callback: system.callback,
    fields: system.fields,
    key: system.key,
    oauth_token: system.oauthToken,
    prettyPrint: system.prettyPrint,
    quotaUser: system.quotaUser,
    upload_protocol: system.uploadProtocol,
    uploadType: system.uploadType,
  };
}

/**
 * Typed client for the Container Analysis API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const notes = await client.projectsNotesList("projects/demo", { pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a templated OpenAPI path, e.g. `/v1beta1/{name}/notes`. */
  buildPath(template: string, params: PathParams = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** DELETE /v1beta1/{name} — deletes the specified occurrence. */
  async projectsOccurrencesDelete(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1beta1/{name}", { name }, undefined, options);
  }

  /** GET /v1beta1/{name} — gets the specified occurrence. */
  async projectsOccurrencesGet(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1beta1/{name}", { name }, undefined, options);
  }

  /** PATCH /v1beta1/{name} — updates the specified occurrence. */
  async projectsOccurrencesPatch(
    name: string,
    body: JsonBody,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1beta1/{name}", { name }, { updateMask: params.updateMask }, options, body);
  }

  /** GET /v1beta1/{name}/notes — gets the note attached to the occurrence. */
  async projectsOccurrencesGetNotes(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1beta1/{name}/notes", { name }, undefined, options);
  }

  /** GET /v1beta1/{name}/occurrences — lists occurrences referencing a note. */
  async projectsNotesOccurrencesList(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1beta1/{name}/occurrences",
      { name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      options
    );
  }

  /** POST /v1beta1/{name}:exportSBOM — generates an SBOM for the resource. */
  async projectsResourcesExportSBOM(name: string, body: JsonBody = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta1/{name}:exportSBOM", { name }, undefined, options, body);
  }

  /** POST /v1beta1/{name}:generatePackagesSummary — summarizes packages of a resource. */
  async projectsResourcesGeneratePackagesSummary(
    name: string,
    body: JsonBody = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{name}:generatePackagesSummary",
      { name },
      undefined,
      options,
      body
    );
  }

  /** GET /v1beta1/{parent}/notes — lists notes for a project. */
  async projectsNotesList(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1beta1/{parent}/notes",
      { parent },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      options
    );
  }

  /** POST /v1beta1/{parent}/notes — creates a new note. */
  async projectsNotesCreate(
    parent: string,
    body: JsonBody,
    params: { noteId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta1/{parent}/notes", { parent }, { noteId: params.noteId }, options, body);
  }

  /** POST /v1beta1/{parent}/notes:batchCreate — creates notes in batch. */
  async projectsNotesBatchCreate(parent: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta1/{parent}/notes:batchCreate", { parent }, undefined, options, body);
  }

  /** GET /v1beta1/{parent}/occurrences — lists occurrences for a project. */
  async projectsOccurrencesList(
    parent: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1beta1/{parent}/occurrences",
      { parent },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      options
    );
  }

  /** POST /v1beta1/{parent}/occurrences — creates a new occurrence. */
  async projectsOccurrencesCreate(parent: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta1/{parent}/occurrences", { parent }, undefined, options, body);
  }

  /** POST /v1beta1/{parent}/occurrences:batchCreate — creates occurrences in batch. */
  async projectsOccurrencesBatchCreate(parent: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{parent}/occurrences:batchCreate",
      { parent },
      undefined,
      options,
      body
    );
  }

  /** GET /v1beta1/{parent}/occurrences:vulnerabilitySummary — severity summary. */
  async projectsOccurrencesGetVulnerabilitySummary(
    parent: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1beta1/{parent}/occurrences:vulnerabilitySummary",
      { parent },
      { filter: params.filter },
      options
    );
  }

  /** POST /v1beta1/{resource}:getIamPolicy — reads an IAM policy. */
  async projectsOccurrencesGetIamPolicy(resource: string, body: JsonBody = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta1/{resource}:getIamPolicy", { resource }, undefined, options, body);
  }

  /** POST /v1beta1/{resource}:setIamPolicy — writes an IAM policy. */
  async projectsOccurrencesSetIamPolicy(resource: string, body: JsonBody = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, undefined, options, body);
  }

  /** POST /v1beta1/{resource}:testIamPermissions — checks caller permissions. */
  async projectsOccurrencesTestIamPermissions(
    resource: string,
    body: JsonBody = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{resource}:testIamPermissions",
      { resource },
      undefined,
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: JsonBody
  ): Promise<T> {
    const path = this.buildPath(template, pathParams);
    const merged: Record<string, QueryValue> = { ...toQuery(options.system) };
    if (this.apiKey !== undefined) {
      merged.key = this.apiKey;
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      merged[key] = value;
    }
    const url = this.buildUrl(path, merged);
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
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
