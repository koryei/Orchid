/**
 * Zero-dependency TypeScript SDK for the Apptigent PowerTools Developer API
 * (`apisguru-apis-apptigent.com-2021.1.01-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`,
 * `AbortController` and `Blob`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function endpoint(path: string, operationId: string): EndpointSpec {
  return { method: "POST", path, operationId };
}

/** 100% of the operations defined in the OpenAPI document (all `POST`). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("/AddToCollection", "AddToCollection"), endpoint("/CSVtoJSON", "CsvToJson"),
  endpoint("/CalculateAbsolute", "CalculateAbsolute"),
  endpoint("/CalculateAddition", "CalculateAddition"),
  endpoint("/CalculateAverage", "CalculateAverage"),
  endpoint("/CalculateCosine", "CalculateCosine"),
  endpoint("/CalculateDivision", "CalculateDivision"),
  endpoint("/CalculateLogarithm", "CalculateLogarithm"),
  endpoint("/CalculateMedian", "CalculateMedian"),
  endpoint("/CalculateMinMax", "CalculateMinMax"),
  endpoint("/CalculateModulo", "CalculateModulo"),
  endpoint("/CalculateMultiplication", "CalculateMultiplication"),
  endpoint("/CalculateNthRoot", "CalculateNthRoot"),
  endpoint("/CalculatePower", "CalculatePower"),
  endpoint("/CalculateSine", "CalculateSine"),
  endpoint("/CalculateSquareRoot", "CalculateSquareRoot"),
  endpoint("/CalculateSubtraction", "CalculateSubtraction"),
  endpoint("/CalculateSum", "CalculateSum"),
  endpoint("/CalculateTangent", "CalculateTangent"),
  endpoint("/CalculateVariance", "CalculateVariance"),
  endpoint("/CollectionContainsNumber", "CollectionContainsNumber"),
  endpoint("/CollectionContainsString", "CollectionContainsString"),
  endpoint("/CollectionEndsWithString", "CollectionEndsWithString"),
  endpoint("/CollectionStartsWithString", "CollectionStartsWithString"),
  endpoint("/CollectionToJSON", "CollectionToJSON"),
  endpoint("/CollectionToXML", "CollectionToXml"),
  endpoint("/CompareStrings", "CompareStrings"), endpoint("/ContainsString", "ContainsString"),
  endpoint("/ConvertAngle", "ConvertAngle"), endpoint("/ConvertArea", "ConvertArea"),
  endpoint("/ConvertCase", "ConvertCase"), endpoint("/ConvertCurrency", "ConvertCurrency"),
  endpoint("/ConvertDistance", "ConvertDistance"), endpoint("/ConvertDuration", "ConvertDuration"),
  endpoint("/ConvertEnergy", "ConvertEnergy"), endpoint("/ConvertImage", "ConvertImage"),
  endpoint("/ConvertPower", "ConvertPower"), endpoint("/ConvertSpeed", "ConvertSpeed"),
  endpoint("/ConvertTemperature", "ConvertTemperature"), endpoint("/ConvertVolume", "ConvertVolume"),
  endpoint("/ConvertWeight", "ConvertWeight"), endpoint("/CountCollection", "CountCollection"),
  endpoint("/CropImage", "CropImage"), endpoint("/DateTimeDifference", "DateTimeDifference"),
  endpoint("/DateTimeInfo", "DateTimeInfo"), endpoint("/DecodeString", "DecodeString"),
  endpoint("/EncodeString", "EncodeString"), endpoint("/FileToString", "FileToString"),
  endpoint("/FilterCollection", "FilterCollection"), endpoint("/FlipImage", "FlipImage"),
  endpoint("/FormatCurrency", "FormatCurrency"), endpoint("/FormatDateTime", "FormatDateTime"),
  endpoint("/GenerateGuid", "GenerateGuid"), endpoint("/GenerateHash", "GenerateHash"),
  endpoint("/GenerateQRCode", "GenerateQRCode"), endpoint("/JSONtoCSV", "JsonToCsv"),
  endpoint("/JSONtoHTML", "JsonToHtml"), endpoint("/JSONtoXML", "JsonToXml"),
  endpoint("/JoinStrings", "JoinStrings"), endpoint("/MarketIndex", "MarketIndex"),
  endpoint("/QueryJSON", "QueryJson"), endpoint("/QueryXML", "QueryXml"),
  endpoint("/RandomNumber", "RandomNumber"), endpoint("/RedactString", "RedactString"),
  endpoint("/RemoveFromCollection", "RemoveFromCollection"),
  endpoint("/ReplaceString", "ReplaceString"),
  endpoint("/ReplaceValuesInCollection", "ReplaceValuesInCollection"),
  endpoint("/ResizeImage", "ResizeImage"), endpoint("/RotateImage", "RotateImage"),
  endpoint("/RoundNumber", "RoundNumber"), endpoint("/ShortenLink", "ShortenLink"),
  endpoint("/SortCollection", "SortCollection"), endpoint("/SpeechToText", "SpeechToText"),
  endpoint("/SplitCollection", "SplitCollection"), endpoint("/SplitString", "SplitString"),
  endpoint("/StandardDeviation", "StandardDeviation"), endpoint("/StockPrices", "StockPrices"),
  endpoint("/StringToFile", "StringToFile"), endpoint("/TextToSpeech", "TextToSpeech"),
  endpoint("/TranslateString", "TranslateString"), endpoint("/TrimString", "TrimString"),
  endpoint("/URLDecode", "UrlDecode"), endpoint("/URLEncode", "UrlEncode"),
  endpoint("/ValidateEmail", "ValidateEmail"), endpoint("/VerifyHash", "VerifyHash"),
  endpoint("/WatermarkImage", "WatermarkImage"), endpoint("/WorldTime", "WorldTime"),
  endpoint("/XMLtoJSON", "XmlToJson"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** The OpenAPI document models booleans as the strings `"true"` / `"false"`. */
