/**
 * Zero-dependency TypeScript SDK for the Security Command Center API
 * (`apisguru-apis-googleapis.com-securitycenter-v1beta2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1beta2/{name}", operationId: "securitycenter.projects.locations.clusters.getContainerThreatDetectionSettings" },
  { method: "PATCH", path: "/v1beta2/{name}", operationId: "securitycenter.projects.locations.clusters.updateContainerThreatDetectionSettings" },
  { method: "GET", path: "/v1beta2/{name}:calculate", operationId: "securitycenter.projects.webSecurityScannerSettings.calculate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Module enablement state shared by every Security Command Center service setting. */
export type EnablementState = "ENABLEMENT_STATE_UNSPECIFIED" | "INHERITED" | "ENABLED" | "DISABLED";

/** Configuration of a single detector module. */
export interface Config {
  readonly moduleEnablementState?: EnablementState;
  readonly value?: Record<string, unknown>;
}

/** Resource capturing the settings for the Container Threat Detection service. */
export interface ContainerThreatDetectionSettings {
  readonly modules?: Record<string, Config>;
  readonly name?: string;
  readonly serviceAccount?: string;
  readonly serviceEnablementState?: EnablementState;
  readonly updateTime?: string;
}

/** Resource capturing the settings for the Web Security Scanner service. */
export interface WebSecurityScannerSettings {
  readonly modules?: Record<string, Config>;
  readonly name?: string;
  readonly serviceEnablementState?: EnablementState;
  readonly updateTime?: string;
}

/** The eleven query parameters Google APIs accept on every operation. */
export interface GlobalParams {
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Parameters of `GET /v1beta2/{name}`. */
export interface GetContainerThreatDetectionSettingsParams extends GlobalParams {
  name: string;
}

/** Parameters of `PATCH /v1beta2/{name}`. */
export interface UpdateContainerThreatDetectionSettingsParams extends GlobalParams {
  name: string;
  updateMask?: string;
  body?: ContainerThreatDetectionSettings;
}

/** Parameters of `GET /v1beta2/{name}:calculate`. */
export interface CalculateWebSecurityScannerSettingsParams extends GlobalParams {
  name: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://securitycenter.googleapis.com";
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

/** Encode one resource-name segment, rejecting traversal and empty segments. */
function encodeSegment(segment: string): string {
  if (segment === "" || segment === "." || segment === "..") {
    throw new Error(`Invalid path segment: "${segment}"`);
  }
  return encodeURIComponent(segment);
}

/** Substitute `{param}` placeholders, preserving `/` inside resource names. */
function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value.split("/").map(encodeSegment).join("/");
  });
}

function globalQuery(params: GlobalParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Security Command Center API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ACCESS_TOKEN });
 * const settings = await client.getContainerThreatDetectionSettings({ name: "projects/1/containerThreatDetectionSettings" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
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

  /** `GET /v1beta2/{name}` — read Container Threat Detection settings. */
  getContainerThreatDetectionSettings(
    params: GetContainerThreatDetectionSettingsParams,
    options: RequestOptions = {}
  ): Promise<ContainerThreatDetectionSettings> {
    const { name, ...globals } = params;
    return this.request<ContainerThreatDetectionSettings>(
      "GET",
      "/v1beta2/{name}",
      { name },
      globalQuery(globals),
      undefined,
      options
    );
  }

  /** `PATCH /v1beta2/{name}` — update Container Threat Detection settings. */
  updateContainerThreatDetectionSettings(
    params: UpdateContainerThreatDetectionSettingsParams,
    options: RequestOptions = {}
  ): Promise<ContainerThreatDetectionSettings> {
    const { name, updateMask, body, ...globals } = params;
    return this.request<ContainerThreatDetectionSettings>(
      "PATCH",
      "/v1beta2/{name}",
      { name },
      { ...globalQuery(globals), updateMask },
      body,
      options
    );
  }

  /** `GET /v1beta2/{name}:calculate` — effective Web Security Scanner settings. */
  calculateWebSecurityScannerSettings(
    params: CalculateWebSecurityScannerSettingsParams,
    options: RequestOptions = {}
  ): Promise<WebSecurityScannerSettings> {
    const { name, ...globals } = params;
    return this.request<WebSecurityScannerSettings>(
      "GET",
      "/v1beta2/{name}:calculate",
      { name },
      globalQuery(globals),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const effectiveQuery: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && effectiveQuery.key === undefined) {
      effectiveQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, effectiveQuery);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
