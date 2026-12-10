/**
 * Zero-dependency TypeScript SDK for the Cloud Firestore API (v1).
 *
 * Built only on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is described by {@link SDK_ENDPOINTS}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Firestore OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/{database}/documents:batchGet", operationId: "firestore.projects.databases.documents.batchGet" },
  { method: "POST", path: "/v1/{database}/documents:batchWrite", operationId: "firestore.projects.databases.documents.batchWrite" },
  { method: "POST", path: "/v1/{database}/documents:beginTransaction", operationId: "firestore.projects.databases.documents.beginTransaction" },
  { method: "POST", path: "/v1/{database}/documents:commit", operationId: "firestore.projects.databases.documents.commit" },
  { method: "POST", path: "/v1/{database}/documents:listen", operationId: "firestore.projects.databases.documents.listen" },
  { method: "POST", path: "/v1/{database}/documents:rollback", operationId: "firestore.projects.databases.documents.rollback" },
  { method: "POST", path: "/v1/{database}/documents:write", operationId: "firestore.projects.databases.documents.write" },
  { method: "DELETE", path: "/v1/{name}", operationId: "firestore.projects.locations.backups.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "firestore.projects.locations.backups.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "firestore.projects.databases.documents.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "firestore.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "firestore.projects.databases.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "firestore.projects.databases.operations.cancel" },
  { method: "POST", path: "/v1/{name}:exportDocuments", operationId: "firestore.projects.databases.exportDocuments" },
  { method: "POST", path: "/v1/{name}:importDocuments", operationId: "firestore.projects.databases.importDocuments" },
  { method: "GET", path: "/v1/{parent}/backupSchedules", operationId: "firestore.projects.databases.backupSchedules.list" },
  { method: "POST", path: "/v1/{parent}/backupSchedules", operationId: "firestore.projects.databases.backupSchedules.create" },
  { method: "GET", path: "/v1/{parent}/backups", operationId: "firestore.projects.locations.backups.list" },
  { method: "GET", path: "/v1/{parent}/databases", operationId: "firestore.projects.databases.list" },
  { method: "POST", path: "/v1/{parent}/databases", operationId: "firestore.projects.databases.create" },
  { method: "POST", path: "/v1/{parent}/databases:restore", operationId: "firestore.projects.databases.restore" },
  { method: "GET", path: "/v1/{parent}/fields", operationId: "firestore.projects.databases.collectionGroups.fields.list" },
  { method: "GET", path: "/v1/{parent}/indexes", operationId: "firestore.projects.databases.collectionGroups.indexes.list" },
  { method: "POST", path: "/v1/{parent}/indexes", operationId: "firestore.projects.databases.collectionGroups.indexes.create" },
  { method: "GET", path: "/v1/{parent}/{collectionId}", operationId: "firestore.projects.databases.documents.listDocuments" },
  { method: "POST", path: "/v1/{parent}/{collectionId}", operationId: "firestore.projects.databases.documents.createDocument" },
  { method: "POST", path: "/v1/{parent}:listCollectionIds", operationId: "firestore.projects.databases.documents.listCollectionIds" },
  { method: "POST", path: "/v1/{parent}:partitionQuery", operationId: "firestore.projects.databases.documents.partitionQuery" },
  { method: "POST", path: "/v1/{parent}:runAggregationQuery", operationId: "firestore.projects.databases.documents.runAggregationQuery" },
  { method: "POST", path: "/v1/{parent}:runQuery", operationId: "firestore.projects.databases.documents.runQuery" },
];

/** JSON-compatible value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** JSON-compatible object. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query map; array values are repeated with `style: form, explode: true` semantics. */
export type QueryMap = Record<string, QueryValue | readonly QueryValue[]>;

/** Path template values substituted into `{placeholder}` segments. */
export type PathParams = Record<string, string>;

/** Constructor options for {@link FirestoreClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://firestore.googleapis.com/`. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  /** Path template values, e.g. `{ parent: "projects/p/databases/d" }`. */
  pathParams?: PathParams;
  /** Query string parameters. */
  query?: QueryMap;
  /** JSON request body. */
  body?: JsonValue;
  /** Caller abort signal. */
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

const DEFAULT_BASE_URL = "https://firestore.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function parseBody(text: string, ok: boolean): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Cloud Firestore REST API.
 *
 * @example
 * const client = new FirestoreClient({ accessToken: token });
 * const docs = await client.call("firestore.projects.databases.documents.listDocuments", {
 *   pathParams: { parent: "projects/p/databases/d", collectionId: "messages" },
 * });
 */
export class FirestoreClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template using `params`, leaving unknown placeholders intact. */
  static expandPath(template: string, params: PathParams = {}): string {
    return template.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
      const value = params[key];
      if (value === undefined || value === "") {
        return match;
      }
      if (/[\r\n]/.test(value)) {
        throw new Error("Invalid CRLF sequence in path parameter");
      }
      return encodePathValue(value);
    });
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query: QueryMap = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const entries: Array<[string, QueryValue | readonly QueryValue[]]> = [
      ...Object.entries(query),
      ["key", this.apiKey],
    ];
    for (const [key, value] of entries) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== "") {
            url.searchParams.append(key, String(item));
          }
        }
      } else {
        url.searchParams.set(key, String(value as QueryValue));
      }
    }
    return url;
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T extends JsonValue = JsonValue>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Perform a raw HTTP request against the Firestore API. */
  async request<T extends JsonValue = JsonValue>(
    method: string,
    pathTemplate: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = FirestoreClient.expandPath(pathTemplate, options.pathParams);
    const url = this.buildUrl(path, options.query);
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
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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

/** Convenience factory mirroring `new FirestoreClient(options)`. */
export function createClient(options: ClientOptions = {}): FirestoreClient {
  return new FirestoreClient(options);
}