export type BooleanString = "true" | "false";

/** Binary or textual file payload accepted by the multipart endpoints. */
export type FileLike = Blob | string;

/** Currency codes accepted by the finance endpoints. */
export type CurrencyCode =
  | "USD" | "AUD" | "BGN" | "BRL" | "CAD" | "CHF" | "CNY" | "CZK" | "DKK" | "EUR" | "GBP"
  | "HKD" | "HRK" | "HUF" | "IDR" | "ILS" | "INR" | "ISK" | "JPY" | "KRW" | "MXN" | "MYR"
  | "NOK" | "NZD" | "PHP" | "PLN" | "RON" | "RUB" | "SGD" | "SEK" | "THB" | "TRY" | "ZAR";

/** Hash algorithms supported by the text endpoints. */
export type HashAlgorithm = "MD5" | "SHA1" | "SHA256" | "SHA384" | "SHA512";

/** Image formats accepted by `convertImage`. */
export type ImageFormat = "PNG" | "JPG" | "GIF" | "BMP" | "TIF";

/** Crop anchor positions accepted by `cropImage`. */
export type CropPosition =
  | "TopLeft" | "TopCenter" | "TopRight" | "MiddleLeft" | "MiddleCenter"
  | "MiddleRight" | "BottomLeft" | "BottomCenter" | "BottomRight";

/** Orientations accepted by `flipImage`. */
export type FlipOrientation = "Horizontal" | "Vertical";

/** Resampling algorithms accepted by `resizeImage`. */
export type ResampleAlgorithm =
  | "Bicubic (default)" | "Bilinear" | "Cubic (Box)" | "Cubic (Catmull-Rom)" | "Cubic (Hermite)"
  | "Cubic (Spline)" | "Nearest Neighbor" | "Sinc (Lanczos2)" | "Sinc (Lanczos3)"
  | "Sinc (Lanczos5)" | "Sinc (Lanczos8)" | "Robidoux" | "Robidoux Sharp";

/** Measurement units accepted by `resizeImage`. */
export type ResizeUnits = "Pixels" | "Percent";

/** File extensions accepted by `stringToFile`. */
export type FileExtension = "TXT" | "CSV" | "HTML" | "XML" | "CSS" | "JSON" | "JS";

/** Text encodings accepted by `textToSpeech`. */
export type SpeechTextType = "PlainText" | "SSML";

/** Numeric value plus the number of decimals to round the result to. */
export interface CalculateNumberInput { readonly decimals: number; readonly input: number }

/** Two numeric operands plus the rounding precision. */
export interface CalculateNumbersInput { readonly decimals: number; readonly input: number; readonly value: number }

/** A series of numeric values plus the rounding precision. */
export interface CalculateSeriesInput { readonly decimals: number; readonly input: readonly number[] }

/** A series plus the requested aggregate. */
export interface CalculateMinMaxInput { readonly input: readonly number[]; readonly type: "Minimum" | "Maximum" }

/** Base and exponent plus the rounding precision. */
export interface CalculatePowerInput { readonly decimals: number; readonly input: number; readonly power: number }

/** Collection plus the item(s) and index used by add/remove operations. */
export interface CollectionModifyInput {
  readonly input: readonly string[];
  readonly index?: string;
  readonly item?: string;
  readonly items?: readonly string[];
}

/** Collection plus the numeric value to search for. */
export interface CollectionSearchNumericInput {
  readonly input: readonly number[];
  readonly match: number;
  readonly type?: "Integer" | "Decimal";
}

/** Collection plus the string to search for. */
export interface CollectionSearchInput {
  readonly input: readonly string[];
  readonly match: string;
  readonly ignorecase?: BooleanString;
  readonly trim?: BooleanString;
}

/** Collection plus the object/XML node names used by the conversion endpoints. */
export interface CollectionConversionInput { readonly input: readonly string[]; readonly name: string }

/** Collection plus the root/child XML node names. */
export interface CollectionConversionXmlInput {
  readonly input: readonly string[];
  readonly root: string;
  readonly child: string;
}

/** Collection plus the filtering keywords and match mode. */
export interface CollectionFilterInput {
  readonly input: readonly string[];
  readonly keywords: string;
  readonly match: "Any" | "All" | "None";
}

/** Collection plus the sort order. */
export interface CollectionSortInput { readonly input: readonly string[]; readonly order: "Ascending" | "Descending" }

/** Collection plus the split index or match value. */
export interface CollectionSplitInput { readonly input: readonly string[]; readonly index?: string; readonly match?: string }

/** Collection plus the value/replacement pair used by the replace endpoint. */
export interface CollectionReplaceInput {
  readonly ignoreCase: BooleanString;
  readonly input: readonly string[];
  readonly match: string;
  readonly replacement: string;
}

