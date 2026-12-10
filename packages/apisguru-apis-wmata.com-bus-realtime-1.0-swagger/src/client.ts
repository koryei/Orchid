/**
 * Zero-dependency TypeScript SDK for the WMATA Real-Time Bus Predictions API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface NextBusPrediction {
  DirectionNum?: string;
  DirectionText?: string;
  Minutes?: number;
  RouteID?: string;
  TripID?: string;
  VehicleID?: string;
}

export interface NextBusResponse {
  Predictions: NextBusPrediction[];
  StopName?: string;
}

export interface PredictionsParams {
  /** 7-digit regional stop ID. */
  StopID: string;
}

export type ApiKeyLocation = "header" | "query";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  apiKeyLocation?: ApiKeyLocation;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/Predictions", operationId: "5476365e031f5909e4fe331e" },
  { method: "GET", path: "/json/jPredictions", operationId: "5476365e031f5909e4fe331d" },
];

export const DEFAULT_BASE_URL = "https://api.wmata.com/NextBusService.svc";

const STOP_ID_PATTERN = /^\d{1,12}$/;

export function normalizeStopId(value: string): string {
  const trimmed = value.trim();
  if (!STOP_ID_PATTERN.test(trimmed)) {
    throw new Error("StopID must be a numeric regional stop ID (digits only, 1 to 12 characters)");
  }
  return trimmed;
}

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function tagText(xml: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(xml);
  const captured = match?.[1];
  if (captured === undefined) return undefined;
  const trimmed = decodeXmlEntities(captured.trim());
  return trimmed === "" ? undefined : trimmed;
}

function toText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = toText(value);
  if (text === undefined) return undefined;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function compact<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) out[key] = entry;
  }
  return out as T;
}

export function normalizePrediction(item: unknown): NextBusPrediction {
  const record = item !== null && typeof item === "object" ? (item as Record<string, unknown>) : {};
  return compact<NextBusPrediction>({
    DirectionNum: toText(record.DirectionNum),
    DirectionText: toText(record.DirectionText),
    Minutes: toNumber(record.Minutes),
    RouteID: toText(record.RouteID),
    TripID: toText(record.TripID),
    VehicleID: toText(record.VehicleID),
  });
}

export function normalizeNextBusResponse(raw: unknown): NextBusResponse {
  const record = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const list = Array.isArray(record.Predictions) ? record.Predictions : [];
  const predictions = list.map((item) => normalizePrediction(item));
  const stopName = toText(record.StopName);
  return compact<NextBusResponse>({
    Predictions: predictions,
    StopName: stopName,
  }) as NextBusResponse;
}

export function parseNextBusXml(xml: string): NextBusResponse {
  const predictions: NextBusPrediction[] = [];
  const blockPattern = /<NextBusPrediction>([\s\S]*?)<\/NextBusPrediction>/g;
  let match: RegExpExecArray | null = blockPattern.exec(xml);
  while (match !== null) {
    const block = match[1] ?? "";
    predictions.push(
      normalizePrediction({
        DirectionNum: tagText(block, "DirectionNum"),
        DirectionText: tagText(block, "DirectionText"),
        Minutes: tagText(block, "Minutes"),
        RouteID: tagText(block, "RouteID"),
        TripID: tagText(block, "TripID"),
        VehicleID: tagText(block, "VehicleID"),
      })
    );
    match = blockPattern.exec(xml);
  }
  const stopName = tagText(xml, "StopName");
  const response: NextBusResponse = { Predictions: predictions };
  if (stopName !== undefined) response.StopName = stopName;
  return response;
}

function errorMessageFromBody(body: string): string | undefined {
  const xmlMessage = tagText(body, "Message");
  if (xmlMessage !== undefined) return xmlMessage;
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed !== null && typeof parsed === "object") {
      const record = parsed as Record<string, unknown>;
      const message = toText(record.Message) ?? toText(record.message);
      if (message !== undefined) return message;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export class WmataBusRealtimeClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyLocation: ApiKeyLocation;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyLocation = options.apiKeyLocation ?? "header";
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private withAuth(query: Record<string, string | undefined>): Record<string, string | undefined> {
    if (this.apiKey !== undefined && this.apiKeyLocation === "query") {
      return { ...query, api_key: sanitizeHeaderValue(this.apiKey) };
    }
    return query;
  }

  private async requestText(
    path: string,
    query: Record<string, string | undefined>,
    accept: string
  ): Promise<string> {
    const url = buildUrl(this.baseUrl, path, this.withAuth(query));
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: accept });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey !== undefined && this.apiKeyLocation === "header") {
        headers.set("api_key", sanitizeHeaderValue(this.apiKey));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        const detail = errorMessageFromBody(text) ?? `HTTP ${response.status}`;
        throw new ApiError(detail, response.status, text);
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

  /** XML next-bus arrivals at a stop (GET /Predictions). */
  async getPredictions(params: PredictionsParams): Promise<NextBusResponse> {
    const stopId = normalizeStopId(params.StopID);
    const text = await this.requestText("/Predictions", { StopID: stopId }, "text/xml, application/xml");
    return parseNextBusXml(text);
  }

  /** JSON next-bus arrivals at a stop (GET /json/jPredictions). */
  async getPredictionsJson(params: PredictionsParams): Promise<NextBusResponse> {
    const stopId = normalizeStopId(params.StopID);
    const text = await this.requestText("/json/jPredictions", { StopID: stopId }, "application/json");
    if (text.trim() === "") {
      return { Predictions: [] };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new ApiError("Malformed JSON response (200)", 200, text);
    }
    return normalizeNextBusResponse(parsed);
  }
}

export function createClient(options: ClientOptions = {}): WmataBusRealtimeClient {
  return new WmataBusRealtimeClient(options);
}
