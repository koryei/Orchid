/**
 * Zero-dependency TypeScript SDK for the Mercedes-Benz Car Configurator API
 * (`apisguru-apis-mercedes-benz.com-configurator-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives once in the {@link SDK_ENDPOINTS} route table, the
 * typed methods are generated from it at construction time and all calls go
 * through one generic request function, which keeps the bundle tiny.
 */
import { beginAttempt, isAborted } from "./abort";
import {
  assertSafeHeader,
  assertSafeKey,
  assertSafeRequestPath,
  encodePathParam,
  sanitizeJsonValue,
  scrubSecrets,
} from "./security";
import type {
  AllEquipmentImagesResponse,
  ClientOptions,
  ComponentsImagesResponse,
  EndpointSpec,
  EngineImageResponse,
  EquipmentImageResponse,
  FetchLike,
  Market,
  OnlineCodeResponseBody,
  PaintImageResponse,
  Params,
  ProductGroupsPerMarket,
  QueryValue,
  RequestOptions,
  RimImageResponse,
  TrimImageResponse,
  UpholsteryImageResponse,
  VehicleAlternative,
  VehicleBody,
  VehicleClass,
  VehicleComponentTree,
  VehicleConfiguration,
  VehicleImageResponse,
  VehicleModel,
} from "./types";

export * from "./types";

const BASE_PATH = "/configurator_tryout/v1";

/**
 * 100% of the operations defined in the OpenAPI document.
 * Compact route table: `METHOD path operationId`.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = `GET /markets marketsGET
GET /markets/{marketId} marketGET
GET /markets/{marketId}/bodies bodiesGET
GET /markets/{marketId}/bodies/{bodyId} bodyGET
GET /markets/{marketId}/classes classesGET
GET /markets/{marketId}/classes/{classId} classGET
GET /markets/{marketId}/models modelsGET
GET /markets/{marketId}/models/{modelId} modelGET
GET /markets/{marketId}/models/{modelId}/configurations/initial modelConfigurationsGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId} modelConfigurationGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/alternatives/{componentList} modelConfigurationAlternativesGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components imageComponentsGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/engine imageComponentsEngineGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments imageComponentsEquipmentsGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments/{componentCode} imageComponentsEquipmentsByCodeGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/paint imageComponentsPaintGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/rim imageComponentsRimGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/trim imageComponentsTrimGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/upholstery imageComponentsUpholsteryGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/vehicle imageVehicleGET
GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/selectables modelConfigurationSelectablesGET
POST /markets/{marketId}/onlinecode onlineCodePOST
GET /markets/{marketId}/onlinecode/{onlineCode} onlineCodeGET
GET /markets/{marketId}/productgroups productGroupsGET`
  .split("\n")
  .map((row): EndpointSpec => {
    const [method = "", path = "", operationId = ""] = row.split(" ");
    return { method, path, operationId };
  });

const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

const DEFAULT_BASE_URL = `https://api.mercedes-benz.com${BASE_PATH}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PARAM_PATTERN = /\{([^}]+)\}/g;
const METHOD_SUFFIX = /(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/;
const MAX_RETRY_AFTER_MS = 2_000;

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

/** `marketsGET` -> `marketsGet`, `onlineCodePOST` -> `onlineCodePost`. */
function methodName(operationId: string): string {
  const suffix = METHOD_SUFFIX.exec(operationId)?.[0] ?? "";
  const base = operationId.slice(0, operationId.length - suffix.length);
  const verb = suffix.charAt(0) + suffix.slice(1).toLowerCase();
  return `${base.charAt(0).toLowerCase()}${base.slice(1)}${verb}`;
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
 * Honour `Retry-After` in both of its RFC 9110 forms: delay-seconds or an
 * HTTP-date. Anything unparsable falls back to linear backoff.
 */
function retryAfterMs(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const raw = header.trim();
  if (raw.length === 0) {
    return null;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) {
    return Math.max(0, Math.min(seconds * 1000, MAX_RETRY_AFTER_MS));
  }
  const at = Date.parse(raw);
  if (!Number.isNaN(at)) {
    return Math.max(0, Math.min(at - Date.now(), MAX_RETRY_AFTER_MS));
  }
  return null;
}

function fillPath(path: string, params: Params): string {
  return path.replace(PARAM_PATTERN, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(key, String(value));
  });
}

function toQuery(params: Params, pathParams: ReadonlySet<string>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key);
    if (pathParams.has(key) || key === "body" || value === undefined || value === null) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    } else if (Array.isArray(value)) {
      query[key] = value.map((entry) => String(entry));
    }
  }
  return query;
}

type OperationMethod = (params?: Params, options?: RequestOptions) => Promise<unknown>;

