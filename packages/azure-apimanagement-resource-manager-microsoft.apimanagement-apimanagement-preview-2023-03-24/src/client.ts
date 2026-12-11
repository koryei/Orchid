/**
 * Zero-dependency TypeScript SDK for the Azure API Management Workspace API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-24`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in a compact table under `./endpoints/`, so the SDK is
 * one generic request pipeline plus data.
 */
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { PART_3 } from "./endpoints/part-3";
import { pathParamNames, toEndpointSpec, type EndpointSpec } from "./endpoints/types";

export type { EndpointSpec };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [...PART_1, ...PART_2, ...PART_3].map(toEndpointSpec);

/** Operation id of any operation exposed by this SDK. */
export type OperationName = string;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path placeholder values keyed by the `{placeholder}` name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query parameters keyed by their OpenAPI name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI document server. */
  baseUrl?: string;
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

/** Input accepted by every generated operation method. */
export interface OperationInput {
  /** Values for the `{placeholders}` of the operation path. */
  path?: PathParams;
  /** Query-string parameters. */
  query?: QueryParams;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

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

/** Expands `{placeholders}`, rejecting traversal and separator smuggling. */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(PLACEHOLDER, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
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

/** Indexes the manifest by operation id for O(1) dispatch. */
const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Resolves an operation id to its HTTP method and path template. */
export function resolveOperation(operationId: string): EndpointSpec {
  const found = BY_OPERATION.get(operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Required `{placeholder}` names of an operation, useful for input validation. */
export function operationPathParams(operationId: string): readonly string[] {
  return pathParamNames(resolveOperation(operationId).path);
}

/** `WorkspaceApi_Get` becomes `workspaceApiGet`, the SDK method name. */
export function methodName(operationId: string): string {
  const camel = operationId.replace(/_([A-Za-z0-9])/g, (_m, c: string) => c.toUpperCase());
  return camel.charAt(0).toLowerCase() + camel.slice(1);
}

/** One callable SDK method bound to a specific operation. */
export type OperationMethod = (input?: OperationInput) => Promise<unknown>;

/** Table of every operation method keyed by its camel-cased operation id. */
export type OperationMethods = Readonly<Record<string, OperationMethod>>;

/**
 * Typed client for the Azure API Management Workspace API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
 * const workspaces = await client.call("Workspace_ListByService", {
 *   path: { subscriptionId: "s", resourceGroupName: "rg", serviceName: "svc" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** Every operation exposed as a camel-cased method. */
  readonly operations: OperationMethods;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const methods: Record<string, OperationMethod> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      methods[methodName(endpoint.operationId)] = (input?: OperationInput): Promise<unknown> =>
        this.call(endpoint.operationId, input);
    }
    this.operations = methods;
  }

  /** Builds a same-origin URL for a known endpoint path plus query parameters. */
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Executes one operation by its OpenAPI operation id. */
  async call(operationId: string, input: OperationInput = {}): Promise<unknown> {
    const endpoint = resolveOperation(operationId);
    return this.request(endpoint.method, expandPath(endpoint.path, input.path), input);
  }

  private async request(method: string, path: string, input: OperationInput): Promise<unknown> {
    const url = this.buildUrl(path, input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(input.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(input.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
        input.signal?.removeEventListener("abort", forwardAbort);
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
