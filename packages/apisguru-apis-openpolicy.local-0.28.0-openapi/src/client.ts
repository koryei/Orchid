/**
 * Zero-dependency TypeScript SDK for the Open Policy Agent (OPA) REST API 0.28.0.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-openpolicy.local-0.28.0-openapi.json`.
 */
import type {
  JsonObject,
  JsonValue,
  OpaConfigResponse,
  OpaMetrics,
  OpaPatchOperation,
  OpaPoliciesResponse,
  OpaPolicyModule,
  OpaQueryOptions,
  OpaResultResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link OpaClient}. */
export interface OpaClientOptions {
  /** API root, defaults to `http://openpolicy.local`. */
  baseUrl?: string;
  /** Static bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class OpaApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OpaApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://openpolicy.local";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Joins the configured base URL with an API path, rejecting anything that
 * could escape the configured origin (SSRF / protocol smuggling).
 */
export function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/")) {
    throw new Error(`API path must start with "/": ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  return url.toString();
}

/** Percent-encodes a `/`-delimited document path, keeping the separators. */
export function encodePath(path: string): string {
  return path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function toQuery(options: object | undefined): string {
  if (!options) {
    return "";
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === "object") {
      params.set(key, JSON.stringify(value));
      continue;
    }
    params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof OpaApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Open Policy Agent REST API. */
export class OpaClient {
  readonly baseUrl: string;
  private readonly authorization?: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: OpaClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.token !== undefined) {
      this.authorization = `Bearer ${options.token}`;
    }
    this.headers = Object.freeze({ ...(options.headers ?? {}) });
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    init: { contentType?: string; headers?: Record<string, string> } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, body, init);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof OpaApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(
    method: string,
    url: string,
    body: unknown,
    init: { contentType?: string; headers?: Record<string, string> }
  ): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(init.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (this.authorization) {
      headers.set("Authorization", this.authorization);
    }
    if (body !== undefined) {
      headers.set("Content-Type", init.contentType ?? "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new OpaApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Query API ---------------------------------------------------------

  /** `POST /` — execute a simple query against `data/system/main`. */
  postSimpleQuery(input: JsonObject, options: OpaQueryOptions = {}): Promise<JsonValue> {
    return this.request("POST", `/${toQuery(options)}`, input);
  }

  /** `GET /v1/query` — execute an ad-hoc query passed as the `q` parameter. */
  getQuery(q: string, options: OpaQueryOptions = {}): Promise<OpaResultResponse> {
    return this.request("GET", `/v1/query${toQuery({ q, ...options })}`);
  }

  /** `POST /v1/query` — execute a complex ad-hoc query. */
  postQuery(query: JsonObject, options: OpaQueryOptions = {}): Promise<OpaResultResponse> {
    return this.request("POST", `/v1/query${toQuery(options)}`, query, {
      contentType: "application/x-yaml",
    });
  }

  // ---- Health API --------------------------------------------------------

  /** `GET /health` — verify the server is operational. */
  getHealth(options: { bundles?: boolean; plugins?: boolean } = {}): Promise<string> {
    return this.request("GET", `/health${toQuery(options)}`);
  }

  // ---- Data API ----------------------------------------------------------

  /** `POST /v0/data/{path}` — webhook-style document query. */
  getDocumentWithWebHook(
    path: string,
    input: JsonObject,
    options: OpaQueryOptions = {}
  ): Promise<OpaResultResponse> {
    return this.request("POST", `/v0/data/${encodePath(path)}${toQuery(options)}`, input, {
      contentType: "application/x-yaml",
    });
  }

  /** `GET /v1/data/{path}` — read a document. */
  getDocument(
    path: string,
    options: OpaQueryOptions & { input?: JsonObject } = {}
  ): Promise<OpaResultResponse> {
    return this.request("GET", `/v1/data/${encodePath(path)}${toQuery(options)}`);
  }

  /** `POST /v1/data/{path}` — read a document with an input document. */
  getDocumentWithPath(
    path: string,
    input: JsonObject,
    options: OpaQueryOptions = {}
  ): Promise<OpaResultResponse> {
    return this.request("POST", `/v1/data/${encodePath(path)}${toQuery(options)}`, input, {
      contentType: "application/x-yaml",
    });
  }

  /** `PUT /v1/data/{path}` — create or overwrite a document. */
  putDocument(
    path: string,
    document: JsonValue,
    options: { ifNoneMatch?: string } = {}
  ): Promise<void> {
    const headers: Record<string, string> = {};
    if (options.ifNoneMatch !== undefined) {
      headers["If-None-Match"] = options.ifNoneMatch;
    }
    return this.request("PUT", `/v1/data/${encodePath(path)}`, document, { headers });
  }

  /** `PATCH /v1/data/{path}` — apply JSON patch operations to a document. */
  patchDocument(path: string, patches: OpaPatchOperation[]): Promise<void> {
    return this.request("PATCH", `/v1/data/${encodePath(path)}`, patches);
  }

  /** `DELETE /v1/data/{path}` — delete an existing document. */
  deleteDocument(path: string): Promise<void> {
    return this.request("DELETE", `/v1/data/${encodePath(path)}`);
  }

  // ---- Policy API --------------------------------------------------------

  /** `GET /v1/policies` — list policy modules. */
  getPolicies(options: { pretty?: boolean } = {}): Promise<OpaPoliciesResponse> {
    return this.request("GET", `/v1/policies${toQuery(options)}`);
  }

  /** `GET /v1/policies/{id}` — get one policy module. */
  getPolicyModule(id: string, options: { pretty?: boolean } = {}): Promise<OpaPolicyModule> {
    return this.request("GET", `/v1/policies/${encodeURIComponent(id)}${toQuery(options)}`);
  }

  /** `PUT /v1/policies/{id}` — create or update a policy module. */
  putPolicyModule(
    id: string,
    module: string,
    options: { pretty?: boolean; metrics?: boolean } = {}
  ): Promise<OpaPolicyModule> {
    return this.request("PUT", `/v1/policies/${encodeURIComponent(id)}${toQuery(options)}`, module, {
      contentType: "text/plain",
    });
  }

  /** `DELETE /v1/policies/{id}` — delete a policy module. */
  deletePolicyModule(id: string, options: { pretty?: boolean } = {}): Promise<void> {
    return this.request("DELETE", `/v1/policies/${encodeURIComponent(id)}${toQuery(options)}`);
  }

  // ---- Compile API -------------------------------------------------------

  /** `POST /v1/compile` — partially evaluate and compile a query. */
  postCompile(query: JsonObject, options: OpaQueryOptions = {}): Promise<OpaResultResponse> {
    return this.request("POST", `/v1/compile${toQuery(options)}`, query);
  }

  // ---- Config API --------------------------------------------------------

  /** `GET /v1/config` — read the active configuration. */
  getConfig(options: { pretty?: boolean } = {}): Promise<OpaConfigResponse> {
    return this.request("GET", `/v1/config${toQuery(options)}`);
  }

  /** Reads the metrics block of a response, defaulting to an empty record. */
  static readMetrics(response: OpaMetrics): Record<string, number> {
    return response.metrics ?? {};
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/", operationId: "postSimpleQuery" },
  { method: "GET", path: "/health", operationId: "getHealth" },
  { method: "POST", path: "/v0/data/{path}", operationId: "getDocumentWithWebHook" },
  { method: "POST", path: "/v1/compile", operationId: "postCompile" },
  { method: "GET", path: "/v1/config", operationId: "getConfig" },
  { method: "DELETE", path: "/v1/data/{path}", operationId: "deleteDocument" },
  { method: "GET", path: "/v1/data/{path}", operationId: "getDocument" },
  { method: "PATCH", path: "/v1/data/{path}", operationId: "patchDocument" },
  { method: "POST", path: "/v1/data/{path}", operationId: "getDocumentWithPath" },
  { method: "PUT", path: "/v1/data/{path}", operationId: "putDocument" },
  { method: "GET", path: "/v1/policies", operationId: "getPolicies" },
  { method: "DELETE", path: "/v1/policies/{id}", operationId: "deletePolicyModule" },
  { method: "GET", path: "/v1/policies/{id}", operationId: "getPolicyModule" },
  { method: "PUT", path: "/v1/policies/{id}", operationId: "putPolicyModule" },
  { method: "GET", path: "/v1/query", operationId: "getQuery" },
  { method: "POST", path: "/v1/query", operationId: "postQuery" },
];