/** Collection to count. */
export interface CollectionCountInput { readonly input: readonly string[] }

/** CSV text plus the header flag. */
export interface CsvConversionJsonInput { readonly header: boolean; readonly input: string }

/** JSON text plus the header flag and optional column projection. */
export interface JsonConversionCsvInput {
  readonly header: boolean;
  readonly input: string;
  readonly omit?: string;
  readonly order?: string;
}

/** JSON text plus the table options used by the HTML conversion endpoint. */
export interface JsonConversionHtmlInput {
  readonly header: boolean;
  readonly input: string;
  readonly alternate?: string;
  readonly attributes?: string;
  readonly omit?: string;
  readonly order?: string;
}

/** JSON text plus the root node name. */
export interface JsonConversionXmlInput { readonly input: string; readonly root: string }

/** XML text. */
export interface XmlConversionJsonInput { readonly input: string }

/** Text plus the target case. */
export interface CaseConversionInput { readonly alphacase: "Upper" | "Lower" | "Title"; readonly input: string }

/** Amount plus the source/target currency. */
export interface CurrencyConversionInput {
  readonly input: number;
  readonly source?: CurrencyCode;
  readonly target: CurrencyCode;
}

/** Amount plus the currency used to format it. */
export interface CurrencyFormatInput { readonly input: number; readonly target: CurrencyCode }

/** A measurement value plus its source and target unit. */
export interface MeasurementConversionInput {
  readonly input: number;
  readonly source: string;
  readonly target: string;
}

/** Two date/time values. */
export interface DateTimeDifferenceInput { readonly dateTime1: string; readonly dateTime2: string }

/** Date/time value plus the culture used to parse it. */
export interface DateTimeInfoInput { readonly input: string; readonly culture?: string }

/** Date/time value plus the output format and culture. */
export interface DateTimeFormatInput { readonly input: string; readonly format: string; readonly culture?: string }

/** Date/time value plus the time zone conversion parameters. */
export interface DateTimeConversionInput {
  readonly input: string;
  readonly source?: string;
  readonly target?: string;
  readonly format?: string;
}

/** A single text value used by the string endpoints. */
export interface StringInput { readonly source: string }

/** Two strings plus the comparison flags. */
export interface StringComparisonInput {
  readonly compare: string;
  readonly input: string;
  readonly lower: BooleanString;
  readonly trim: BooleanString;
}

/** Haystack plus needle and the lowercase flag. */
export interface StringContainsInput { readonly find: string; readonly input: string; readonly lower: BooleanString }

/** Text plus the hash algorithm. */
export interface GenerateHashInput { readonly algorithm: HashAlgorithm; readonly input: string }

/** Hash plus the algorithm and the original text. */
export interface VerifyHashInput { readonly algorithm: HashAlgorithm; readonly hash: string; readonly input: string }

/** GUID generation options. */
export interface GenerateUniqueIdInput { readonly uppercase: BooleanString }

/** QR code payload plus its type. */
export interface QrCodeInput { readonly input: string; readonly payload: string }

/** Strings plus the separator and normalization flags. */
export interface JoinStringsInput {
  readonly input: readonly string[];
  readonly separator: string;
  readonly lower: BooleanString;
  readonly trim: BooleanString;
}

/** Market index symbol plus an optional trading date. */
export interface MarketIndexInput { readonly symbol: string; readonly date?: string }

/** Stock ticker symbols plus the optional exchange and date. */
export interface StockPricesInput { readonly symbols: string; readonly exchange?: string; readonly date?: string }

/** Document text plus the JSONPath/XPath query. */
export interface DataQueryInput { readonly input: string; readonly query: string }

/** Numeric range used by the random number generator. */
export interface NumberRangeInput { readonly start: number; readonly end: number }

/** Text plus the values, collection or regular expression to redact. */
export interface RedactStringInput {
  readonly source: string;
  readonly value?: string;
  readonly values?: readonly string[];
  readonly regex?: string;
}

/** Source text plus the value to replace and its replacement. */
export interface ReplaceStringInput { readonly source: string; readonly value: string; readonly replacement: string }

/** Text plus the delimiter characters. */
export interface SplitStringInput { readonly input: string; readonly characters: string }

/** Text plus the trim mode. */
export interface TrimStringInput { readonly source: string; readonly type: "Start" | "End" | "Both" }

/** Text plus the target language. */
export interface TranslateStringInput { readonly input: string; readonly language: string }

/** File body plus the file name and extension. */
export interface StringToFileInput {
  readonly input: string;
  readonly filename: string;
  readonly extension: FileExtension;
}

/** Text plus the speech synthesis options. */
export interface TextToSpeechInput { readonly text: string; readonly type: SpeechTextType; readonly voice: string }

/** Multipart payload of `convertImage`. */
export interface ConvertImageForm { readonly file: FileLike; readonly format: ImageFormat }

/** Multipart payload of `cropImage`. */
export interface CropImageForm {
  readonly file: FileLike;
  readonly Width: number;
  readonly Height: number;
  readonly position: CropPosition;
}

/** Multipart payload of `fileToString`. */
export interface FileToStringForm { readonly file: FileLike }

/** Multipart payload of `flipImage`. */
export interface FlipImageForm { readonly file: FileLike; readonly orientation: FlipOrientation }

