/**
 * Zero-dependency TypeScript SDK for the ReadMe API v2 (`dash.readme.io`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController` — no runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "getProject" },
  { method: "GET", path: "/api-specification", operationId: "getAPISpecification" },
  { method: "POST", path: "/api-specification", operationId: "uploadAPISpecification" },
  { method: "DELETE", path: "/api-specification/{id}", operationId: "deleteAPISpecification" },
  { method: "PUT", path: "/api-specification/{id}", operationId: "updateAPISpecification" },
  { method: "GET", path: "/categories/{slug}", operationId: "getCategory" },
  { method: "GET", path: "/categories/{slug}/docs", operationId: "getCategoryDocs" },
  { method: "GET", path: "/changelogs", operationId: "getChangelogs" },
  { method: "POST", path: "/changelogs", operationId: "createChangelog" },
  { method: "DELETE", path: "/changelogs/{slug}", operationId: "deleteChangelog" },
  { method: "GET", path: "/changelogs/{slug}", operationId: "getChangelog" },
  { method: "PUT", path: "/changelogs/{slug}", operationId: "updateChangelog" },
  { method: "GET", path: "/custompages", operationId: "getCustomPages" },
  { method: "POST", path: "/custompages", operationId: "createCustomPage" },
  { method: "DELETE", path: "/custompages/{slug}", operationId: "deleteCustomPage" },
  { method: "GET", path: "/custompages/{slug}", operationId: "getCustomPage" },
  { method: "PUT", path: "/custompages/{slug}", operationId: "updateCustomPage" },
  { method: "POST", path: "/docs", operationId: "createDoc" },
  { method: "POST", path: "/docs/search", operationId: "searchDocs" },
  { method: "DELETE", path: "/docs/{slug}", operationId: "deleteDoc" },
  { method: "GET", path: "/docs/{slug}", operationId: "getDoc" },
  { method: "PUT", path: "/docs/{slug}", operationId: "updateDoc" },
  { method: "GET", path: "/errors", operationId: "getErrors" },
  { method: "POST", path: "/swagger", operationId: "uploadSwagger" },
  { method: "DELETE", path: "/swagger/{id}", operationId: "deleteSwagger" },
  { method: "PUT", path: "/swagger/{id}", operationId: "updateSwagger" },
  { method: "GET", path: "/version", operationId: "getVersions" },
  { method: "POST", path: "/version", operationId: "createVersion" },
  { method: "DELETE", path: "/version/{versionId}", operationId: "deleteVersion" },
  { method: "GET", path: "/version/{versionId}", operationId: "getVersion" },
  { method: "PUT", path: "/version/{versionId}", operationId: "updateVersion" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary decoded JSON object. */
export type JsonRecord = Record<string, unknown>;

/** Decoded JSON payload returned by the API. */
export type JsonValue = string | number | boolean | null | JsonRecord | readonly JsonValue[];

/** Payload for creating or replacing a changelog. */
export interface ChangelogInput {
  readonly title: string;
  readonly body: string;
  readonly hidden?: boolean;
  readonly type?: "" | "added" | "fixed" | "improved" | "deprecated" | "removed";
}

/** Payload for creating or replacing a custom page. */
export interface CustomPageInput {
  readonly title: string;
  readonly body?: string;
  readonly html?: string;
  readonly hidden?: boolean;
  readonly htmlmode?: boolean;
}

/** Payload for creating or replacing a documentation page. */
export interface DocInput {
  readonly title: string;
  readonly category: string;
  readonly body?: string;
  readonly hidden?: boolean;
  readonly parentDoc?: string;
  readonly type?: "basic" | "error" | "link";
}

/** Payload for creating or replacing a project version. */
export interface VersionInput {
  readonly version: string;
  readonly from: string;
  readonly codename?: string;
  readonly is_beta?: boolean;
  readonly is_deprecated?: boolean;
  readonly is_hidden?: boolean;
  readonly is_stable?: boolean;
}

/** Constructor options for {@link ReadmeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Project API key, sent as HTTP basic auth (the key is the username). */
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
  /** Value of the required `x-readme-version` header (for example `v3.0`). */
  version?: string;
}

