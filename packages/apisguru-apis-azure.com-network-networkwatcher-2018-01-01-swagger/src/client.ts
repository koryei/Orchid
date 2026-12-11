/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-01-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact route table and the typed method surface is
 * generated from it at load time, which keeps the minified bundle tiny.
 */
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  MethodName,
  OperationMeta,
  PathParams,
  PathValue,
  RequestOptions,
  ResponseEnvelope,
} from "./types";

export * from "./types";

const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const W = `${G}/providers/Microsoft.Network/networkWatchers`;
const N = `${W}/{networkWatcherName}`;
const C = `${N}/connectionMonitors/{connectionMonitorName}`;
const P = `${N}/packetCaptures/{packetCaptureName}`;

/** Compact route table: `verb|path template|operationId`, one row per OpenAPI operation. */
const TABLE: readonly string[] = [
  `GET|${S}/providers/Microsoft.Network/networkWatchers|NetworkWatchers_ListAll`,
  `GET|${W}|NetworkWatchers_List`,
  `DELETE|${N}|NetworkWatchers_Delete`,
  `GET|${N}|NetworkWatchers_Get`,
  `PATCH|${N}|NetworkWatchers_UpdateTags`,
  `PUT|${N}|NetworkWatchers_CreateOrUpdate`,
  `POST|${N}/availableProvidersList|NetworkWatchers_ListAvailableProviders`,
  `POST|${N}/azureReachabilityReport|NetworkWatchers_GetAzureReachabilityReport`,
  `POST|${N}/configureFlowLog|NetworkWatchers_SetFlowLogConfiguration`,
  `GET|${N}/connectionMonitors|ConnectionMonitors_List`,
  `DELETE|${C}|ConnectionMonitors_Delete`,
  `GET|${C}|ConnectionMonitors_Get`,
  `PUT|${C}|ConnectionMonitors_CreateOrUpdate`,
  `POST|${C}/query|ConnectionMonitors_Query`,
  `POST|${C}/start|ConnectionMonitors_Start`,
  `POST|${C}/stop|ConnectionMonitors_Stop`,
  `POST|${N}/connectivityCheck|NetworkWatchers_CheckConnectivity`,
  `POST|${N}/ipFlowVerify|NetworkWatchers_VerifyIPFlow`,
  `POST|${N}/nextHop|NetworkWatchers_GetNextHop`,
  `GET|${N}/packetCaptures|PacketCaptures_List`,
  `DELETE|${P}|PacketCaptures_Delete`,
  `GET|${P}|PacketCaptures_Get`,
  `PUT|${P}|PacketCaptures_Create`,
  `POST|${P}/queryStatus|PacketCaptures_GetStatus`,
  `POST|${P}/stop|PacketCaptures_Stop`,
  `POST|${N}/queryFlowLogStatus|NetworkWatchers_GetFlowLogStatus`,
  `POST|${N}/queryTroubleshootResult|NetworkWatchers_GetTroubleshootingResult`,
  `POST|${N}/securityGroupView|NetworkWatchers_GetVMSecurityRules`,
  `POST|${N}/topology|NetworkWatchers_GetTopology`,
  `POST|${N}/troubleshoot|NetworkWatchers_GetTroubleshooting`,
];

/** Verbs that carry a JSON request body for this API. */
const BODY_VERBS = new Set<string>(["PUT", "PATCH"]);

/** Operations whose POST variant also accepts a JSON request body. */
const BODY_IDS = new Set<string>([
  "NetworkWatchers_ListAvailableProviders",
  "NetworkWatchers_GetAzureReachabilityReport",
  "NetworkWatchers_SetFlowLogConfiguration",
  "NetworkWatchers_CheckConnectivity",
  "NetworkWatchers_VerifyIPFlow",
  "NetworkWatchers_GetNextHop",
  "NetworkWatchers_GetFlowLogStatus",
  "NetworkWatchers_GetTroubleshootingResult",
  "NetworkWatchers_GetVMSecurityRules",
  "NetworkWatchers_GetTopology",
  "NetworkWatchers_GetTroubleshooting",
]);

/** `NetworkWatchers_ListAll` -> `networkWatchersListAll`. */
function methodName(operationId: string): MethodName {
  const [group, action] = operationId.split("_") as [string, string];
  const head = group.charAt(0).toLowerCase() + group.slice(1);
  const tail = action.charAt(0).toUpperCase() + action.slice(1);
  return `${head}${tail}` as MethodName;
}

/** Every operation of the OpenAPI document with its generated method name. */
export const OPERATIONS: readonly OperationMeta[] = TABLE.map((row) => {
  const [method, path, operationId] = row.split("|") as [string, string, string];
  return {
    method,
    path,
    operationId,
    hasBody: BODY_VERBS.has(method) || BODY_IDS.has(operationId),
  };
});

const OPERATION_BY_NAME = new Map<string, OperationMeta>(
  OPERATIONS.map((operation) => [methodName(operation.operationId), operation])
);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** Look up one operation by its generated method name. */
export function operationFor(name: string): OperationMeta | undefined {
  return OPERATION_BY_NAME.get(name);
}

/** Placeholder names (`subscriptionId`, ...) used by a path template. */
export function pathParamNames(template: string): readonly string[] {
  return Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] as string);
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE = new Set([429, 502, 503, 504]);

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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\0")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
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

/** Parameters accepted by a generated method: path placeholders plus an optional body. */
export type Params = { readonly body?: unknown } & Readonly<Record<string, unknown>>;

/** Generated method surface, merged into {@link OrchidClient} below. */
export type ApiMethods = {
  readonly [Name in MethodName]: (params: Params, options?: RequestOptions) => Promise<unknown>;
};

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watcher = await client.networkWatchersGet({ subscriptionId: "sub", resourceGroupName: "rg", networkWatcherName: "nw1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = Object.prototype.hasOwnProperty.call(pathParams, key) ? pathParams[key] : undefined;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** Invoke one operation from the route table by generated method name. */
  async call(name: MethodName, params: Params = {}, options: RequestOptions = {}): Promise<unknown> {
    const operation = OPERATION_BY_NAME.get(name);
    if (!operation) {
      throw new Error(`Unknown operation: ${name}`);
    }
    const response = await this.request(operation, params as PathParams, params.body, options);
    return response.data;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request(
    operation: OperationMeta,
    pathParams: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<ResponseEnvelope<unknown>> {
    const { method, path } = operation;
    const url = this.buildUrl(path, pathParams);
    url.searchParams.set("api-version", options.apiVersion ?? this.apiVersion);
    const hasBody = body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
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

/** The route table is installed on the prototype, so the class also carries its methods. */
export interface OrchidClient extends ApiMethods {}

const CLIENT_PROTO = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const name of OPERATION_BY_NAME.keys()) {
  CLIENT_PROTO[name] = function method(
    this: OrchidClient,
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(name as MethodName, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
