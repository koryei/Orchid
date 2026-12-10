/**
 * Zero-dependency TypeScript SDK for the PdfBroker.io API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController, FormData.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface PdfResponseDto {
  pdfFileBase64String?: string | null;
  errorMessage?: string | null;
}

export interface ImageResponseDto {
  imageBase64String?: string | null;
  errorMessage?: string | null;
}

export interface ErrorResponseDto {
  description?: string | null;
  statusCode?: number;
  errorMessage?: string | null;
}

export interface ColorDto {
  r?: number;
  g?: number;
  b?: number;
}

export type FontStyle = 0 | 1 | 2 | 3;

export interface FontDto {
  name?: string | null;
  size?: number;
  style?: FontStyle;
}

export type XOriginPoint = 0 | 1 | 2;
export type YOriginPoint = 0 | 1 | 2;

export interface PdfMetadataDto {
  title?: string | null;
  author?: string | null;
  subject?: string | null;
  keywords?: string[] | null;
  enableAdd?: boolean;
  enableCopy?: boolean;
  enableModify?: boolean;
  enablePrinting?: boolean;
  ownerPassword?: string | null;
  userPassword?: string | null;
}

export interface PdfConcatenationRequestDto {
  pdfDocumentsAsBase64String?: string[] | null;
}

export interface PdfToImageOptions {
  pageNumber?: number;
  imageFormat?: string | null;
  horizontalResolution?: number;
  verticalResolution?: number;
  width?: number;
  height?: number;
  transparent?: boolean;
  jpegQuality?: number;
  pngCompressionLevel?: number;
}

export interface PdfToImageRequestDto {
  pdfFileBase64String?: string | null;
  options?: PdfToImageOptions;
}

export interface PdfWriteStringOptions {
  text?: string | null;
  textColor?: ColorDto;
  font?: FontDto;
  pageNumber?: number;
  xPosition?: number;
  yPosition?: number;
  xOrigin?: XOriginPoint;
  yOrigin?: YOriginPoint;
}

export interface PdfWriteStringRequestDto {
  pdfFileBase64String?: string | null;
  options?: PdfWriteStringOptions;
  fontFileBase64String?: string | null;
}

export interface WkHtmlToPdfRequestDto {
  url?: string | null;
  htmlBase64String?: string | null;
  wkHtmlToPdfArguments?: Record<string, string | null> | null;
  resources?: Record<string, string | null> | null;
}

export interface FoRequestDto {
  foDocumentBase64String?: string | null;
  resources?: Record<string, string | null> | null;
  metadata?: PdfMetadataDto;
}

export interface FoTransformRequestDto {
  foDocumentBase64String?: string | null;
  xmlDataDocumentBase64String?: string | null;
  resources?: Record<string, string | null> | null;
  metadata?: PdfMetadataDto;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/pdf", operationId: "pdfIsUp" },
  { method: "POST", path: "/api/pdf/pdfconcat", operationId: "pdfConcat" },
  { method: "POST", path: "/api/pdf/pdftoimage", operationId: "pdfToImage" },
  { method: "POST", path: "/api/pdf/pdfwritestring", operationId: "pdfWriteString" },
  { method: "POST", path: "/api/pdf/wkhtmltopdf", operationId: "wkHtmlToPdf" },
  { method: "POST", path: "/api/pdf/xslfo", operationId: "xslFo" },
  { method: "POST", path: "/api/pdf/xslfowithtransform", operationId: "xslFoWithTransform" },
];

const DEFAULT_BASE_URL = "https://api.pdfbroker.io";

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

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
  const prefix = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestShape {
  body?: unknown;
  query?: Record<string, string | undefined>;
  accept?: string;
}

export class PdfBrokerClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private accessToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.accessToken = options.accessToken;
  }

  setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  private async send<T>(method: string, path: string, shape: RequestShape = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, shape.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, safeHeader(value));
      }
      if (this.accessToken) {
        headers.set("Authorization", `Bearer ${safeHeader(this.accessToken)}`);
      }
      headers.set("Accept", shape.accept ?? "application/json, application/pdf");

      let payload: BodyInit | undefined;
      if (shape.body instanceof FormData) {
        payload = shape.body;
      } else if (shape.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(shape.body);
      }

      const controller = new AbortController();
      const timer: ReturnType<typeof setTimeout> = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const contentType = response.headers.get("content-type") ?? "";
        let parsed: unknown = undefined;
        if (text.length > 0) {
          if (contentType.includes("json")) {
            try {
              parsed = JSON.parse(text);
            } catch {
              if (response.ok) {
                throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
              }
              parsed = text;
            }
          } else {
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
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

  /** Basic method to verify the api is up and running (GET /api/pdf). */
  pdfIsUp(): Promise<PdfResponseDto> {
    return this.send<PdfResponseDto>("GET", "/api/pdf");
  }

  /** Concatenate multiple pdf files into a single pdf file (POST /api/pdf/pdfconcat). */
  pdfConcat(body: PdfConcatenationRequestDto | FormData): Promise<PdfResponseDto> {
    return this.send<PdfResponseDto>("POST", "/api/pdf/pdfconcat", { body });
  }

  /** Generate an image of a page in an existing pdf document (POST /api/pdf/pdftoimage). */
  pdfToImage(body: PdfToImageRequestDto | FormData): Promise<ImageResponseDto> {
    return this.send<ImageResponseDto>("POST", "/api/pdf/pdftoimage", { body });
  }

  /** Write text on a page in a pdf document (POST /api/pdf/pdfwritestring). */
  pdfWriteString(body: PdfWriteStringRequestDto | FormData): Promise<PdfResponseDto> {
    return this.send<PdfResponseDto>("POST", "/api/pdf/pdfwritestring", { body });
  }

  /** Generate pdf from html using wkhtmltopdf (POST /api/pdf/wkhtmltopdf). */
  wkHtmlToPdf(body: WkHtmlToPdfRequestDto): Promise<PdfResponseDto> {
    return this.send<PdfResponseDto>("POST", "/api/pdf/wkhtmltopdf", { body });
  }

  /** Create a pdf file from a complete XSL-FO document (POST /api/pdf/xslfo). */
  xslFo(body: FoRequestDto | FormData): Promise<PdfResponseDto> {
    return this.send<PdfResponseDto>("POST", "/api/pdf/xslfo", { body });
  }

  /** Transform an xml data document with an XSL-FO transform into a pdf (POST /api/pdf/xslfowithtransform). */
  xslFoWithTransform(body: FoTransformRequestDto | FormData): Promise<PdfResponseDto> {
    return this.send<PdfResponseDto>("POST", "/api/pdf/xslfowithtransform", { body });
  }
}

export function createClient(options: ClientOptions = {}): PdfBrokerClient {
  return new PdfBrokerClient(options);
}
