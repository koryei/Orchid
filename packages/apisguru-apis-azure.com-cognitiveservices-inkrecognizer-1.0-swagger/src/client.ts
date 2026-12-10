/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services Ink
 * Recognizer API (`apisguru-apis-azure.com-cognitiveservices-inkrecognizer-1.0-swagger`).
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
  { method: "PUT", path: "/recognize", operationId: "InkRecognizer_Recognize" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Application domain hint of the ink content. */
export type ApplicationType = "drawing" | "writing" | "mixed";

/** Writing instrument kind. */
export type InputDeviceKind =
  | "digitizer"
  | "pen"
  | "lightPen"
  | "touchScreen"
  | "touchPad"
  | "whiteBoard"
  | "3dDigitizer"
  | "stereoPlotter"
  | "articulatedArm"
  | "armature";

/** Physical unit of the ink strokes. */
export type InkUnit = "mm" | "cm" | "in";

/** A single point in the path of an ink stroke. */
export interface InkPoint {
  x: number;
  y: number;
  z?: number;
  tipPressure?: number;
  barrelPressure?: number;
  tipSwitch?: boolean;
  barrelSwitch?: boolean;
  inverted?: boolean;
  eraser?: boolean;
  secondaryTip?: boolean;
  timestamp?: number;
  width?: number;
  height?: number;
  xTilt?: number;
  yTilt?: number;
}

/** Rendering attributes of an ink stroke. */
export interface DrawingAttributes {
  color?: { r?: number; g?: number; b?: number; a?: number };
  fitToCurve?: boolean;
  ignorePressure?: boolean;
  height?: number;
  width?: number;
  rasterOp?: "noOperation" | "copyPen" | "maskPen";
  tip?: "ellipse" | "rectangle";
}

/** One ink stroke sent for recognition. */
export interface Stroke {
  id: number;
  points: InkPoint[];
  kind?: "inkDrawing" | "inkWriting";
  language?: string;
  drawingAttributes?: DrawingAttributes;
}

/** Attribute metadata for a value contained in an ink point. */
export interface InkPointValueAttribute {
  name?: string;
  logicalMinimum?: number;
  logicalMaximum?: number;
}

/** Request payload of `PUT /recognize`. */
export interface AnalysisRequest {
  strokes: Stroke[];
  language: string;
  applicationType?: ApplicationType;
  inputDeviceKind?: InputDeviceKind;
  unit?: InkUnit;
  unitMultiple?: number;
  inkPointValueAttributes?: InkPointValueAttribute[];
}

/** Two-dimensional point used by bounding rectangles. */
export interface PointDetails {
  x: number;
  y: number;
}

/** Axis-aligned bounding rectangle of a recognition unit. */
export interface BoundingRectangle {
  topX?: number;
  topY?: number;
  width?: number;
  height?: number;
}

/** An alternative recognition candidate for a unit. */
export interface AlternatePattern {
  category: "inkDrawing" | "inkBullet" | "inkWord" | "unknown";
  recognizedString: string;
  confidence?: number;
  rotationAngle?: number;
  points?: PointDetails[];
}

/** Category of a recognition unit. */
export type CategoryPattern =
  | "root"
  | "writingRegion"
  | "paragraph"
  | "line"
  | "inkBullet"
  | "inkDrawing"
  | "inkWord"
  | "unknown";

/** Class of a recognition unit (container or leaf). */
export type ClassPattern = "container" | "leaf";

/** Recognized shape of an `inkDrawing` unit. */
export type ShapePattern =
  | "drawing"
  | "square"
  | "rectangle"
  | "circle"
  | "ellipse"
  | "triangle"
  | "isoscelesTriangle"
  | "equilateralTriangle"
  | "rightTriangle"
  | "quadrilateral"
  | "diamond"
  | "trapezoid"
  | "parallelogram"
  | "pentagon"
  | "hexagon"
  | "blockArrow"
  | "heart"
  | "starSimple"
  | "starCrossed"
  | "cloud"
  | "line"
  | "curve"
  | "polyLine";

/** One recognized entity in the analysis result tree. */
export interface RecognitionUnit {
  id: number;
  parentId: number;
  category: CategoryPattern;
  class: ClassPattern;
  strokeIds: number[];
  childIds?: number[];
  alternates?: AlternatePattern[];
  boundingRectangle?: BoundingRectangle;
  center?: PointDetails;
  confidence?: number;
  points?: PointDetails[];
  recognizedObject?: ShapePattern;
  recognizedText?: string;
  rotatedBoundingRectangle?: PointDetails[];
  rotationAngle?: number;
}

/** Response payload of `PUT /recognize`. */
export interface AnalysisResponse {
  recognitionUnits: RecognitionUnit[];
  language?: string;
  unit?: InkUnit;
  unitMultiple?: number;
}

/** Error detail entry. */
export interface ErrorDetail {
  code?: string;
  message?: string;
  target?: string;
}

/** Error payload returned by the service. */
export interface ErrorModel {
  code: string;
  message: string;
  target?: string;
  details?: ErrorDetail[];
}

/** Parameters accepted by {@link OrchidClient.recognize}. */
export interface RecognizeParams {
  /** The collection of stroke objects to send for analysis. */
  request: AnalysisRequest;
  /** Correlation id forwarded as the `x-ms-client-request-id` header. */
  clientRequestId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Ink Recognizer preview server. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

const DEFAULT_BASE_URL = "https://azure.local/inkrecognizer/v1.0-preview";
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

/**
 * Typed client for the Ink Recognizer API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.INK_KEY });
 * const result = await client.recognize({
 *   request: { language: "en-US", strokes: [{ id: 1, points: [{ x: 0, y: 0 }] }] },
 * });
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

  /** `PUT /recognize` — perform ink layout and recognition on the given strokes. */
  async recognize(params: RecognizeParams, options: RequestOptions = {}): Promise<AnalysisResponse> {
    const extraHeaders: Record<string, string> = {};
    if (params.clientRequestId !== undefined) {
      extraHeaders["x-ms-client-request-id"] = params.clientRequestId;
    }
    return this.request<AnalysisResponse>("PUT", "/recognize", params.request, extraHeaders, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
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
