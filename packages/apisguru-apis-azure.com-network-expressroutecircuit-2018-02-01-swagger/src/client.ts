/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-02-01-swagger`).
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
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** API root taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version sent as the required `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2018-02-01";

const CIRCUITS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";

/**
 * Compact `[path, methods]` table mirroring the OpenAPI document exactly:
 * every `(METHOD, path)` pair of the specification appears once.
 */
const ENDPOINT_TABLE: readonly (readonly [string, string])[] = [
  ["/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits", "get"],
  ["/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders", "get"],
  ["/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits", "get"],
  [CIRCUITS, "delete,get,patch,put"],
  [`${CIRCUITS}/authorizations`, "get"],
  [`${CIRCUITS}/authorizations/{authorizationName}`, "delete,get,put"],
  [`${CIRCUITS}/peerings`, "get"],
  [`${CIRCUITS}/peerings/{peeringName}`, "delete,get,put"],
  [`${CIRCUITS}/peerings/{peeringName}/arpTables/{devicePath}`, "post"],
  [`${CIRCUITS}/peerings/{peeringName}/connections/{connectionName}`, "delete,get,put"],
  [`${CIRCUITS}/peerings/{peeringName}/routeTables/{devicePath}`, "post"],
  [`${CIRCUITS}/peerings/{peeringName}/routeTablesSummary/{devicePath}`, "post"],
  [`${CIRCUITS}/peerings/{peeringName}/stats`, "get"],
  [`${CIRCUITS}/stats`, "get"],
];

/** Operation ids of the OpenAPI document keyed by `METHOD path`. */
const OPERATION_IDS: Readonly<Record<string, string>> = {
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits":
    "ExpressRouteCircuits_ListAll",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders":
    "ExpressRouteServiceProviders_List",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits":
    "ExpressRouteCircuits_List",
  [`DELETE ${CIRCUITS}`]: "ExpressRouteCircuits_Delete",
  [`GET ${CIRCUITS}`]: "ExpressRouteCircuits_Get",
  [`PATCH ${CIRCUITS}`]: "ExpressRouteCircuits_UpdateTags",
  [`PUT ${CIRCUITS}`]: "ExpressRouteCircuits_CreateOrUpdate",
  [`GET ${CIRCUITS}/authorizations`]: "ExpressRouteCircuitAuthorizations_List",
  [`DELETE ${CIRCUITS}/authorizations/{authorizationName}`]: "ExpressRouteCircuitAuthorizations_Delete",
  [`GET ${CIRCUITS}/authorizations/{authorizationName}`]: "ExpressRouteCircuitAuthorizations_Get",
  [`PUT ${CIRCUITS}/authorizations/{authorizationName}`]: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  [`GET ${CIRCUITS}/peerings`]: "ExpressRouteCircuitPeerings_List",
  [`DELETE ${CIRCUITS}/peerings/{peeringName}`]: "ExpressRouteCircuitPeerings_Delete",
  [`GET ${CIRCUITS}/peerings/{peeringName}`]: "ExpressRouteCircuitPeerings_Get",
  [`PUT ${CIRCUITS}/peerings/{peeringName}`]: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  [`POST ${CIRCUITS}/peerings/{peeringName}/arpTables/{devicePath}`]: "ExpressRouteCircuits_ListArpTable",
  [`DELETE ${CIRCUITS}/peerings/{peeringName}/connections/{connectionName}`]: "ExpressRouteCircuitConnections_Delete",
  [`GET ${CIRCUITS}/peerings/{peeringName}/connections/{connectionName}`]: "ExpressRouteCircuitConnections_Get",
  [`PUT ${CIRCUITS}/peerings/{peeringName}/connections/{connectionName}`]:
    "ExpressRouteCircuitConnections_CreateOrUpdate",
  [`POST ${CIRCUITS}/peerings/{peeringName}/routeTables/{devicePath}`]: "ExpressRouteCircuits_ListRoutesTable",
  [`POST ${CIRCUITS}/peerings/{peeringName}/routeTablesSummary/{devicePath}`]:
    "ExpressRouteCircuits_ListRoutesTableSummary",
  [`GET ${CIRCUITS}/peerings/{peeringName}/stats`]: "ExpressRouteCircuits_GetPeeringStats",
  [`GET ${CIRCUITS}/stats`]: "ExpressRouteCircuits_GetStats",
};

function fallbackOperationId(method: string, path: string): string {
  const cleaned = path
    .split("/")
    .filter((segment) => segment !== "")
    .map((segment) => {
      const param = /^\{(.+)\}$/.exec(segment);
      return param ? `by_${param[1] ?? ""}` : segment;
    })
    .join("_")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${method.toLowerCase()}_${cleaned === "" ? "root" : cleaned}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.flatMap(([path, methods]) =>
  methods.split(",").map((method) => ({
    method: method.toUpperCase(),
    path,
    operationId: OPERATION_IDS[`${method.toUpperCase()} ${path}`] ?? fallbackOperationId(method, path),
  }))
);

/** Path parameter names required by a path template, in declaration order. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name !== "");
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Reject CRLF sequences that would allow header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Percent-encode a path parameter, rejecting traversal payloads.
 *
 * Azure Resource Manager identifiers legitimately contain `/` separators, so
 * each segment is encoded individually while `..` segments, backslashes and
 * control characters stay rejected.
 */
export function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.split("/").includes("..") || raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Value accepted as a request body. */
export type BodyValue = unknown;

/** Per-call options for {@link OrchidClient.request}. */
export interface RequestOptions {
  /** Values for the `{placeholders}` of the path template. */
  path?: Record<string, PathValue>;
  /** Query-string parameters; arrays are joined with commas. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: BodyValue;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller supplied abort signal, forwarded to `fetch`. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Value of the required `api-version` query parameter (default `2018-02-01`). */
  apiVersion?: string;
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
 * Typed client for the Azure Network ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const circuits = await client.request(
 *   "GET",
 *   "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
 *   { path: { subscriptionId: "sub-1" } }
 * );
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path, filling path parameters. */
  buildUrl(pathTemplate: string, pathParams?: Record<string, PathValue>, query?: Record<string, QueryValue>): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = `/${resolved}`.replace(/\/{2,}/g, "/");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /** Execute one OpenAPI operation. */
  async request<T = unknown>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.path, options.query);
    const upperMethod = method.toUpperCase();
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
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