/** Multipart payload of `resizeImage`. */
export interface ResizeImageForm {
  readonly file: FileLike;
  readonly algorithm: ResampleAlgorithm;
  readonly units: ResizeUnits;
  readonly width?: number;
  readonly height?: number;
}

/** Multipart payload of `rotateImage`. */
export interface RotateImageForm { readonly file: FileLike; readonly degrees: string }

/** Multipart payload of `speechToText`. */
export interface SpeechToTextForm { readonly file: FileLike; readonly language: string }

/** Multipart payload of `watermarkImage`. */
export interface WatermarkImageForm {
  readonly file: FileLike;
  readonly text: string;
  readonly font: string;
  readonly size: number;
  readonly color: string;
  readonly horizontal: "Left" | "Center" | "Right";
  readonly vertical: "Top" | "Center" | "Bottom";
}

/** Generic single-value response envelope. */
export interface OutputString { readonly result?: string }

/** Numeric response envelope. */
export interface OutputNumber { readonly result?: number }

/** Boolean response envelope. */
export interface OutputBoolean { readonly result?: boolean }

/** Collection response envelope. */
export interface OutputCollectionResult { readonly result?: readonly string[] }

/** Numeric collection search result. */
export interface OutputCollectionNumber {
  readonly item?: number;
  readonly items?: readonly number[];
  readonly status?: boolean;
}

/** String collection search result. */
export interface OutputCollectionString {
  readonly item?: string;
  readonly items?: readonly string[];
  readonly status?: boolean;
}

/** Two-way split of a collection. */
export interface OutputMultiCollection { readonly result1?: readonly string[]; readonly result2?: readonly string[] }

/** Split string result. */
export interface OutputStringArray { readonly data?: readonly string[] }

/** Calendar difference between two date/time values. */
export interface OutputDateDifference {
  readonly years?: number;
  readonly months?: number;
  readonly days?: number;
  readonly hours?: number;
  readonly minutes?: number;
  readonly seconds?: number;
  readonly milliseconds?: number;
  readonly ticks?: number;
  readonly totalYears?: number;
  readonly totalMonths?: number;
  readonly totalDays?: number;
  readonly totalHours?: number;
  readonly totalMinutes?: number;
  readonly totalSeconds?: number;
  readonly totalMilliseconds?: number;
}

/** Calendar components of one date/time value. */
export interface OutputDateInfo {
  readonly DayOfYear?: number;
  readonly DayOfWeek?: number;
  readonly WeekOfYear?: number;
  readonly SecondsInDay?: number;
  readonly MinutesInDay?: number;
  readonly Ticks?: number;
}

/** One market index quote. */
export interface OutputMarketIndex {
  readonly date?: string;
  readonly symbol?: string;
  readonly exchange?: string;
  readonly open?: number;
  readonly high?: number;
  readonly low?: number;
  readonly close?: number;
  readonly volume?: number;
  readonly adj_open?: number;
  readonly adj_high?: number;
  readonly adj_low?: number;
  readonly adj_close?: number;
  readonly adj_volume?: number;
}

/** One stock quote. */
export interface StockQuote {
  readonly date?: string;
  readonly symbol?: string;
  readonly exchange?: string;
  readonly open?: number;
  readonly high?: number;
  readonly low?: number;
  readonly close?: number;
  readonly volume?: number;
}

/** Stock prices result. */
export interface OutputStockPrice { readonly result?: readonly StockQuote[] }

/** Raw binary payload returned by the image, audio and QR code endpoints. */
export type BinaryResult = Uint8Array;

/** Supplies bearer tokens to the client. */
export interface TokenProvider {
  /** Resolve a fresh access token. Called once per refresh (single flight). */
  getToken(): Promise<string>;
}

/** Constructor options for {@link PowerToolsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `X-IBM-Client-Id`. */
  clientId?: string;
  /** Optional bearer-token provider; concurrent callers share one refresh. */
  auth?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000, 0 disables it). */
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

/**
 * Error thrown for non-2xx responses or malformed payloads.
 *
 * `status` is the HTTP status, or 0 when the failure was a payload problem
 * (for example invalid JSON) rather than an HTTP error.
 */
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

const DEFAULT_BASE_URL = "https://connect.apptigent.com/api/utilities";
const API_KEY_HEADER = "X-IBM-Client-Id";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

interface Payload {
  readonly json?: unknown;
  readonly form?: FormData;
}

