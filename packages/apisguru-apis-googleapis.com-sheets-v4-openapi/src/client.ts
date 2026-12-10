/**
 * Zero-dependency TypeScript SDK for the Google Sheets API v4
 * (`apisguru-apis-googleapis.com-sheets-v4-openapi`).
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
  { method: "POST", path: "/v4/spreadsheets", operationId: "sheets.spreadsheets.create" },
  { method: "GET", path: "/v4/spreadsheets/{spreadsheetId}", operationId: "sheets.spreadsheets.get" },
  {
    method: "GET",
    path: "/v4/spreadsheets/{spreadsheetId}/developerMetadata/{metadataId}",
    operationId: "sheets.spreadsheets.developerMetadata.get",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/developerMetadata:search",
    operationId: "sheets.spreadsheets.developerMetadata.search",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/sheets/{sheetId}:copyTo",
    operationId: "sheets.spreadsheets.sheets.copyTo",
  },
  {
    method: "GET",
    path: "/v4/spreadsheets/{spreadsheetId}/values/{range}",
    operationId: "sheets.spreadsheets.values.get",
  },
  {
    method: "PUT",
    path: "/v4/spreadsheets/{spreadsheetId}/values/{range}",
    operationId: "sheets.spreadsheets.values.update",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/values/{range}:append",
    operationId: "sheets.spreadsheets.values.append",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/values/{range}:clear",
    operationId: "sheets.spreadsheets.values.clear",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/values:batchClear",
    operationId: "sheets.spreadsheets.values.batchClear",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/values:batchClearByDataFilter",
    operationId: "sheets.spreadsheets.values.batchClearByDataFilter",
  },
  {
    method: "GET",
    path: "/v4/spreadsheets/{spreadsheetId}/values:batchGet",
    operationId: "sheets.spreadsheets.values.batchGet",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/values:batchGetByDataFilter",
    operationId: "sheets.spreadsheets.values.batchGetByDataFilter",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/values:batchUpdate",
    operationId: "sheets.spreadsheets.values.batchUpdate",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}/values:batchUpdateByDataFilter",
    operationId: "sheets.spreadsheets.values.batchUpdateByDataFilter",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}:batchUpdate",
    operationId: "sheets.spreadsheets.batchUpdate",
  },
  {
    method: "POST",
    path: "/v4/spreadsheets/{spreadsheetId}:getByDataFilter",
    operationId: "sheets.spreadsheets.getByDataFilter",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An untyped JSON document returned by the Sheets API. */
export type JsonObject = Record<string, unknown>;

/** A cell value: string, number, boolean or nested array of those. */
export type CellValue = string | number | boolean | null | readonly CellValue[];

/** Data within a range of a spreadsheet. */
export interface ValueRange {
  readonly range?: string;
  readonly majorDimension?: "DIMENSION_UNSPECIFIED" | "ROWS" | "COLUMNS";
  readonly values?: readonly (readonly CellValue[])[];
}

/** Query parameters shared by every Google discovery-style operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSON-P callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Parameters for `sheets.spreadsheets.get`. */
export interface GetSpreadsheetParams extends CommonParams {
  /** True if grid data should be returned. */
  includeGridData?: boolean;
  /** The ranges to retrieve from the spreadsheet. */
  ranges?: readonly string[];
}

/** Parameters for value read operations. */
export interface GetValuesParams extends CommonParams {
  dateTimeRenderOption?: "SERIAL_NUMBER" | "FORMATTED_STRING";
  majorDimension?: "DIMENSION_UNSPECIFIED" | "ROWS" | "COLUMNS";
  valueRenderOption?: "FORMATTED_VALUE" | "UNFORMATTED_VALUE" | "FORMULA";
}

/** Parameters for `sheets.spreadsheets.values.update`. */
export interface UpdateValuesParams extends GetValuesParams {
  includeValuesInResponse?: boolean;
  responseDateTimeRenderOption?: "SERIAL_NUMBER" | "FORMATTED_STRING";
  responseValueRenderOption?: "FORMATTED_VALUE" | "UNFORMATTED_VALUE" | "FORMULA";
  valueInputOption?: "INPUT_VALUE_OPTION_UNSPECIFIED" | "RAW" | "USER_ENTERED";
}

/** Parameters for `sheets.spreadsheets.values.append`. */
export interface AppendValuesParams extends UpdateValuesParams {
  insertDataOption?: "OVERWRITE" | "INSERT_ROWS";
}

/** Parameters for `sheets.spreadsheets.values.batchGet`. */
export interface BatchGetValuesParams extends GetValuesParams {
  /** The A1 or R1C1 notations of the ranges to retrieve values from. */
  ranges?: readonly string[];
}

const DEFAULT_BASE_URL = "https://sheets.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_TYPE = "application/json";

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

