/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub API
 * (`apisguru-apis-azure.com-iothub-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every OpenAPI operation is one compact row of `ROWS`, so the whole surface
 * is table-driven and the minified bundle stays tiny.
 */

import { isSafePathValue, redact, redactValue, sanitizeHeaderName, sanitizeHeaderValue } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row per operation: `<METHOD> <path> <operationId>`. */
const ROWS: readonly string[] = [
  "GET /providers/Microsoft.Devices/operations Operations_List",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs IotHubResource_ListBySubscription",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability IotHubResource_CheckNameAvailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages ResourceProviderCommon_GetSubscriptionQuota",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs IotHubResource_ListByResourceGroup",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall IotHubResource_TestAllRoutes",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testnew IotHubResource_TestRoute",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routingEndpointsHealth IotHubResource_GetEndpointHealth",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName} IotHubResource_Delete",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName} IotHubResource_Get",
  "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName} IotHubResource_Update",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName} IotHubResource_CreateOrUpdate",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys IotHubResource_GetKeysForKeyName",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats IotHubResource_GetStats",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates Certificates_ListByIotHub",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName} Certificates_Delete",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName} Certificates_Get",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName} Certificates_CreateOrUpdate",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode Certificates_GenerateVerificationCode",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify Certificates_Verify",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups IotHubResource_ListEventHubConsumerGroups",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name} IotHubResource_DeleteEventHubConsumerGroup",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name} IotHubResource_GetEventHubConsumerGroup",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name} IotHubResource_CreateEventHubConsumerGroup",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices IotHubResource_ExportDevices",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices IotHubResource_ImportDevices",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs IotHubResource_ListJobs",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId} IotHubResource_GetJob",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys IotHubResource_ListKeys",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics IotHubResource_GetQuotaMetrics",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus IotHubResource_GetValidSkus",
];

function toSpec(row: string): EndpointSpec {
  const first = row.indexOf(" ");
  const second = row.indexOf(" ", first + 1);
  return {
    method: row.slice(0, first),
    path: row.slice(first + 1, second),
    operationId: row.slice(second + 1),
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(toSpec);

const BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, entry] as const)
);

/** Names of the `{param}` placeholders of an OpenAPI path template. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Recursive JSON value returned by the Azure IoT Hub REST API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

/** JSON object returned by the Azure IoT Hub REST API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version sent as the `api-version` query parameter. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
  ifMatch?: string;
}

/** Low-level request parameters used by every operation. */
export interface CallParams extends RequestOptions {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = redactValue(body);
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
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

/** Normalise a configured base URL, rejecting credentials and non-HTTP schemes. */
function normalizeBase(baseUrl: string): string {
  if (sanitizeHeaderValue(baseUrl) !== baseUrl) {
    throw new Error("Invalid base URL");
  }
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  return trimmed;
}

/** Message of an arbitrary thrown value, with secrets masked. */
function messageOf(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Request failed";
  return redact(raw);
}

/** True when the caller signal has already fired (kept out of line, so TS cannot narrow it). */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

/**
 * Typed client for the Azure IoT Hub API.
 *
 * @example
 * const client = new OrchidClient();
 * const hubs = await client.call("IotHubResource_ListBySubscription", { path: { subscriptionId: "sub-id" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up one operation of the manifest by its OpenAPI operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = BY_ID.get(operationId);
    if (found === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute one OpenAPI operation by its operation id. */
  call<T = JsonValue>(operationId: string, params: CallParams = {}): Promise<T> {
    const spec = this.endpoint(operationId);
    return this.request<T>(spec.method, spec.path, params);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = normalizeBase(this.baseUrl);
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    if (path.startsWith("//") || path.includes("\\")) {
      throw new Error("Invalid endpoint path");
    }
    const url = new URL(`${base}${path}`);
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeHeaderName(key), String(value));
      }
    }
    return url;
  }

  /** Expand `{param}` placeholders of an OpenAPI path template. */
  expandPath(template: string, params: Record<string, string> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = Object.prototype.hasOwnProperty.call(params, name) ? params[name] : undefined;
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (!isSafePathValue(value)) {
        throw new Error(`Unsafe path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /**
   * Execute one OpenAPI operation.
   *
   * A caller abort is terminal (never retried), a per-attempt timeout and a
   * network failure are retried, and 429/502/503/504 honour `Retry-After`.
   */
  async request<T = JsonValue>(method: string, pathTemplate: string, params: CallParams = {}): Promise<T> {
    const callerSignal = params.signal;
    if (isAborted(callerSignal)) {
      throw new Error("Request aborted");
    }
    const path = this.expandPath(pathTemplate, params.path);
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
      ...params.query,
    };
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (params.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(params.ifMatch));
        }
        let body: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        if (isAborted(callerSignal)) {
          throw new Error("Request aborted");
        }
        const text = await response.text();
        if (isAborted(callerSignal)) {
          throw new Error("Request aborted");
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${pathTemplate}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw new Error("Request aborted");
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(messageOf(error));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(messageOf(lastError));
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