/** Everything the request pipeline needs, independent of the client class. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly clientId: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: FetchLike;
  readonly token: () => Promise<string | undefined>;
  readonly onUnauthorized: () => void;
}

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** True when a signal exists and has already fired (opaque to flow narrowing). */
export function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Sleep that rejects as soon as the caller aborts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
      reject(new Error("Aborted"));
      return;
    }
    const cleanup = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    const onAbort = (): void => {
      cleanup();
      reject(new Error("Aborted"));
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, Math.max(0, ms));
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function parseLoose(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Build a same-origin URL for a known endpoint path. */
export function resolveUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/") || path.includes("..") || path.includes("\\") || /[?#]/.test(path)) {
    throw new Error(`Unsafe path: ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/** Flatten a form input object into multipart fields, skipping empty values. */
export function formData(input: unknown): FormData {
  const form = new FormData();
  if (typeof input !== "object" || input === null) {
    return form;
  }
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" || value instanceof Blob) {
      form.append(key, value);
    } else if (typeof value === "number") {
      form.append(key, String(value));
    }
  }
  return form;
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const header = response.headers.get("Retry-After");
  if (header !== null) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    }
    const date = Date.parse(header);
    if (Number.isFinite(date)) {
      return Math.min(Math.max(0, date - Date.now()), MAX_RETRY_DELAY_MS);
    }
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Send one request with timeout, retry and single-flight auth.
 *
 * Retries 429/502/503/504 (honouring `Retry-After`) and network failures;
 * never retries other 4xx responses; stops immediately when the caller aborts.
 */
export async function sendRequest(
  config: TransportConfig,
  path: string,
  payload: Payload,
  options: RequestOptions
): Promise<Response> {
  const url = resolveUrl(config.baseUrl, path);
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    if (aborted(options.signal)) {
      throw new Error("Aborted");
    }
    const controller = new AbortController();
    const timer = config.timeoutMs > 0 ? setTimeout(() => controller.abort(), config.timeoutMs) : null;
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(config.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (config.clientId !== undefined) {
        headers.set(API_KEY_HEADER, sanitizeHeaderValue(config.clientId));
      }
      const token = await config.token();
      if (token !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      }
      headers.set("Accept", "application/json, */*");
      const init: RequestInit = { method: "POST", headers, signal: controller.signal };
      if (payload.form !== undefined) {
        init.body = payload.form;
      } else if (payload.json !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(payload.json);
      }

      const response = await config.fetchFn(url, init);
      if (response.ok) {
        return response;
      }
      const detail = parseLoose(await response.text());
      const error = new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, detail);
      if (response.status === 401) {
        config.onUnauthorized();
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        lastError = error;
        await sleep(retryDelay(response, attempt, config.baseDelayMs), options.signal);
        continue;
      }
      throw error;
    } catch (error) {
      if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
        throw error;
      }
      lastError = error;
      if (aborted(options.signal)) {
        throw error instanceof Error ? error : new Error("Aborted");
      }
      if (attempt < config.maxRetries) {
        await sleep(config.baseDelayMs * (attempt + 1), options.signal);
        continue;
      }
      throw error;
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  throw lastError instanceof Error ? lastError : new Error(`Request failed: POST ${path}`);
}

/**
 * Typed client for the Apptigent PowerTools Developer API.
 *
 * @example
 * const client = new PowerToolsClient({ clientId: process.env.POWERTOOLS_KEY });
 * const sum = await client.calculateSum({ decimals: 2, input: [1, 2, 3] });
 */
export class PowerToolsClient {
  readonly baseUrl: string;
  private readonly clientId: string | undefined;
  private readonly auth: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private token: string | null = null;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.clientId = options.clientId;
    this.auth = options.auth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    return resolveUrl(this.baseUrl, path);
  }

  /** Cached access token, or `null` when no token has been fetched yet. */
  get currentToken(): string | null {
    return this.token;
  }

  /**
   * Resolve the access token with a single flight: concurrent callers await
   * one refresh, and a failed refresh is not cached so it can be retried.
   */
  async accessToken(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    const auth = this.auth;
    if (auth === undefined) {
      throw new Error("No token provider configured");
    }
    if (this.refresh === null) {
      this.refresh = (async (): Promise<string> => {
        try {
          const fresh = await auth.getToken();
          this.token = fresh;
          return fresh;
        } finally {
          this.refresh = null;
        }
      })();
    }
    return this.refresh;
  }

  /** Drop the cached token (for example after a 401). */
  invalidateToken(): void {
    this.token = null;
  }

  private transport(): TransportConfig {
    return {
      baseUrl: this.baseUrl,
      clientId: this.clientId,
      headers: this.headers,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetchFn: this.fetchFn,
      token: async (): Promise<string | undefined> =>
        this.auth === undefined ? undefined : await this.accessToken(),
      onUnauthorized: (): void => {
        if (this.auth !== undefined) {
          this.invalidateToken();
        }
      },
    };
  }

  private send(path: string, payload: Payload, options: RequestOptions): Promise<Response> {
    return sendRequest(this.transport(), path, payload, options);
  }

  private body<T>(path: string, input: unknown, options: RequestOptions): Promise<T> {
    return this.json<T>(path, input === undefined ? {} : { json: input }, options);
  }

  private binary<T extends BinaryResult>(path: string, input: unknown, options: RequestOptions): Promise<T> {
    return this.raw<T>(path, input === undefined ? {} : { json: input }, options);
  }

  private upload<T>(path: string, input: unknown, options: RequestOptions): Promise<T> {
    return this.json<T>(path, { form: formData(input) }, options);
  }

  private uploadBinary<T extends BinaryResult>(path: string, input: unknown, options: RequestOptions): Promise<T> {
    return this.raw<T>(path, { form: formData(input) }, options);
  }

  private async json<T>(path: string, payload: Payload, options: RequestOptions): Promise<T> {
    const response = await this.send(path, payload, options);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 0, text);
    }
  }

  private async raw<T extends BinaryResult>(path: string, payload: Payload, options: RequestOptions): Promise<T> {
    const response = await this.send(path, payload, options);
    return new Uint8Array(await response.arrayBuffer()) as T;
  }

  // ---------------------------------------------------------------- Math

  /** `POST /CalculateAbsolute` — absolute value of a number. */
  calculateAbsolute(input?: CalculateNumberInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateAbsolute", input, options);
  }

  /** `POST /CalculateAddition` — sum of two numbers. */
  calculateAddition(input?: CalculateNumbersInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateAddition", input, options);
  }

  /** `POST /CalculateAverage` — average of two or more numbers. */
  calculateAverage(input?: CalculateSeriesInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateAverage", input, options);
  }

  /** `POST /CalculateCosine` — cosine of an angle. */
  calculateCosine(input?: CalculateNumberInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateCosine", input, options);
  }

  /** `POST /CalculateDivision` — quotient of two numbers. */
  calculateDivision(input?: CalculateNumbersInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateDivision", input, options);
  }

  /** `POST /CalculateLogarithm` — logarithm of a number. */
  calculateLogarithm(input?: CalculateNumberInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateLogarithm", input, options);
  }

  /** `POST /CalculateMedian` — median of two or more numbers. */
  calculateMedian(input?: CalculateSeriesInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateMedian", input, options);
  }

  /** `POST /CalculateMinMax` — minimum or maximum of a series. */
  calculateMinMax(input?: CalculateMinMaxInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateMinMax", input, options);
  }

  /** `POST /CalculateModulo` — remainder of dividing two numbers. */
  calculateModulo(input?: CalculateNumbersInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateModulo", input, options);
  }

  /** `POST /CalculateMultiplication` — product of two numbers. */
  calculateMultiplication(input?: CalculateNumbersInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateMultiplication", input, options);
  }

  /** `POST /CalculateNthRoot` — n-th root of a number. */
  calculateNthRoot(input?: CalculateNumbersInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateNthRoot", input, options);
  }

  /** `POST /CalculatePower` — raise a number to a power. */
  calculatePower(input?: CalculatePowerInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculatePower", input, options);
  }

  /** `POST /CalculateSine` — sine of an angle. */
  calculateSine(input?: CalculateNumberInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateSine", input, options);
  }

  /** `POST /CalculateSquareRoot` — square root of a number. */
  calculateSquareRoot(input?: CalculateNumberInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateSquareRoot", input, options);
  }

  /** `POST /CalculateSubtraction` — difference between two numbers. */
  calculateSubtraction(input?: CalculateNumbersInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateSubtraction", input, options);
  }

  /** `POST /CalculateSum` — sum of two or more numbers. */
  calculateSum(input?: CalculateSeriesInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateSum", input, options);
  }

  /** `POST /CalculateTangent` — tangent of an angle. */
  calculateTangent(input?: CalculateNumberInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateTangent", input, options);
  }

  /** `POST /CalculateVariance` — statistical variance of a series. */
  calculateVariance(input?: CalculateSeriesInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CalculateVariance", input, options);
  }

  /** `POST /StandardDeviation` — standard deviation of a series. */
  standardDeviation(input?: CalculateSeriesInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/StandardDeviation", input, options);
  }

  /** `POST /RandomNumber` — random number inside a range. */
  randomNumber(input?: NumberRangeInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/RandomNumber", input, options);
  }

  /** `POST /RoundNumber` — round a numeric value. */
  roundNumber(input?: CalculateNumberInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/RoundNumber", input, options);
  }

  // ---------------------------------------------------------- Conversions

  /** `POST /ConvertAngle` — angle unit conversion. */
  convertAngle(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertAngle", input, options);
  }

  /** `POST /ConvertArea` — area unit conversion. */
  convertArea(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertArea", input, options);
  }

  /** `POST /ConvertDistance` — distance unit conversion. */
  convertDistance(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertDistance", input, options);
  }

  /** `POST /ConvertDuration` — duration unit conversion. */
  convertDuration(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertDuration", input, options);
  }

  /** `POST /ConvertEnergy` — energy unit conversion. */
  convertEnergy(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertEnergy", input, options);
  }

  /** `POST /ConvertPower` — power unit conversion. */
  convertPower(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertPower", input, options);
  }

  /** `POST /ConvertSpeed` — speed unit conversion. */
  convertSpeed(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertSpeed", input, options);
  }

  /** `POST /ConvertTemperature` — temperature unit conversion. */
  convertTemperature(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertTemperature", input, options);
  }

  /** `POST /ConvertVolume` — volume unit conversion. */
  convertVolume(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertVolume", input, options);
  }

  /** `POST /ConvertWeight` — weight unit conversion. */
  convertWeight(input?: MeasurementConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertWeight", input, options);
  }

  // --------------------------------------------------------- Collections

  /** `POST /AddToCollection` — add an item to a collection. */
  addToCollection(input?: CollectionModifyInput, options: RequestOptions = {}): Promise<OutputCollectionResult> {
    return this.body("/AddToCollection", input, options);
  }

  /** `POST /RemoveFromCollection` — remove an item from a collection. */
  removeFromCollection(input?: CollectionModifyInput, options: RequestOptions = {}): Promise<OutputCollectionResult> {
    return this.body("/RemoveFromCollection", input, options);
  }

  /** `POST /CollectionContainsNumber` — does a numeric collection contain a value. */
  collectionContainsNumber(input?: CollectionSearchNumericInput, options: RequestOptions = {}): Promise<OutputCollectionNumber> {
    return this.body("/CollectionContainsNumber", input, options);
  }

  /** `POST /CollectionContainsString` — does any item contain a string. */
  collectionContainsString(input?: CollectionSearchInput, options: RequestOptions = {}): Promise<OutputCollectionString> {
    return this.body("/CollectionContainsString", input, options);
  }

  /** `POST /CollectionEndsWithString` — does any item end with a string. */
  collectionEndsWithString(input?: CollectionSearchInput, options: RequestOptions = {}): Promise<OutputCollectionString> {
    return this.body("/CollectionEndsWithString", input, options);
  }

  /** `POST /CollectionStartsWithString` — does any item start with a string. */
  collectionStartsWithString(input?: CollectionSearchInput, options: RequestOptions = {}): Promise<OutputCollectionString> {
    return this.body("/CollectionStartsWithString", input, options);
  }

  /** `POST /CollectionToJSON` — collection to a named JSON object. */
  collectionToJson(input?: CollectionConversionInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/CollectionToJSON", input, options);
  }

  /** `POST /CollectionToXML` — collection to an XML string. */
  collectionToXml(input?: CollectionConversionXmlInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/CollectionToXML", input, options);
  }

  /** `POST /CountCollection` — count the items of a collection. */
  countCollection(input?: CollectionCountInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/CountCollection", input, options);
  }

  /** `POST /FilterCollection` — filter strings by keyword. */
  filterCollection(input?: CollectionFilterInput, options: RequestOptions = {}): Promise<OutputCollectionResult> {
    return this.body("/FilterCollection", input, options);
  }

  /** `POST /ReplaceValuesInCollection` — replace whole or partial strings. */
  replaceValuesInCollection(input?: CollectionReplaceInput, options: RequestOptions = {}): Promise<OutputCollectionResult> {
    return this.body("/ReplaceValuesInCollection", input, options);
  }

  /** `POST /SortCollection` — sort a collection of strings. */
  sortCollection(input?: CollectionSortInput, options: RequestOptions = {}): Promise<OutputCollectionResult> {
    return this.body("/SortCollection", input, options);
  }

  /** `POST /SplitCollection` — split a collection by value or index. */
  splitCollection(input?: CollectionSplitInput, options: RequestOptions = {}): Promise<OutputMultiCollection> {
    return this.body("/SplitCollection", input, options);
  }

  // ---------------------------------------------------------------- Data

  /** `POST /CSVtoJSON` — CSV string to a JSON array. */
  csvToJson(input?: CsvConversionJsonInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/CSVtoJSON", input, options);
  }

  /** `POST /JSONtoCSV` — JSON array to a CSV string. */
  jsonToCsv(input?: JsonConversionCsvInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/JSONtoCSV", input, options);
  }

  /** `POST /JSONtoHTML` — JSON array to an HTML table. */
  jsonToHtml(input?: JsonConversionHtmlInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/JSONtoHTML", input, options);
  }

  /** `POST /JSONtoXML` — JSON object to an XML string. */
  jsonToXml(input?: JsonConversionXmlInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/JSONtoXML", input, options);
  }

  /** `POST /XMLtoJSON` — XML string to a JSON object. */
  xmlToJson(input?: XmlConversionJsonInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/XMLtoJSON", input, options);
  }

  /** `POST /QueryJSON` — query JSON with a JSONPath expression. */
  queryJson(input?: DataQueryInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/QueryJSON", input, options);
  }

  /** `POST /QueryXML` — query XML with an XPath expression. */
  queryXml(input?: DataQueryInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/QueryXML", input, options);
  }

  // ------------------------------------------------------------ DateTime

  /** `POST /DateTimeDifference` — difference between two dates. */
  dateTimeDifference(input?: DateTimeDifferenceInput, options: RequestOptions = {}): Promise<OutputDateDifference> {
    return this.body("/DateTimeDifference", input, options);
  }

  /** `POST /DateTimeInfo` — day of year, seconds and ticks of a date. */
  dateTimeInfo(input?: DateTimeInfoInput, options: RequestOptions = {}): Promise<OutputDateInfo> {
    return this.body("/DateTimeInfo", input, options);
  }

  /** `POST /FormatDateTime` — format a date/time string. */
  formatDateTime(input?: DateTimeFormatInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/FormatDateTime", input, options);
  }

  /** `POST /WorldTime` — convert a date/time between time zones. */
  worldTime(input?: DateTimeConversionInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/WorldTime", input, options);
  }

  // ------------------------------------------------------------- Finance

  /** `POST /ConvertCurrency` — convert an amount between currencies. */
  convertCurrency(input?: CurrencyConversionInput, options: RequestOptions = {}): Promise<OutputNumber> {
    return this.body("/ConvertCurrency", input, options);
  }

  /** `POST /FormatCurrency` — apply a currency symbol to a value. */
  formatCurrency(input?: CurrencyFormatInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/FormatCurrency", input, options);
  }

  /** `POST /MarketIndex` — current and historical market index data. */
  marketIndex(input?: MarketIndexInput, options: RequestOptions = {}): Promise<OutputMarketIndex> {
    return this.body("/MarketIndex", input, options);
  }

  /** `POST /StockPrices` — current and historical stock prices. */
  stockPrices(input?: StockPricesInput, options: RequestOptions = {}): Promise<OutputStockPrice> {
    return this.body("/StockPrices", input, options);
  }

  // ---------------------------------------------------------------- Text

  /** `POST /CompareStrings` — compare two strings. */
  compareStrings(input?: StringComparisonInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/CompareStrings", input, options);
  }

  /** `POST /ContainsString` — does a string contain another string. */
  containsString(input?: StringContainsInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/ContainsString", input, options);
  }

  /** `POST /ConvertCase` — upper, lower or title case. */
  convertCase(input?: CaseConversionInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/ConvertCase", input, options);
  }

  /** `POST /DecodeString` — Base64 decode. */
  decodeString(input?: StringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/DecodeString", input, options);
  }

  /** `POST /EncodeString` — Base64 encode. */
  encodeString(input?: StringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/EncodeString", input, options);
  }

  /** `POST /GenerateGuid` — generate a GUID. */
  generateGuid(input?: GenerateUniqueIdInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/GenerateGuid", input, options);
  }

  /** `POST /GenerateHash` — hash a string. */
  generateHash(input?: GenerateHashInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/GenerateHash", input, options);
  }

  /** `POST /JoinStrings` — join a collection of strings. */
  joinStrings(input?: JoinStringsInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/JoinStrings", input, options);
  }

  /** `POST /RedactString` — redact sensitive content. */
  redactString(input?: RedactStringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/RedactString", input, options);
  }

  /** `POST /ReplaceString` — replace a value inside a string. */
  replaceString(input?: ReplaceStringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/ReplaceString", input, options);
  }

  /** `POST /ShortenLink` — shorten a URL. */
  shortenLink(input?: StringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/ShortenLink", input, options);
  }

  /** `POST /SplitString` — split a string on one or more characters. */
  splitString(input?: SplitStringInput, options: RequestOptions = {}): Promise<OutputStringArray> {
    return this.body("/SplitString", input, options);
  }

  /** `POST /TranslateString` — translate a string. */
  translateString(input?: TranslateStringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/TranslateString", input, options);
  }

  /** `POST /TrimString` — trim leading and/or trailing whitespace. */
  trimString(input?: TrimStringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/TrimString", input, options);
  }

  /** `POST /URLDecode` — decode an encoded URL. */
  urlDecode(input?: StringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/URLDecode", input, options);
  }

  /** `POST /URLEncode` — encode a URL. */
  urlEncode(input?: StringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/URLEncode", input, options);
  }

  /** `POST /ValidateEmail` — validate an email address. */
  validateEmail(input?: StringInput, options: RequestOptions = {}): Promise<OutputString> {
    return this.body("/ValidateEmail", input, options);
  }

  /** `POST /VerifyHash` — verify a hash against its source string. */
  verifyHash(input?: VerifyHashInput, options: RequestOptions = {}): Promise<OutputBoolean> {
    return this.body("/VerifyHash", input, options);
  }

  // -------------------------------------------------------------- Binary

  /** `POST /StringToFile` — convert a text string into a downloadable file. */
  stringToFile(input?: StringToFileInput, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.binary("/StringToFile", input, options);
  }

  /** `POST /TextToSpeech` — synthesize speech audio from text. */
  textToSpeech(input?: TextToSpeechInput, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.binary("/TextToSpeech", input, options);
  }

  /** `POST /GenerateQRCode` — generate a QR code image. */
  generateQrCode(input?: QrCodeInput, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.binary("/GenerateQRCode", input, options);
  }

  // --------------------------------------------------------------- Files

  /** `POST /SpeechToText` — transcribe an audio file (multipart). */
  speechToText(input: SpeechToTextForm, options: RequestOptions = {}): Promise<OutputString> {
    return this.upload("/SpeechToText", input, options);
  }

  /** `POST /FileToString` — convert a file to a Base64 string (multipart). */
  fileToString(input: FileToStringForm, options: RequestOptions = {}): Promise<OutputString> {
    return this.upload("/FileToString", input, options);
  }

  /** `POST /ConvertImage` — convert an image between formats (multipart). */
  convertImage(input: ConvertImageForm, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.uploadBinary("/ConvertImage", input, options);
  }

  /** `POST /CropImage` — crop an image (multipart). */
  cropImage(input: CropImageForm, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.uploadBinary("/CropImage", input, options);
  }

  /** `POST /FlipImage` — flip an image horizontally or vertically (multipart). */
  flipImage(input: FlipImageForm, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.uploadBinary("/FlipImage", input, options);
  }

  /** `POST /ResizeImage` — resize an image (multipart). */
  resizeImage(input: ResizeImageForm, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.uploadBinary("/ResizeImage", input, options);
  }

  /** `POST /RotateImage` — rotate an image by a number of degrees (multipart). */
  rotateImage(input: RotateImageForm, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.uploadBinary("/RotateImage", input, options);
  }

  /** `POST /WatermarkImage` — add watermark text to an image (multipart). */
  watermarkImage(input: WatermarkImageForm, options: RequestOptions = {}): Promise<BinaryResult> {
    return this.uploadBinary("/WatermarkImage", input, options);
  }
}

/** Convenience factory mirroring `new PowerToolsClient(options)`. */
export function createClient(options: ClientOptions = {}): PowerToolsClient {
  return new PowerToolsClient(options);
}