function queryOf(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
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

function withQuery(base: Record<string, QueryValue>, extra: Record<string, QueryValue>): Record<string, QueryValue> {
  return { ...base, ...extra };
}

function fillPath(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Google Sheets API v4.
 *
 * @example
 * const client = new OrchidClient();
 * const sheet = await client.getSpreadsheet("spreadsheet-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v4/spreadsheets` — create a spreadsheet. */
  async createSpreadsheet(body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/spreadsheets", queryOf(params), body, options);
  }

  /** `GET /v4/spreadsheets/{spreadsheetId}` — read a spreadsheet. */
  async getSpreadsheet(spreadsheetId: string, params: GetSpreadsheetParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/v4/spreadsheets/{spreadsheetId}", { spreadsheetId }),
      withQuery(queryOf(params), { includeGridData: params.includeGridData, ranges: params.ranges?.join(",") }),
      undefined,
      options
    );
  }

  /** `GET /v4/spreadsheets/{spreadsheetId}/developerMetadata/{metadataId}`. */
  async getDeveloperMetadata(spreadsheetId: string, metadataId: number, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/v4/spreadsheets/{spreadsheetId}/developerMetadata/{metadataId}", { spreadsheetId, metadataId }),
      queryOf(params),
      undefined,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/developerMetadata:search`. */
  async searchDeveloperMetadata(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/developerMetadata:search", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/sheets/{sheetId}:copyTo`. */
  async copySheetTo(spreadsheetId: string, sheetId: number, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/sheets/{sheetId}:copyTo", { spreadsheetId, sheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `GET /v4/spreadsheets/{spreadsheetId}/values/{range}` — read values. */
  async getValues(spreadsheetId: string, range: string, params: GetValuesParams = {}, options: RequestOptions = {}): Promise<ValueRange> {
    return this.request<ValueRange>(
      "GET",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values/{range}", { spreadsheetId, range }),
      withQuery(queryOf(params), {
        dateTimeRenderOption: params.dateTimeRenderOption,
        majorDimension: params.majorDimension,
        valueRenderOption: params.valueRenderOption,
      }),
      undefined,
      options
    );
  }

  /** `PUT /v4/spreadsheets/{spreadsheetId}/values/{range}` — write values. */
  async updateValues(spreadsheetId: string, range: string, body: ValueRange = {}, params: UpdateValuesParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values/{range}", { spreadsheetId, range }),
      withQuery(queryOf(params), {
        includeValuesInResponse: params.includeValuesInResponse,
        responseDateTimeRenderOption: params.responseDateTimeRenderOption,
        responseValueRenderOption: params.responseValueRenderOption,
        valueInputOption: params.valueInputOption,
      }),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/values/{range}:append`. */
  async appendValues(spreadsheetId: string, range: string, body: ValueRange = {}, params: AppendValuesParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values/{range}:append", { spreadsheetId, range }),
      withQuery(queryOf(params), {
        includeValuesInResponse: params.includeValuesInResponse,
        insertDataOption: params.insertDataOption,
        responseDateTimeRenderOption: params.responseDateTimeRenderOption,
        responseValueRenderOption: params.responseValueRenderOption,
        valueInputOption: params.valueInputOption,
      }),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/values/{range}:clear`. */
  async clearValues(spreadsheetId: string, range: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values/{range}:clear", { spreadsheetId, range }),
      queryOf(params),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/values:batchClear`. */
  async batchClearValues(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values:batchClear", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/values:batchClearByDataFilter`. */
  async batchClearValuesByDataFilter(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values:batchClearByDataFilter", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `GET /v4/spreadsheets/{spreadsheetId}/values:batchGet` — read many ranges. */
  async batchGetValues(spreadsheetId: string, params: BatchGetValuesParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values:batchGet", { spreadsheetId }),
      withQuery(queryOf(params), {
        dateTimeRenderOption: params.dateTimeRenderOption,
        majorDimension: params.majorDimension,
        ranges: params.ranges?.join(","),
        valueRenderOption: params.valueRenderOption,
      }),
      undefined,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/values:batchGetByDataFilter`. */
  async batchGetValuesByDataFilter(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values:batchGetByDataFilter", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdate`. */
  async batchUpdateValues(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values:batchUpdate", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdateByDataFilter`. */
  async batchUpdateValuesByDataFilter(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}/values:batchUpdateByDataFilter", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}:batchUpdate` — apply structural updates. */
  async batchUpdateSpreadsheet(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}:batchUpdate", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  /** `POST /v4/spreadsheets/{spreadsheetId}:getByDataFilter` — read selected subsets. */
  async getSpreadsheetByDataFilter(spreadsheetId: string, body: JsonObject = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/v4/spreadsheets/{spreadsheetId}:getByDataFilter", { spreadsheetId }),
      queryOf(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", JSON_TYPE);
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_TYPE);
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