/** Per-call options for paginated list endpoints. */
export interface PageOptions extends RequestOptions {
  /** Page number, starts at 1. */
  page?: number;
  /** Items per page, 1 to 100 (default 10). */
  perPage?: number;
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

interface CallOptions {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  form?: FormData;
  version?: string;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://dash.readme.io/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function basicAuth(apiKey: string): string {
  const raw = `${apiKey}:`;
  const encoded =
    typeof btoa === "function" ? btoa(raw) : Buffer.from(raw, "utf8").toString("base64");
  return `Basic ${encoded}`;
}

function fileForm(field: string, value: Blob | string): FormData {
  const form = new FormData();
  if (typeof value === "string") {
    form.append(field, new Blob([value], { type: "application/octet-stream" }), field);
  } else {
    form.append(field, value, field);
  }
  return form;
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
 * Typed client for the ReadMe API v2.
 *
 * @example
 * const client = new ReadmeClient({ apiKey: process.env.README_API_KEY });
 * const project = await client.getProject();
 */
export class ReadmeClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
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
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const suffix = relative === "/" ? "" : relative;
    const url = new URL(`${base.origin}${basePath}${suffix}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /` — metadata about the current project. */
  async getProject(options: RequestOptions = {}): Promise<JsonRecord> {
    return this.send<JsonRecord>("GET", "/", { signal: options.signal, version: options.version });
  }

  /** `GET /api-specification` — metadata for the uploaded API specifications. */
  async getApiSpecification(options: PageOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("GET", "/api-specification", {
      query: { perPage: options.perPage, page: options.page },
      version: options.version,
      signal: options.signal,
    });
  }

  /** `POST /api-specification` — upload an OpenAPI or Swagger definition. */
  async uploadApiSpecification(
    file: Blob | string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.send<JsonValue>("POST", "/api-specification", {
      form: fileForm("spec", file),
      version: options.version,
      signal: options.signal,
    });
  }

  /** `DELETE /api-specification/{id}` — delete an API specification. */
  async deleteApiSpecification(id: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/api-specification/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `PUT /api-specification/{id}` — replace an API specification. */
  async updateApiSpecification(
    id: string,
    file: Blob | string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.send<JsonValue>("PUT", "/api-specification/{id}", {
      pathParams: { id },
      form: fileForm("spec", file),
      signal: options.signal,
    });
  }

  /** `GET /categories/{slug}` — one category by slug. */
  async getCategory(slug: string, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.send<JsonRecord>("GET", "/categories/{slug}", {
      pathParams: { slug },
      version: options.version,
      signal: options.signal,
    });
  }

  /** `GET /categories/{slug}/docs` — docs and child docs inside a category. */
  async getCategoryDocs(slug: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("GET", "/categories/{slug}/docs", {
      pathParams: { slug },
      version: options.version,
      signal: options.signal,
    });
  }

  /** `GET /changelogs` — list changelogs for the project. */
  async getChangelogs(options: PageOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("GET", "/changelogs", {
      query: { perPage: options.perPage, page: options.page },
      signal: options.signal,
    });
  }

  /** `POST /changelogs` — create a changelog. */
  async createChangelog(
    input: ChangelogInput,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.send<JsonRecord>("POST", "/changelogs", {
      body: input,
      signal: options.signal,
    });
  }

  /** `DELETE /changelogs/{slug}` — delete a changelog by slug. */
  async deleteChangelog(slug: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/changelogs/{slug}", {
      pathParams: { slug },
      signal: options.signal,
    });
  }

  /** `GET /changelogs/{slug}` — one changelog by slug. */
  async getChangelog(slug: string, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.send<JsonRecord>("GET", "/changelogs/{slug}", {
      pathParams: { slug },
      signal: options.signal,
    });
  }

  /** `PUT /changelogs/{slug}` — update a changelog by slug. */
  async updateChangelog(
    slug: string,
    input: ChangelogInput,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.send<JsonRecord>("PUT", "/changelogs/{slug}", {
      pathParams: { slug },
      body: input,
      signal: options.signal,
    });
  }

  /** `GET /custompages` — list custom pages. */
  async getCustomPages(options: PageOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("GET", "/custompages", {
      query: { perPage: options.perPage, page: options.page },
      signal: options.signal,
    });
  }

  /** `POST /custompages` — create a custom page. */
  async createCustomPage(
    input: CustomPageInput,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.send<JsonRecord>("POST", "/custompages", {
      body: input,
      signal: options.signal,
    });
  }

  /** `DELETE /custompages/{slug}` — delete a custom page by slug. */
  async deleteCustomPage(slug: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/custompages/{slug}", {
      pathParams: { slug },
      signal: options.signal,
    });
  }

  /** `GET /custompages/{slug}` — one custom page by slug. */
  async getCustomPage(slug: string, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.send<JsonRecord>("GET", "/custompages/{slug}", {
      pathParams: { slug },
      signal: options.signal,
    });
  }

  /** `PUT /custompages/{slug}` — update a custom page by slug. */
  async updateCustomPage(
    slug: string,
    input: CustomPageInput,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.send<JsonRecord>("PUT", "/custompages/{slug}", {
      pathParams: { slug },
      body: input,
      signal: options.signal,
    });
  }

  /** `POST /docs` — create a documentation page. */
  async createDoc(input: DocInput, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.send<JsonRecord>("POST", "/docs", {
      body: input,
      version: options.version,
      signal: options.signal,
    });
  }

  /** `POST /docs/search` — search documentation pages. */
  async searchDocs(search: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("POST", "/docs/search", {
      query: { search },
      version: options.version,
      signal: options.signal,
    });
  }

  /** `DELETE /docs/{slug}` — delete a documentation page by slug. */
  async deleteDoc(slug: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/docs/{slug}", {
      pathParams: { slug },
      version: options.version,
      signal: options.signal,
    });
  }

  /** `GET /docs/{slug}` — one documentation page by slug. */
  async getDoc(slug: string, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.send<JsonRecord>("GET", "/docs/{slug}", {
      pathParams: { slug },
      version: options.version,
      signal: options.signal,
    });
  }

  /** `PUT /docs/{slug}` — update a documentation page by slug. */
  async updateDoc(
    slug: string,
    input: DocInput,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.send<JsonRecord>("PUT", "/docs/{slug}", {
      pathParams: { slug },
      body: input,
      version: options.version,
      signal: options.signal,
    });
  }

  /** `GET /errors` — every error page type for the project. */
  async getErrors(options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("GET", "/errors", { signal: options.signal });
  }

  /** `POST /swagger` — deprecated Swagger upload endpoint. */
  async uploadSwagger(file: Blob | string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("POST", "/swagger", {
      form: fileForm("swagger", file),
      signal: options.signal,
    });
  }

  /** `DELETE /swagger/{id}` — deprecated Swagger delete endpoint. */
  async deleteSwagger(id: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/swagger/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `PUT /swagger/{id}` — deprecated Swagger update endpoint. */
  async updateSwagger(
    id: string,
    file: Blob | string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.send<JsonValue>("PUT", "/swagger/{id}", {
      pathParams: { id },
      form: fileForm("swagger", file),
      signal: options.signal,
    });
  }

  /** `GET /version` — list project versions. */
  async getVersions(options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("GET", "/version", { signal: options.signal });
  }

  /** `POST /version` — create a project version. */
  async createVersion(input: VersionInput, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("POST", "/version", { body: input, signal: options.signal });
  }

  /** `DELETE /version/{versionId}` — delete a project version. */
  async deleteVersion(versionId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("DELETE", "/version/{versionId}", {
      pathParams: { versionId },
      signal: options.signal,
    });
  }

  /** `GET /version/{versionId}` — one project version. */
  async getVersion(versionId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send<JsonValue>("GET", "/version/{versionId}", {
      pathParams: { versionId },
      signal: options.signal,
    });
  }

  /** `PUT /version/{versionId}` — update a project version. */
  async updateVersion(
    versionId: string,
    input: VersionInput,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.send<JsonValue>("PUT", "/version/{versionId}", {
      pathParams: { versionId },
      body: input,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, call: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, call.pathParams, call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey) {
          headers.set("Authorization", basicAuth(this.apiKey));
        }
        if (call.version) {
          headers.set("x-readme-version", sanitizeHeaderValue(call.version));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (call.form) {
          init.body = call.form;
        } else if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(call.body);
        }

        const response = await this.fetchFn(url, init);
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
        call.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new ReadmeClient(options)`. */
export function createClient(options: ClientOptions = {}): ReadmeClient {
  return new ReadmeClient(options);
}