/** Typed operation methods, generated from {@link SDK_ENDPOINTS}. */
export interface OrchidClient {
  marketsGet(params?: Params, options?: RequestOptions): Promise<Market[]>;
  marketGet(params: Params, options?: RequestOptions): Promise<Market>;
  bodiesGet(params: Params, options?: RequestOptions): Promise<VehicleBody[]>;
  bodyGet(params: Params, options?: RequestOptions): Promise<VehicleBody>;
  classesGet(params: Params, options?: RequestOptions): Promise<VehicleClass[]>;
  classGet(params: Params, options?: RequestOptions): Promise<VehicleClass>;
  modelsGet(params: Params, options?: RequestOptions): Promise<VehicleModel[]>;
  modelGet(params: Params, options?: RequestOptions): Promise<VehicleModel>;
  modelConfigurationsGet(params: Params, options?: RequestOptions): Promise<VehicleConfiguration>;
  modelConfigurationGet(params: Params, options?: RequestOptions): Promise<VehicleConfiguration>;
  modelConfigurationAlternativesGet(params: Params, options?: RequestOptions): Promise<VehicleAlternative[]>;
  imageComponentsGet(params: Params, options?: RequestOptions): Promise<ComponentsImagesResponse>;
  imageComponentsEngineGet(params: Params, options?: RequestOptions): Promise<EngineImageResponse>;
  imageComponentsEquipmentsGet(params: Params, options?: RequestOptions): Promise<AllEquipmentImagesResponse>;
  imageComponentsEquipmentsByCodeGet(params: Params, options?: RequestOptions): Promise<EquipmentImageResponse>;
  imageComponentsPaintGet(params: Params, options?: RequestOptions): Promise<PaintImageResponse>;
  imageComponentsRimGet(params: Params, options?: RequestOptions): Promise<RimImageResponse>;
  imageComponentsTrimGet(params: Params, options?: RequestOptions): Promise<TrimImageResponse>;
  imageComponentsUpholsteryGet(params: Params, options?: RequestOptions): Promise<UpholsteryImageResponse>;
  imageVehicleGet(params: Params, options?: RequestOptions): Promise<VehicleImageResponse>;
  modelConfigurationSelectablesGet(params: Params, options?: RequestOptions): Promise<VehicleComponentTree>;
  onlineCodePost(params: Params, options?: RequestOptions): Promise<OnlineCodeResponseBody>;
  onlineCodeGet(params: Params, options?: RequestOptions): Promise<VehicleConfiguration>;
  productGroupsGet(params: Params, options?: RequestOptions): Promise<ProductGroupsPerMarket>;
}

/**
 * Typed client for the Mercedes-Benz Car Configurator API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const markets = await client.marketsGet({ language: "de" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const methods = this as unknown as Record<string, OperationMethod>;
    for (const endpoint of SDK_ENDPOINTS) {
      methods[methodName(endpoint.operationId)] = (params: Params = {}, callOptions: RequestOptions = {}) =>
        this.invoke(endpoint.operationId, params, callOptions, params.body);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeRequestPath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    this.applyQuery(url, query ?? {});
    return url;
  }

  /** Execute any operation of {@link SDK_ENDPOINTS} by its operationId. */
  invoke<T>(operationId: string, params: Params = {}, options: RequestOptions = {}, body?: unknown): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const pathParams = new Set(Array.from(endpoint.path.matchAll(PARAM_PATTERN), (match) => match[1] ?? ""));
    const path = fillPath(endpoint.path, params);
    const query = toQuery(params, pathParams);
    if (this.apiKey !== undefined && this.apiKey !== "") {
      query.apiKey = this.apiKey;
    }
    return this.request<T>(endpoint.method, path, query, options, body);
  }

  private applyQuery(url: URL, query: Record<string, QueryValue>): void {
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
  }

  private secrets(): readonly string[] {
    const secrets: string[] = [];
    if (this.apiKey !== undefined && this.apiKey !== "") {
      secrets.push(this.apiKey);
    }
    for (const [name, value] of Object.entries(this.headers)) {
      if (/authorization|api[-_]?key|token|secret|cookie/i.test(name) && value.length > 0) {
        secrets.push(value);
      }
    }
    return secrets;
  }

  private protectedMessage(message: string): string {
    return scrubSecrets(message, this.secrets());
  }

  /**
   * One request with a per-attempt timeout, caller-abort forwarding and
   * bounded retries. `429/502/503/504` are retried honouring `Retry-After`;
   * network failures and timeouts are retried with linear backoff.
   */
  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const callerSignal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new Error(this.protectedMessage(`${method} ${path} failed: aborted`));
      }
      const scope = beginAttempt(this.timeoutMs, callerSignal);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: scope.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(sanitizeJsonValue(body));
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await this.retryDelay(response.headers.get("Retry-After"), attempt);
          continue;
        }
        throw new ApiError(
          this.protectedMessage(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw new Error(this.protectedMessage(`${method} ${path} failed: aborted`));
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await this.retryDelay(null, attempt);
          continue;
        }
        const message = scope.timedOut()
          ? `Request timed out after ${this.timeoutMs}ms`
          : error instanceof Error
            ? error.message
            : "Request failed";
        throw new Error(this.protectedMessage(`${method} ${path} failed: ${message}`));
      } finally {
        scope.release();
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.protectedMessage(lastError.message));
    }
    throw new Error(this.protectedMessage(`Request failed: ${method} ${path}`));
  }

  private retryDelay(retryAfter: string | null, attempt: number): Promise<void> {
    const headerMs = retryAfterMs(retryAfter);
    const ms = headerMs !== null ? headerMs : this.baseDelayMs * (attempt + 1);
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
