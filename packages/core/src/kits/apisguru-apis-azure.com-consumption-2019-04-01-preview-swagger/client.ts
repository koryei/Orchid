/**
 * Client engine for the Azure Consumption Management API (2019-04-01-preview).
 *
 * All transport concerns live here so the package keeps only its public
 * surface: same-origin URL building, path-parameter sanitising, header
 * validation, bounded and sanitised payloads, timeouts with abort forwarding,
 * `Retry-After`-aware retries, single-flight token refresh and secret
 * redaction.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_ROWS, SDK_ENDPOINTS, type EndpointRow } from "./endpoints";
import type {
  AggregatedCostByBillingPeriodParams,
  AggregatedCostParams,
  Balance,
  BillingAccountScope,
  BillingPeriodScope,
  Budget,
  BudgetScope,
  BudgetsListResult,
  ChargeSummary,
  CreateBudgetParams,
  DownloadUsageDetailsParams,
  ForecastsListResult,
  ListChargesParams,
  ListForecastsParams,
  ListMarketplacesParams,
  ListReservationDetailsByReservationParams,
  ListReservationDetailsParams,
  ListReservationRecommendationsParams,
  ListReservationSummariesByReservationParams,
  ListReservationSummariesParams,
  ListUsageDetailsParams,
  ManagementGroupAggregatedCostResult,
  MarketplacesListResult,
  OperationListResult,
  PriceSheetByBillingPeriodParams,
  PriceSheetParams,
  PriceSheetResult,
  QueryValue,
  ReservationDetailsListResult,
  ReservationRecommendationsListResult,
  ReservationSummariesListResult,
  RetryOptions,
  ScopeParams,
  SubscriptionScope,
  TagsResult,
  UsageDetailsDownloadResponse,
  UsageDetailsListResult,
} from "./types";

export { SDK_ENDPOINTS };

/** Options accepted by {@link ConsumptionClient}. */
export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  authHeader?: string;
  authToken?: () => Promise<string>;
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
const DEFAULT_API_VERSION = "2019-04-01-preview";
const MAX_PATH_PARAM_LENGTH = 1024;
const MAX_QUERY_VALUE_LENGTH = 2048;
const MAX_HEADER_VALUE_LENGTH = 4096;
const MAX_RESPONSE_LENGTH = 4_000_000;
const MAX_PAYLOAD_DEPTH = 8;
const MAX_PAYLOAD_NODES = 4000;
const SEGMENT_PATTERN = /^[A-Za-z0-9._~@()+,;=:$!*'-]+$/;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set(["host", "connection", "content-length", "transfer-encoding"]);
const SECRET_KEY_PATTERN = /(?:token|secret|password|authorization|api[-_]?key|credential)/i;

/** SDK parameter name to wire query parameter name. */
const PARAM_QUERY: Readonly<Record<string, string>> = {
  filter: "$filter",
  expand: "$expand",
  skipToken: "$skiptoken",
  top: "$top",
};

/** Scrubs bearer tokens, API keys and secret-looking JSON fields from text. */
export function redact(text: string): string {
  return text
    .replace(/bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\b(?:sk|pk|tok)[-_][A-Za-z0-9._-]{6,}\b/g, "[REDACTED]")
    .replace(/\b(?:ghp|gho|xox[abp])[-_][A-Za-z0-9._-]{6,}\b/g, "[REDACTED]")
    .replace(
      /("(?:access_token|refresh_token|token|authorization|client_secret|api_key|apikey)"\s*:\s*)"[^"]*"/gi,
      '$1"[REDACTED]"'
    );
}

function hasControlChars(text: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(text);
}

/** Rejects traversal, encoded separators, control characters, then encodes each segment. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Unsafe path parameter: ${redact(raw)}`);
  }
  if (raw.includes("\\") || hasControlChars(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${redact(raw)}`);
  }
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    let decoded = segment;
    if (segment.includes("%")) {
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        throw new Error(`Unsafe path parameter: ${redact(raw)}`);
      }
    }
    if (
      decoded.length === 0 ||
      decoded === "." ||
      decoded.includes("..") ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      !SEGMENT_PATTERN.test(decoded)
    ) {
      throw new Error(`Unsafe path parameter: ${redact(raw)}`);
    }
    encoded.push(encodeURIComponent(decoded));
  }
  return encoded.join("/");
}

/** Substitutes every `{param}` placeholder of a path template. */
export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  if (normalized.includes("://") || !normalized.startsWith("/")) {
    throw new Error(`Unsafe path template: ${redact(normalized)}`);
  }
  return normalized;
}

function sanitizeQueryValue(key: string, value: QueryValue): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(`Invalid numeric query value for ${key}`);
    }
    return String(value);
  }
  if (typeof value !== "string") {
    throw new Error(`Invalid query value type for ${key}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Invalid control character in query value for ${key}`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query value for ${key} exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
  }
  return value;
}

