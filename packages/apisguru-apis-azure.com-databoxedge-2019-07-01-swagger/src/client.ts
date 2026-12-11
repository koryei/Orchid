/**
 * Zero-dependency TypeScript SDK for the Azure Data Box Edge / Data Box Gateway
 * management API (`Microsoft.DataBoxEdge`, api-version `2019-07-01`).
 *
 * Runtime primitives are Web Standards only: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every operation lives in one compact route table, so the
 * request pipeline is written once instead of once per endpoint.
 */
import {
  assertSafePathValue,
  assertSafePayload,
  cleanHeader,
  cleanQueryValue,
  redact,
  sanitize,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Parameters accepted by {@link OrchidClient.send}. */
export type Params = Record<string, unknown>;

/** A JSON object sent as a request body. */
export type JsonObject = Readonly<Record<string, unknown>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
  readonly signal?: AbortSignal;
}

const ROOT = "/providers/Microsoft.DataBoxEdge";
const BOX = `${ROOT}/dataBoxEdgeDevices`;
const SUB = "/subscriptions/{subscriptionId}";
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}`;
const DEVICE = `${GROUP}${BOX}/{deviceName}`;

/** `METHOD path|operationId` rows, one per OpenAPI operation. */
const ROUTES: readonly string[] = [
  `GET ${ROOT}/operations|Operations_List`,
  `GET ${SUB}${BOX}|Devices_ListBySubscription`,
  `GET ${GROUP}${BOX}|Devices_ListByResourceGroup`,
  `DELETE ${DEVICE}|Devices_Delete`,
  `GET ${DEVICE}|Devices_Get`,
  `PATCH ${DEVICE}|Devices_Update`,
  `PUT ${DEVICE}|Devices_CreateOrUpdate`,
  `GET ${DEVICE}/alerts|Alerts_ListByDataBoxEdgeDevice`,
  `GET ${DEVICE}/alerts/{name}|Alerts_Get`,
  `GET ${DEVICE}/bandwidthSchedules|BandwidthSchedules_ListByDataBoxEdgeDevice`,
  `DELETE ${DEVICE}/bandwidthSchedules/{name}|BandwidthSchedules_Delete`,
  `GET ${DEVICE}/bandwidthSchedules/{name}|BandwidthSchedules_Get`,
  `PUT ${DEVICE}/bandwidthSchedules/{name}|BandwidthSchedules_CreateOrUpdate`,
  `POST ${DEVICE}/downloadUpdates|Devices_DownloadUpdates`,
  `POST ${DEVICE}/getExtendedInformation|Devices_GetExtendedInformation`,
  `POST ${DEVICE}/installUpdates|Devices_InstallUpdates`,
  `GET ${DEVICE}/jobs/{name}|Jobs_Get`,
  `GET ${DEVICE}/networkSettings/default|Devices_GetNetworkSettings`,
  `GET ${DEVICE}/nodes|Nodes_ListByDataBoxEdgeDevice`,
  `GET ${DEVICE}/operationsStatus/{name}|OperationsStatus_Get`,
  `GET ${DEVICE}/orders|Orders_ListByDataBoxEdgeDevice`,
  `DELETE ${DEVICE}/orders/default|Orders_Delete`,
  `GET ${DEVICE}/orders/default|Orders_Get`,
  `PUT ${DEVICE}/orders/default|Orders_CreateOrUpdate`,
  `GET ${DEVICE}/roles|Roles_ListByDataBoxEdgeDevice`,
  `DELETE ${DEVICE}/roles/{name}|Roles_Delete`,
  `GET ${DEVICE}/roles/{name}|Roles_Get`,
  `PUT ${DEVICE}/roles/{name}|Roles_CreateOrUpdate`,
  `POST ${DEVICE}/scanForUpdates|Devices_ScanForUpdates`,
  `POST ${DEVICE}/securitySettings/default/update|Devices_CreateOrUpdateSecuritySettings`,
  `GET ${DEVICE}/shares|Shares_ListByDataBoxEdgeDevice`,
  `DELETE ${DEVICE}/shares/{name}|Shares_Delete`,
  `GET ${DEVICE}/shares/{name}|Shares_Get`,
  `PUT ${DEVICE}/shares/{name}|Shares_CreateOrUpdate`,
  `POST ${DEVICE}/shares/{name}/refresh|Shares_Refresh`,
  `GET ${DEVICE}/storageAccountCredentials|StorageAccountCredentials_ListByDataBoxEdgeDevice`,
  `DELETE ${DEVICE}/storageAccountCredentials/{name}|StorageAccountCredentials_Delete`,
  `GET ${DEVICE}/storageAccountCredentials/{name}|StorageAccountCredentials_Get`,
  `PUT ${DEVICE}/storageAccountCredentials/{name}|StorageAccountCredentials_CreateOrUpdate`,
  `GET ${DEVICE}/triggers|Triggers_ListByDataBoxEdgeDevice`,
  `DELETE ${DEVICE}/triggers/{name}|Triggers_Delete`,
  `GET ${DEVICE}/triggers/{name}|Triggers_Get`,
  `PUT ${DEVICE}/triggers/{name}|Triggers_CreateOrUpdate`,
  `GET ${DEVICE}/updateSummary/default|Devices_GetUpdateSummary`,
  `POST ${DEVICE}/uploadCertificate|Devices_UploadCertificate`,
  `GET ${DEVICE}/users|Users_ListByDataBoxEdgeDevice`,
  `DELETE ${DEVICE}/users/{name}|Users_Delete`,
  `GET ${DEVICE}/users/{name}|Users_Get`,
  `PUT ${DEVICE}/users/{name}|Users_CreateOrUpdate`,
];

function toSpec(row: string): EndpointSpec {
  const bar = row.lastIndexOf("|");
  const head = row.slice(0, bar);
  const space = head.indexOf(" ");
  return { method: head.slice(0, space), path: head.slice(space + 1), operationId: row.slice(bar + 1) };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(toSpec);

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redact(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /\/\/|(?:^|\/)\.\.?(?:\/|$)/;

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

function rootOrigin(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return parsed.origin;
}

/**
 * Typed client for the Azure Data Box Edge / Data Box Gateway management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const shares = await client.call("Shares_ListByDataBoxEdgeDevice", {
 *   subscriptionId, resourceGroupName, deviceName,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, ParamValue> = {}): URL {
    const origin = rootOrigin(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (UNSAFE_PATH.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${origin}${relative}`);
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, cleanQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Interpolate `{name}` placeholders, percent-encoding every path value. */
  fill(path: string, params: Params): string {
    return path.replace(/\{(\w+)\}/g, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(assertSafePathValue(name, String(value)));
    });
  }

  /** Execute one endpoint from {@link SDK_ENDPOINTS}. */
  async send(spec: EndpointSpec, params: Params = {}, options: RequestOptions = {}): Promise<unknown> {
    const apiVersion = typeof params.apiVersion === "string" ? params.apiVersion : this.apiVersion;
    const expand = typeof params.expand === "string" ? params.expand : undefined;
    return this.request(
      spec.method,
      this.fill(spec.path, params),
      { "api-version": apiVersion, $expand: expand },
      params.body,
      options
    );
  }

  /** Execute an endpoint by its OpenAPI `operationId`. */
  async call(operationId: string, params: Params = {}, options: RequestOptions = {}): Promise<unknown> {
    const spec = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!spec) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.send(spec, params, options);
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private headerList(): [string, string][] {
    const list: [string, string][] = [];
    for (const [key, value] of Object.entries(this.headers)) {
      list.push([cleanHeader(key), cleanHeader(value)]);
    }
    if (this.accessToken !== undefined) {
      list.push(["Authorization", `Bearer ${cleanHeader(this.accessToken)}`]);
    }
    return list;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, ParamValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    const extra = this.headerList();
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafePayload(body);
      payload = JSON.stringify(sanitize(body));
    }
    const label = `${method} ${path}`;
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of extra) {
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          const message = error instanceof Error ? error.message : "Request failed";
          throw new ApiError(redact(message), 0, undefined);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
