/**
 * Zero-dependency TypeScript SDK for the Cenit IO REST API
 * (`apisguru-apis-cenit.io-v1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Open key/value pair used by connections and webhooks. */
export interface KeyValue {
  key?: string;
  value?: string;
}

/** Namespace grouping tenant resources. */
export interface Namespace {
  id?: string;
  name?: string;
  slug?: string;
}

/** Connection (endpoint) definition. */
export interface Connection {
  headers?: KeyValue[];
  id?: string;
  key?: string;
  name?: string;
  namespace?: Namespace;
  parameters?: KeyValue[];
  token?: string;
  url?: string;
}

/** Webhook definition. */
export interface Webhook {
  headers?: KeyValue[];
  id?: string;
  name?: string;
  namespace?: Namespace;
  parameters?: KeyValue[];
  path?: string;
}

/** Group of webhooks applied to several connections. */
export interface ConnectionRole {
  connection?: Connection[];
  id?: string;
  name?: string;
  namespace?: Namespace;
  webhook?: Webhook[];
}

/** JSON-Schema backed data type. */
export interface DataType {
  id?: string;
  model_schema?: string;
  name?: string;
  namespace?: Namespace;
  show_navigation_link?: string;
  slug?: string;
  title?: string;
  type?: Record<string, unknown>;
}

/** Data manipulation logic. */
export interface Translator {
  custom_data_type?: DataType;
  id?: string;
  name?: string;
  namespace?: Namespace;
  source_data_type?: DataType;
  style?: "Ruby" | "Liquid" | "xslt";
  target_data_type?: DataType;
  transformation?: string;
  type?: "Import" | "Export" | "Convert" | "Update";
}

/** Processing pipeline. */
export interface Flow {
  active?: boolean;
  connection_role?: ConnectionRole;
  custom_data_type?: DataType;
  event?: Record<string, unknown>;
  id?: string;
  name?: string;
  namespace?: Namespace;
  notify_request?: boolean;
  notify_response?: boolean;
  response_translator?: Translator;
  translator?: Translator;
  webhook?: Webhook;
}

/** Data event observer. */
export interface Observer {
  data_type?: DataType;
  id?: string;
  name?: string;
  namespace?: Namespace;
  triggers?: string;
  type?: Record<string, unknown>;
}

/** Recurrent or one-shot scheduler. */
export interface Scheduler {
  activated?: boolean;
  expression?: string;
  id?: string;
  name?: string;
  namespace?: Namespace;
}

/** Named JSON schema. */
export interface Schema {
  id?: string;
  namespace?: Namespace;
  schema?: string;
  uri?: string;
}

/** Every resource model exposed by the API. */
export interface SetupModels {
  connection: Connection;
  connection_role: ConnectionRole;
  data_type: DataType;
  flow: Flow;
  namespace: Namespace;
  observer: Observer;
  scheduler: Scheduler;
  schema: Schema;
  translator: Translator;
  webhook: Webhook;
}

/** Resource collection paths, exactly as declared by the OpenAPI document. */
const RESOURCES = {
  connection: "/setup/connection",
  connection_role: "/setup/connection_role",
  data_type: "/setup/data_type/",
  flow: "/setup/flow/",
  namespace: "/setup/namespace/",
  observer: "/setup/observer/",
  scheduler: "/setup/scheduler/",
  schema: "/setup/schema/",
  translator: "/setup/translator/",
  webhook: "/setup/webhook/",
} as const;

/** A resource name of the Cenit IO API. */
export type ResourceName = keyof SetupModels;

function itemPath(collection: string, id?: string): string {
  const base = collection.endsWith("/") ? collection.slice(0, -1) : collection;
  return id === undefined ? base : `${base}/${encodeURIComponent(id)}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(RESOURCES).flatMap(
  ([name, collection]) => [
    { method: "GET", path: collection, operationId: `list_${name}` },
    { method: "POST", path: collection, operationId: `create_${name}` },
    { method: "GET", path: `${itemPath(collection)}/{id}`, operationId: `get_${name}` },
    { method: "DELETE", path: `${itemPath(collection)}/{id}`, operationId: `delete_${name}` },
  ]
);

/** Constructor options for {@link CenitClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-User-Access-Key` header. */
  apiKey?: string;
  /** API token sent as the `X-User-Access-Token` header. */
  apiToken?: string;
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
  /** JSON request body, serialized with `JSON.stringify`. */
  body?: unknown;
  /** Extra query-string parameters. */
  query?: Record<string, QueryValue>;
}

/** Typed CRUD surface bound to one resource collection. */
export interface Resource<K extends ResourceName> {
  readonly name: K;
  readonly path: string;
  list(options?: RequestOptions): Promise<SetupModels[K][]>;
  create(body: Partial<SetupModels[K]>, options?: RequestOptions): Promise<SetupModels[K]>;
  get(id: string, options?: RequestOptions): Promise<SetupModels[K]>;
  remove(id: string, options?: RequestOptions): Promise<void>;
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

const DEFAULT_BASE_URL = "https://cenit.io/api/v1";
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

/**
 * Typed client for the Cenit IO REST API.
 *
 * @example
 * const client = new CenitClient({ apiKey, apiToken });
 * const connections = await client.resource("connection").list();
 */
export class CenitClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiToken = options.apiToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Typed CRUD surface for one resource collection. */
  resource<K extends ResourceName>(name: K): Resource<K> {
    const collection: string = RESOURCES[name];
    return {
      name,
      path: collection,
      list: (options) => this.request<SetupModels[K][]>("GET", collection, options),
      create: (body, options) =>
        this.request<SetupModels[K]>("POST", collection, { ...options, body }),
      get: (id, options) => this.request<SetupModels[K]>("GET", itemPath(collection, id), options),
      remove: (id, options) => this.request<void>("DELETE", itemPath(collection, id), options),
    };
  }

  /** Execute an arbitrary operation against the API. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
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
        if (this.apiKey !== undefined) {
          headers.set("X-User-Access-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.apiToken !== undefined) {
          headers.set("X-User-Access-Token", sanitizeHeaderValue(this.apiToken));
        }
        headers.set("Accept", "application/json");
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = {
          method,
          headers,
          signal: controller.signal,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
        };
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

/** Convenience factory mirroring `new CenitClient(options)`. */
export function createClient(options: ClientOptions = {}): CenitClient {
  return new CenitClient(options);
}