/** Validates header names/values and rejects CRLF injection plus hop-by-hop overrides. */
export function sanitizeHeaders(headers: Record<string, string>): Headers {
  const out = new Headers();
  for (const [rawName, rawValue] of Object.entries(headers)) {
    const name = String(rawName).trim();
    if (!HEADER_NAME_PATTERN.test(name) || FORBIDDEN_HEADERS.has(name.toLowerCase())) {
      throw new Error(`Invalid header name: ${redact(name)}`);
    }
    const value = String(rawValue);
    if (/[\r\n\u0000]/.test(value)) {
      throw new Error("Invalid CRLF sequence in header value");
    }
    if (value.length > MAX_HEADER_VALUE_LENGTH) {
      throw new Error(`Header value for ${name} is too long`);
    }
    out.set(name, value);
  }
  return out;
}

function parseBaseUrl(baseUrl: string): URL {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!base.hostname || base.username || base.password) {
    throw new Error("Invalid base URL host or credentials");
  }
  return base;
}

/** Deep-scans a JSON payload for prototype-pollution keys, cycles and DoS shapes. */
export function assertSafePayload(value: unknown): void {
  const budget = { nodes: 0 };
  const seen = new WeakSet<object>();

  const walk = (node: unknown, depth: number): void => {
    budget.nodes += 1;
    if (budget.nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload exceeds maximum size");
    }
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload exceeds maximum nesting depth");
    }
    if (node === null || typeof node !== "object") return;
    const asObject = node as object;
    if (seen.has(asObject)) {
      throw new Error("Payload contains a circular reference");
    }
    seen.add(asObject);
    if (Array.isArray(asObject)) {
      for (const item of asObject) walk(item, depth + 1);
    } else {
      for (const [key, child] of Object.entries(asObject)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Payload contains forbidden key: ${key}`);
        }
        walk(child, depth + 1);
      }
    }
    seen.delete(asObject);
  };

  walk(value, 0);
}

function stripUnsafe(value: unknown): unknown {
  if (typeof value === "string") {
    return redact(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripUnsafe(entry));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      out[key] = SECRET_KEY_PATTERN.test(key) ? "[REDACTED]" : stripUnsafe(child);
    }
    return out;
  }
  return value;
}

/** Parses a response body safely: size-capped, sanitized, malformed JSON becomes an ApiError. */
export function parseJsonResponse<T>(text: string, status: number): T {
  if (text.length > MAX_RESPONSE_LENGTH) {
    throw new ApiError("Response body exceeds maximum size", status, undefined);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ApiError(`Malformed JSON response (${status})`, status, redact(text.slice(0, 200)));
  }
  return stripUnsafe(parsed) as T;
}

function errorFromResponse(status: number, text: string): ApiError {
  let body: unknown = undefined;
  if (text.length > 0) {
    try {
      body = stripUnsafe(JSON.parse(text));
    } catch {
      body = redact(text.slice(0, 200));
    }
  }
  return new ApiError(`HTTP ${status}`, status, body);
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed operation surface installed on {@link ConsumptionClient}. */
export interface ConsumptionOperations {
  getBalanceForBillingPeriodByBillingAccount(params: BillingPeriodScope): Promise<Balance | undefined>;
  getBalanceByBillingAccount(params: BillingAccountScope): Promise<Balance | undefined>;
  listReservationDetailsByReservationOrder(
    params: ListReservationDetailsParams
  ): Promise<ReservationDetailsListResult | undefined>;
  listReservationSummariesByReservationOrder(
    params: ListReservationSummariesParams
  ): Promise<ReservationSummariesListResult | undefined>;
  listReservationDetailsByReservationOrderAndReservation(
    params: ListReservationDetailsByReservationParams
  ): Promise<ReservationDetailsListResult | undefined>;
  listReservationSummariesByReservationOrderAndReservation(
    params: ListReservationSummariesByReservationParams
  ): Promise<ReservationSummariesListResult | undefined>;
  listOperations(): Promise<OperationListResult | undefined>;
  getAggregatedCostForBillingPeriodByManagementGroup(
    params: AggregatedCostByBillingPeriodParams
  ): Promise<ManagementGroupAggregatedCostResult | undefined>;
  getAggregatedCostByManagementGroup(
    params: AggregatedCostParams
  ): Promise<ManagementGroupAggregatedCostResult | undefined>;
  getPriceSheetByBillingPeriod(params: PriceSheetByBillingPeriodParams): Promise<PriceSheetResult | undefined>;
  listForecasts(params: ListForecastsParams): Promise<ForecastsListResult | undefined>;
  getPriceSheet(params: PriceSheetParams): Promise<PriceSheetResult | undefined>;
  listReservationRecommendations(
    params: ListReservationRecommendationsParams
  ): Promise<ReservationRecommendationsListResult | undefined>;
  listBudgets(params: ScopeParams): Promise<BudgetsListResult | undefined>;
  deleteBudget(params: BudgetScope): Promise<void>;
  getBudget(params: BudgetScope): Promise<Budget | undefined>;
  createOrUpdateBudget(params: CreateBudgetParams): Promise<Budget | undefined>;
  listCharges(params: ListChargesParams): Promise<ChargeSummary | undefined>;
  listMarketplaces(params: ListMarketplacesParams): Promise<MarketplacesListResult | undefined>;
  getTags(params: ScopeParams): Promise<TagsResult | undefined>;
  listUsageDetails(params: ListUsageDetailsParams): Promise<UsageDetailsListResult | undefined>;
  downloadUsageDetails(
    params: DownloadUsageDetailsParams
  ): Promise<UsageDetailsDownloadResponse | undefined>;
}

/** Runtime shape of one table-driven SDK method. */
export type OperationDispatch = (input?: Record<string, unknown>) => Promise<unknown>;

/** Client for the Azure Consumption Management API. */
export class ConsumptionClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;
  private readonly authHeader: string;
  private readonly authToken: (() => Promise<string>) | undefined;
  private refreshPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authHeader = options.authHeader ?? "Authorization";
    this.authToken = options.authToken;
    const self = this as unknown as Record<string, OperationDispatch>;
    for (const row of ENDPOINT_ROWS) {
      self[row[3]] = (input = {}) => this.dispatch(row, input);
    }
  }

  /** Maps a flat argument bag onto path parameters, query parameters and a JSON body. */
  async dispatch(row: EndpointRow, input: Record<string, unknown> = {}): Promise<unknown> {
    const template = row[1];
    const pathParams: Record<string, string> = {};
    const query: Record<string, QueryValue> = {};
    let body: unknown;
    for (const [key, value] of Object.entries(input)) {
      if (key === "body") {
        body = value;
        continue;
      }
      if (template.includes(`{${key}}`)) {
        pathParams[key] = requireValue(key, typeof value === "string" ? value : String(value));
        continue;
      }
      query[PARAM_QUERY[key] ?? key] = value as QueryValue;
    }
    for (const entry of row[5]) {
      if (entry.startsWith("!")) {
        const name = entry.slice(1);
        requireValue(name, String(input[name] ?? ""));
      }
    }
    if (row[6] && (body === undefined || body === null)) {
      throw new Error("body is required");
    }
    return this.request(row[0], buildPath(template, pathParams), query, body);
  }

  private buildUrl(path: string, query: Record<string, QueryValue>): string {
    const base = parseBaseUrl(this.baseUrl);
    if (hasControlChars(this.apiVersion)) {
      throw new Error("Invalid api-version");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin || url.hostname !== base.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      const safe = sanitizeQueryValue(key, value);
      if (safe !== undefined && safe !== "") {
        url.searchParams.set(key, safe);
      }
    }
    return url.toString();
  }

  private async resolveAuthToken(): Promise<string> {
    const provider = this.authToken;
    if (!provider) return "";
    if (this.refreshPromise === null) {
      const pending = (async (): Promise<string> => {
        const token = await provider();
        const value = typeof token === "string" ? token : String(token);
        if (/[\r\n\u0000]/.test(value)) {
          throw new Error("Invalid CRLF sequence in auth token");
        }
        if (value.length > MAX_HEADER_VALUE_LENGTH) {
          throw new Error("Auth token is too long");
        }
        return value;
      })();
      this.refreshPromise = pending;
      pending.then(
        () => {
          if (this.refreshPromise === pending) this.refreshPromise = null;
        },
        () => {
          if (this.refreshPromise === pending) this.refreshPromise = null;
        }
      );
    }
    return this.refreshPromise;
  }

  private async buildHeaders(hasBody: boolean): Promise<Headers> {
    const headers = sanitizeHeaders(this.headers);
    if (this.authToken) {
      const token = await this.resolveAuthToken();
      if (token.length > 0) {
        headers.set(this.authHeader, token);
      }
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private serializeBody(body: unknown): string {
    assertSafePayload(body);
    let text: string | undefined;
    try {
      text = JSON.stringify(body);
    } catch {
      throw new Error("Request body is not serializable");
    }
    if (text === undefined) {
      throw new Error("Request body is not serializable");
    }
    return text;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : this.serializeBody(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = await this.buildHeaders(payload !== undefined);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          if (text.length === 0) {
            return undefined as T;
          }
          return parseJsonResponse<T>(text, response.status);
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw errorFromResponse(response.status, text);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }
}

/** Typed operation surface merged into the client class. */
export interface ConsumptionClient extends ConsumptionOperations {}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
