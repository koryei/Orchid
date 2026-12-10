/**
 * Zero-dependency TypeScript SDK for the Cloud Dataplex API
 * (`apisguru-apis-googleapis.com-dataplex-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath } from "./patch-path";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation manifest entry with the metadata needed to build requests and MCP schemas. */
export interface OperationSpec extends EndpointSpec {
  /** Path template parameters, in template order. */
  readonly pathParams: readonly string[];
  /** Query parameters encoded as `name:type` (`s` string, `i` integer, `b` boolean). */
  readonly queryParams: readonly string[];
  /** Whether the operation accepts a JSON request body. */
  readonly hasBody: boolean;
}

function op(
  method: string,
  path: string,
  operationId: string,
  pathParams: string,
  queryParams: string,
  hasBody = false
): OperationSpec {
  return {
    method,
    path,
    operationId,
    pathParams: pathParams.length > 0 ? pathParams.split(",") : [],
    queryParams: queryParams.length > 0 ? queryParams.split(",") : [],
    hasBody,
  };
}

/** Every operation of the Cloud Dataplex API, in OpenAPI document order. */
export const SDK_OPERATIONS: readonly OperationSpec[] = [
  op("DELETE", "/v1/{name}", "dataplex.projects.locations.operations.delete", "name", "etag:s"),
  op("GET", "/v1/{name}", "dataplex.projects.locations.operations.get", "name", "view:s"),
  op(
    "PATCH",
    "/v1/{name}",
    "dataplex.projects.locations.lakes.zones.assets.patch",
    "name",
    "updateMask:s,validateOnly:b",
    true
  ),
  op(
    "PUT",
    "/v1/{name}",
    "dataplex.projects.locations.lakes.zones.entities.update",
    "name",
    "validateOnly:b",
    true
  ),
  op("GET", "/v1/{name}/locations", "dataplex.projects.locations.list", "name", "filter:s,pageSize:i,pageToken:s"),
  op(
    "GET",
    "/v1/{name}/operations",
    "dataplex.projects.locations.operations.list",
    "name",
    "filter:s,pageSize:i,pageToken:s"
  ),
  op("POST", "/v1/{name}:cancel", "dataplex.projects.locations.operations.cancel", "name", "", true),
  op("POST", "/v1/{name}:run", "dataplex.projects.locations.lakes.tasks.run", "name", "", true),
  op(
    "GET",
    "/v1/{parent}/actions",
    "dataplex.projects.locations.lakes.zones.assets.actions.list",
    "parent",
    "pageSize:i,pageToken:s"
  ),
  op(
    "GET",
    "/v1/{parent}/assets",
    "dataplex.projects.locations.lakes.zones.assets.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/assets",
    "dataplex.projects.locations.lakes.zones.assets.create",
    "parent",
    "assetId:s,validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/attributes",
    "dataplex.projects.locations.dataTaxonomies.attributes.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/attributes",
    "dataplex.projects.locations.dataTaxonomies.attributes.create",
    "parent",
    "dataAttributeId:s,validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/content",
    "dataplex.projects.locations.lakes.content.list",
    "parent",
    "filter:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/content",
    "dataplex.projects.locations.lakes.content.create",
    "parent",
    "validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/contentitems",
    "dataplex.projects.locations.lakes.contentitems.list",
    "parent",
    "filter:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/contentitems",
    "dataplex.projects.locations.lakes.contentitems.create",
    "parent",
    "validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/dataAttributeBindings",
    "dataplex.projects.locations.dataAttributeBindings.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/dataAttributeBindings",
    "dataplex.projects.locations.dataAttributeBindings.create",
    "parent",
    "dataAttributeBindingId:s,validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/dataScans",
    "dataplex.projects.locations.dataScans.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/dataScans",
    "dataplex.projects.locations.dataScans.create",
    "parent",
    "dataScanId:s,validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/dataTaxonomies",
    "dataplex.projects.locations.dataTaxonomies.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/dataTaxonomies",
    "dataplex.projects.locations.dataTaxonomies.create",
    "parent",
    "dataTaxonomyId:s,validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/entities",
    "dataplex.projects.locations.lakes.zones.entities.list",
    "parent",
    "filter:s,pageSize:i,pageToken:s,view:s"
  ),
  op(
    "POST",
    "/v1/{parent}/entities",
    "dataplex.projects.locations.lakes.zones.entities.create",
    "parent",
    "validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/environments",
    "dataplex.projects.locations.lakes.environments.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/environments",
    "dataplex.projects.locations.lakes.environments.create",
    "parent",
    "environmentId:s,validateOnly:b",
    true
  ),
  op("GET", "/v1/{parent}/jobs", "dataplex.projects.locations.lakes.tasks.jobs.list", "parent", "pageSize:i,pageToken:s"),
  op(
    "GET",
    "/v1/{parent}/lakes",
    "dataplex.projects.locations.lakes.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/lakes",
    "dataplex.projects.locations.lakes.create",
    "parent",
    "lakeId:s,validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/partitions",
    "dataplex.projects.locations.lakes.zones.entities.partitions.list",
    "parent",
    "filter:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/partitions",
    "dataplex.projects.locations.lakes.zones.entities.partitions.create",
    "parent",
    "validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/sessions",
    "dataplex.projects.locations.lakes.environments.sessions.list",
    "parent",
    "filter:s,pageSize:i,pageToken:s"
  ),
  op(
    "GET",
    "/v1/{parent}/tasks",
    "dataplex.projects.locations.lakes.tasks.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/tasks",
    "dataplex.projects.locations.lakes.tasks.create",
    "parent",
    "taskId:s,validateOnly:b",
    true
  ),
  op(
    "GET",
    "/v1/{parent}/zones",
    "dataplex.projects.locations.lakes.zones.list",
    "parent",
    "filter:s,orderBy:s,pageSize:i,pageToken:s"
  ),
  op(
    "POST",
    "/v1/{parent}/zones",
    "dataplex.projects.locations.lakes.zones.create",
    "parent",
    "validateOnly:b,zoneId:s",
    true
  ),
  op(
    "GET",
    "/v1/{resource}:getIamPolicy",
    "dataplex.projects.locations.lakes.zones.assets.getIamPolicy",
    "resource",
    "options.requestedPolicyVersion:i"
  ),
  op(
    "POST",
    "/v1/{resource}:setIamPolicy",
    "dataplex.projects.locations.lakes.zones.assets.setIamPolicy",
    "resource",
    "",
    true
  ),
  op(
    "POST",
    "/v1/{resource}:testIamPermissions",
    "dataplex.projects.locations.lakes.zones.assets.testIamPermissions",
    "resource",
    "",
    true
  ),
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SDK_OPERATIONS.map((entry) => ({
  method: entry.method,
  path: entry.path,
  operationId: entry.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload accepted as a request body or returned as a response. */
export type JsonValue = unknown;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as a `Bearer` authorization header. */
  accessToken?: string;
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
}

/** Arguments for one SDK call. */
export interface CallArgs {
  /** Values for the path template parameters. */
  path: Record<string, string>;
  /** Query parameters (undefined, null and empty string values are dropped). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: JsonValue;
  /** Per-call request options. */
  options?: RequestOptions;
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

const DEFAULT_BASE_URL = "https://dataplex.googleapis.com";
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
 * Typed client for the Cloud Dataplex API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const lakes = await client.call("dataplex.projects.locations.lakes.list", {
 *   path: { parent: "projects/p/locations/us-central1" },
 *   query: { pageSize: 10 },
 * });
 */
export class OrchidClient {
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

  /** Invoke any operation of the API by its `operationId`. */
  async call(operationId: string, args: CallArgs): Promise<JsonValue> {
    const operation = findOperation(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(operation, args);
  }

  /** Lowest-level request helper for an explicit operation descriptor. */
  async request(operation: OperationSpec, args: CallArgs): Promise<JsonValue> {
    const path = fillPath(operation.path, args.path);
    const query: Record<string, QueryValue> = { ...(args.query ?? {}) };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const hasBody = args.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: operation.method,
          headers,
          signal: controller.signal,
          body: hasBody ? JSON.stringify(args.body) : undefined,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${operation.method} ${path}`, response.status, parsed);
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
        args.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${operation.method} ${operation.path}`);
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

/** Look up an operation manifest entry by `operationId`. */
export function findOperation(operationId: string): OperationSpec | undefined {
  return SDK_OPERATIONS.find((entry) => entry.operationId === operationId);
}

export { fillPath };
