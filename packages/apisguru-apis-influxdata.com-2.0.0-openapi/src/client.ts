/**
 * Zero-dependency TypeScript SDK for the Influx OSS API Service 2.0.0.
 * Built on Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import { ROWS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP verbs used by the InfluxDB v2 API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options accepted by every SDK operation. */
export interface OperationOptions {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string | number>;
  /** Query string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body (serialized with `JSON.stringify`). */
  body?: unknown;
  /** Raw request body, sent verbatim (line protocol, Flux, CSV, ...). */
  rawBody?: string;
  /** Extra headers merged over the client headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the InfluxDB Cloud 2 endpoint. */
  baseUrl?: string;
  /** Token sent as `Authorization: Token <token>`. */
  token?: string;
  /** Basic-auth credentials (used by `/signin` and password endpoints). */
  username?: string;
  password?: string;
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

const VERBS: Readonly<Record<string, string>> = {
  GET: "Get",
  POST: "Post",
  PUT: "Put",
  PATCH: "Patch",
  DELETE: "Delete",
};

/** Irregular operationIds that the OpenAPI document spells differently. */
const OVERRIDES: Readonly<Record<string, string>> = {
  "POST /checks": "CreateCheck",
  "POST /dbrps": "PostDBRP",
  "DELETE /dbrps/{dbrpID}": "DeleteDBRPID",
  "GET /dbrps/{dbrpID}": "GetDBRPsID",
  "PATCH /dbrps/{dbrpID}": "PatchDBRPID",
  "POST /notificationEndpoints": "CreateNotificationEndpoint",
  "POST /notificationEndpoints/{endpointID}/labels": "PostNotificationEndpointIDLabels",
  "POST /notificationRules": "CreateNotificationRule",
  "POST /notificationRules/{ruleID}/labels": "PostNotificationRuleIDLabels",
  "POST /orgs/{orgID}/members": "PostOrgsIDMembers",
  "POST /orgs/{orgID}/owners": "PostOrgsIDOwners",
  "POST /orgs/{orgID}/secrets/delete": "PostOrgsIDSecrets",
  "GET /query/suggestions/{name}": "GetQuerySuggestionsName",
  "POST /stacks": "CreateStack",
  "DELETE /stacks/{stack_id}": "DeleteStack",
  "GET /stacks/{stack_id}": "ReadStack",
  "PATCH /stacks/{stack_id}": "UpdateStack",
  "POST /stacks/{stack_id}/uninstall": "UninstallStack",
  "POST /dashboards/{dashboardID}/cells": "PostDashboardsIDCells",
  "PUT /dashboards/{dashboardID}/cells": "PutDashboardsIDCells",
  "POST /dashboards/{dashboardID}": "PostDashboards",
  "PUT /documents/templates/{templateID}": "PutDocumentsTemplatesID",
  "PUT /telegrafs/{telegrafID}": "PutTelegrafsID",
  "PUT /variables/{variableID}": "PutVariablesID",
  "POST /templates/apply": "ApplyTemplate",
  "POST /templates/export": "ExportTemplate",
};

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Derive an `operationId` from `METHOD /path`: the verb, then each segment
 * capitalized, with `{placeholders}` collapsed to `ID`.
 */
function operationIdFor(method: string, path: string): string {
  const override = OVERRIDES[`${method} ${path}`];
  if (override !== undefined) {
    return override;
  }
  if (path === "/") {
    return "GetRoutes";
  }
  const suffix = path
    .split("/")
    .filter((part) => part.length > 0)
    .map((part) => (part.startsWith("{") ? "ID" : capitalize(part)))
    .join("");
  return `${VERBS[method] ?? capitalize(method.toLowerCase())}${suffix}`;
}

function buildEndpoints(): EndpointSpec[] {
  const out: EndpointSpec[] = [];
  for (const line of ROWS.split("\n")) {
    const row = line.trim();
    if (row.length === 0) {
      continue;
    }
    const split = row.indexOf(" ");
    const method = row.slice(0, split);
    const path = row.slice(split + 1);
    out.push({ method, path, operationId: operationIdFor(method, path) });
  }
  return out;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = buildEndpoints();

const DEFAULT_BASE_URL = "https://us-west-2-1.aws.cloud2.influxdata.com/api/v2";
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

/**
 * Typed client for the InfluxDB v2 HTTP API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.INFLUX_TOKEN });
 * const health = await client.invoke("GetHealth");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up an operation by its OpenAPI `operationId`. */
  static findOperation(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const root = new URL(base);
    if (root.protocol !== "https:" && root.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${root.protocol}`);
    }
    if (relative.startsWith("//") || relative.includes("://")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${root.origin}${root.pathname.replace(/\/$/, "")}${relative}`);
    if (url.origin !== root.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Expand `{placeholder}` segments using `pathParams`. */
  static expandPath(path: string, pathParams: Record<string, string | number> = {}): string {
    return path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** Execute an arbitrary operation by method and templated path. */
  async request<T = unknown>(
    method: HttpMethod,
    path: string,
    options: OperationOptions = {}
  ): Promise<T> {
    const resolved = OrchidClient.expandPath(path, options.pathParams);
    const url = this.buildUrl(resolved, options.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.token !== undefined && !headers.has("Authorization")) {
      headers.set("Authorization", `Token ${sanitizeHeaderValue(this.token)}`);
    }
    if (this.username !== undefined && this.password !== undefined && !headers.has("Authorization")) {
      headers.set("Authorization", `Basic ${btoa(`${this.username}:${this.password}`)}`);
    }

    let payload: string | undefined;
    if (options.rawBody !== undefined) {
      payload = options.rawBody;
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "text/plain; charset=utf-8");
      }
    } else if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
      headers.set("Content-Type", "application/json");
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${resolved}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async invoke<T = unknown>(operationId: string, options: OperationOptions = {}): Promise<T> {
    const endpoint = OrchidClient.findOperation(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method as HttpMethod, endpoint.path, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 5_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /health` — instance health. */
  getHealth(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetHealth", options);
  }

  /** `GET /ready` — instance readiness. */
  getReady(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetReady", options);
  }

  /** `GET /` — top-level routes. */
  getRoutes(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetRoutes", options);
  }

  /** `GET /setup` — onboarding state. */
  getSetup(options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("GetSetup", options);
  }

  /** `POST /query` — run a Flux or InfluxQL query. */
  query(body: unknown, options: OperationOptions = {}): Promise<unknown> {
    return this.invoke("PostQuery", { ...options, body });
  }

  /** `POST /write` — write line protocol into a bucket. */
  write(
    lineProtocol: string,
    params: { org: string; bucket: string; precision?: string },
    options: OperationOptions = {}
  ): Promise<unknown> {
    return this.invoke("PostWrite", {
      ...options,
      query: { org: params.org, bucket: params.bucket, precision: params.precision },
      rawBody: lineProtocol,
      headers: { "Content-Type": "text/plain; charset=utf-8", ...(options.headers ?? {}) },
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
