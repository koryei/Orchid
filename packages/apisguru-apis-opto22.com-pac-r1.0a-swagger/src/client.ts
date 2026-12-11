/**
 * Zero-dependency TypeScript SDK for the Opto 22 PAC Control REST API
 * (`apisguru-apis-opto22.com-pac-r1.0a-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and `btoa`.
 * Hostile input (SSRF origins, path traversal, CRLF injection, prototype
 * pollution, oversized payloads) is rejected by the checks in `./security`.
 */
import {
  MAX_RESPONSE_BYTES,
  assertSafeCredential,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathSegment,
  assertSafeQueryKey,
  assertSameOrigin,
  redactSecrets,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/device", operationId: "readDeviceDetails" },
  { method: "GET", path: "/device/strategy", operationId: "readStrategyDetails" },
  { method: "GET", path: "/device/strategy/ios/analogInputs", operationId: "readAnalogInputs" },
  { method: "GET", path: "/device/strategy/ios/analogInputs/{ioName}/eu", operationId: "readAnalogInputEu" },
  { method: "GET", path: "/device/strategy/ios/analogOutputs", operationId: "readAnalogOutputs" },
  { method: "GET", path: "/device/strategy/ios/analogOutputs/{ioName}/eu", operationId: "readAnalogOutputEu" },
  { method: "POST", path: "/device/strategy/ios/analogOutputs/{ioName}/eu", operationId: "writeAnalogOutputEu" },
  { method: "GET", path: "/device/strategy/ios/digitalInputs", operationId: "readDigitalInputs" },
  { method: "GET", path: "/device/strategy/ios/digitalInputs/{ioName}/state", operationId: "readDigitalInputState" },
  { method: "GET", path: "/device/strategy/ios/digitalOutputs", operationId: "readDigitalOutputs" },
  { method: "GET", path: "/device/strategy/ios/digitalOutputs/{ioName}/state", operationId: "readDigitalOutputState" },
  { method: "POST", path: "/device/strategy/ios/digitalOutputs/{ioName}/state", operationId: "writeDigitalOutputState" },
  { method: "GET", path: "/device/strategy/tables/floats", operationId: "readFloatTables" },
  { method: "GET", path: "/device/strategy/tables/floats/{tableName}", operationId: "readFloatTable" },
  { method: "POST", path: "/device/strategy/tables/floats/{tableName}", operationId: "writeFloatTable" },
  { method: "GET", path: "/device/strategy/tables/floats/{tableName}/{index}", operationId: "readFloatTableElement" },
  { method: "POST", path: "/device/strategy/tables/floats/{tableName}/{index}", operationId: "writeFloatTableElement" },
  { method: "GET", path: "/device/strategy/tables/int32s", operationId: "readInt32Tables" },
  { method: "GET", path: "/device/strategy/tables/int32s/{tableName}", operationId: "readInt32Table" },
  { method: "POST", path: "/device/strategy/tables/int32s/{tableName}", operationId: "writeInt32Table" },
  { method: "GET", path: "/device/strategy/tables/int32s/{tableName}/{index}", operationId: "readInt32TableElement" },
  { method: "POST", path: "/device/strategy/tables/int32s/{tableName}/{index}", operationId: "writeInt32TableElement" },
  { method: "GET", path: "/device/strategy/tables/int64s", operationId: "readInt64Tables" },
  { method: "GET", path: "/device/strategy/tables/int64s/{tableName}", operationId: "readInt64Table" },
  { method: "POST", path: "/device/strategy/tables/int64s/{tableName}", operationId: "writeInt64Table" },
  { method: "GET", path: "/device/strategy/tables/int64s/{tableName}/_string", operationId: "readInt64TableAsString" },
  { method: "POST", path: "/device/strategy/tables/int64s/{tableName}/_string", operationId: "writeInt64TableAsString" },
  { method: "GET", path: "/device/strategy/tables/int64s/{tableName}/{index}", operationId: "readInt64TableElement" },
  { method: "POST", path: "/device/strategy/tables/int64s/{tableName}/{index}", operationId: "writeInt64TableElement" },
  { method: "GET", path: "/device/strategy/tables/int64s/{tableName}/{index}/_string", operationId: "readInt64TableElementAsString" },
  { method: "POST", path: "/device/strategy/tables/int64s/{tableName}/{index}/_string", operationId: "writeInt64TableElementAsString" },
  { method: "GET", path: "/device/strategy/tables/strings", operationId: "readStringTables" },
  { method: "GET", path: "/device/strategy/tables/strings/{tableName}", operationId: "readStringTable" },
  { method: "POST", path: "/device/strategy/tables/strings/{tableName}", operationId: "writeStringTable" },
  { method: "GET", path: "/device/strategy/tables/strings/{tableName}/{index}", operationId: "readStringTableElement" },
  { method: "POST", path: "/device/strategy/tables/strings/{tableName}/{index}", operationId: "writeStringTableElement" },
  { method: "GET", path: "/device/strategy/vars/downTimers", operationId: "readDownTimerVars" },
  { method: "GET", path: "/device/strategy/vars/downTimers/{downTimerName}/value", operationId: "readDownTimerValue" },
  { method: "GET", path: "/device/strategy/vars/floats", operationId: "readFloatVars" },
  { method: "GET", path: "/device/strategy/vars/floats/{floatName}", operationId: "readFloatVar" },
  { method: "POST", path: "/device/strategy/vars/floats/{floatName}", operationId: "writeFloatVar" },
  { method: "GET", path: "/device/strategy/vars/int32s", operationId: "readInt32Vars" },
  { method: "GET", path: "/device/strategy/vars/int32s/{int32Name}", operationId: "readInt32Var" },
  { method: "POST", path: "/device/strategy/vars/int32s/{int32Name}", operationId: "writeInt32Var" },
  { method: "GET", path: "/device/strategy/vars/int64s", operationId: "readInt64Vars" },
  { method: "GET", path: "/device/strategy/vars/int64s/_string", operationId: "readInt64VarsAsStrings" },
  { method: "GET", path: "/device/strategy/vars/int64s/{int64Name}", operationId: "readInt64Var" },
  { method: "POST", path: "/device/strategy/vars/int64s/{int64Name}", operationId: "writeInt64Var" },
  { method: "GET", path: "/device/strategy/vars/int64s/{int64Name}/_string", operationId: "readInt64VarAsString" },
  { method: "POST", path: "/device/strategy/vars/int64s/{int64Name}/_string", operationId: "writeInt64VarAsString" },
  { method: "GET", path: "/device/strategy/vars/strings", operationId: "readStringVars" },
  { method: "GET", path: "/device/strategy/vars/strings/{stringName}", operationId: "readStringVar" },
  { method: "POST", path: "/device/strategy/vars/strings/{stringName}", operationId: "writeStringVar" },
  { method: "GET", path: "/device/strategy/vars/upTimers", operationId: "readUpTimerVars" },
  { method: "GET", path: "/device/strategy/vars/upTimers/{upTimerName}/value", operationId: "readUpTimerValue" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Controller identity, firmware and uptime. */
export interface ControllerResponse {
  readonly controllerType?: string;
  readonly firmwareDate?: string;
  readonly firmwareTime?: string;
  readonly firmwareVersion?: string;
  readonly mac1?: string;
  readonly mac2?: string;
  readonly upTimeSeconds?: number;
}

/** Currently loaded strategy metadata. */
export interface StrategyResponse {
  readonly crc?: string;
  readonly date?: string;
  readonly runningCharts?: number;
  readonly strategyName?: string;
  readonly time?: string;
}

/** A named float value (variable, timer or analog point). */
export interface FloatVar {
  readonly name?: string;
  readonly value?: number;
}

/** A named integer32 value. */
export interface Int32Var {
  readonly name?: string;
  readonly value?: number;
}

/** A named integer64 value. */
export interface Int64Var {
  readonly name?: string;
  readonly value?: number;
}

/** A named integer64 value expressed as a decimal string. */
export interface Int64VarAsString {
  readonly name?: string;
  readonly value?: string;
}

/** A named string value. */
export interface StringVar {
  readonly name?: string;
  readonly value?: string;
}

/** A named digital point state. */
export interface DigitalPointStateVar {
  readonly name?: string;
  readonly value?: boolean;
}

/** Table name and element count. */
export interface TableDef {
  readonly length?: number;
  readonly name?: string;
}

/** Single float value envelope. */
export interface FloatValueObject {
  readonly value?: number;
}

/** Single integer32 value envelope. */
export interface Int32ValueObject {
  readonly value?: number;
}

/** Single integer64 value envelope. */
export interface Int64ValueObject {
  readonly value?: number;
}

/** Single integer64 value envelope expressed as a decimal string. */
export interface Int64StringValueObject {
  readonly value?: string;
}

/** Single string value envelope. */
export interface StringValueObject {
  readonly value?: string;
}

/** Single digital point state envelope. */
export interface DigitalPointStateObject {
  readonly value?: boolean;
}

/** Error payload returned for 4xx responses. */
export interface ErrorResponse {
  readonly errorCode?: number;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://localhost/api/v1` (the document's relative server). */
  baseUrl?: string;
  /** API key ID, sent as the Basic Authentication userid. */
  keyId?: string;
  /** API key value, sent as the Basic Authentication password. */
  keyValue?: string;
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

/** Pagination for table reads and starting index for table writes. */
export interface TableRange {
  startIndex?: number;
  numElements?: number;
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

const DEFAULT_BASE_URL = "https://localhost/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  return sanitizeJson(parsed);
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    assertSafePathSegment(key, raw);
    return encodeURIComponent(raw);
  });
}

/**
 * Typed client for the Opto 22 PAC Control REST API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://1.2.3.4/api/v1", keyId, keyValue });
 * const device = await client.readDeviceDetails();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly keyId: string | undefined;
  private readonly keyValue: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.keyId = options.keyId;
    this.keyValue = options.keyValue;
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
    assertSameOrigin(url, new URL(base));
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private authHeader(): string | undefined {
    if (this.keyId === undefined || this.keyValue === undefined) {
      return undefined;
    }
    const id = assertSafeCredential("key id", this.keyId);
    const secret = assertSafeCredential("key value", this.keyValue);
    return `Basic ${btoa(`${id}:${secret}`)}`;
  }

  private redacted(message: string): string {
    return redactSecrets(message, [this.keyId, this.keyValue, this.authHeader()]);
  }

  private rangeQuery(range: TableRange, includeElements: boolean): Record<string, QueryValue> {
    return {
      startIndex: range.startIndex,
      numElements: includeElements ? range.numElements : undefined,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        const auth = this.authHeader();
        if (auth !== undefined) {
          headers.set("Authorization", auth);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response body exceeds the maximum allowed size", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redacted(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redacted(error.message));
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

  /** `GET /device` — controller type, firmware, MAC addresses and uptime. */
  readDeviceDetails(options: RequestOptions = {}): Promise<ControllerResponse> {
    return this.request<ControllerResponse>("GET", "/device", {}, undefined, options);
  }

  /** `GET /device/strategy` — name, date, time, CRC and running chart count. */
  readStrategyDetails(options: RequestOptions = {}): Promise<StrategyResponse> {
    return this.request<StrategyResponse>("GET", "/device/strategy", {}, undefined, options);
  }

  /** `GET /device/strategy/ios/analogInputs` — analog inputs with engineering units. */
  readAnalogInputs(options: RequestOptions = {}): Promise<FloatVar[]> {
    return this.request<FloatVar[]>("GET", "/device/strategy/ios/analogInputs", {}, undefined, options);
  }

  /** `GET /device/strategy/ios/analogInputs/{ioName}/eu` — analog input value in EU. */
  readAnalogInputEu(ioName: string, options: RequestOptions = {}): Promise<FloatValueObject> {
    return this.request<FloatValueObject>(
      "GET",
      fillPath("/device/strategy/ios/analogInputs/{ioName}/eu", { ioName }),
      {},
      undefined,
      options
    );
  }

  /** `GET /device/strategy/ios/analogOutputs` — analog outputs with engineering units. */
  readAnalogOutputs(options: RequestOptions = {}): Promise<FloatVar[]> {
    return this.request<FloatVar[]>("GET", "/device/strategy/ios/analogOutputs", {}, undefined, options);
  }

  /** `GET /device/strategy/ios/analogOutputs/{ioName}/eu` — analog output value in EU. */
  readAnalogOutputEu(ioName: string, options: RequestOptions = {}): Promise<FloatValueObject> {
    return this.request<FloatValueObject>(
      "GET",
      fillPath("/device/strategy/ios/analogOutputs/{ioName}/eu", { ioName }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/ios/analogOutputs/{ioName}/eu` — set an analog output in EU. */
  writeAnalogOutputEu(ioName: string, body: FloatValueObject, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/ios/analogOutputs/{ioName}/eu", { ioName }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/ios/digitalInputs` — every digital input and its state. */
  readDigitalInputs(options: RequestOptions = {}): Promise<DigitalPointStateVar[]> {
    return this.request<DigitalPointStateVar[]>(
      "GET",
      "/device/strategy/ios/digitalInputs",
      {},
      undefined,
      options
    );
  }

  /** `GET /device/strategy/ios/digitalInputs/{ioName}/state` — one digital input state. */
  readDigitalInputState(ioName: string, options: RequestOptions = {}): Promise<DigitalPointStateObject> {
    return this.request<DigitalPointStateObject>(
      "GET",
      fillPath("/device/strategy/ios/digitalInputs/{ioName}/state", { ioName }),
      {},
      undefined,
      options
    );
  }

  /** `GET /device/strategy/ios/digitalOutputs` — every digital output and its state. */
  readDigitalOutputs(options: RequestOptions = {}): Promise<DigitalPointStateVar[]> {
    return this.request<DigitalPointStateVar[]>(
      "GET",
      "/device/strategy/ios/digitalOutputs",
      {},
      undefined,
      options
    );
  }

  /** `GET /device/strategy/ios/digitalOutputs/{ioName}/state` — one digital output state. */
  readDigitalOutputState(ioName: string, options: RequestOptions = {}): Promise<DigitalPointStateObject> {
    return this.request<DigitalPointStateObject>(
      "GET",
      fillPath("/device/strategy/ios/digitalOutputs/{ioName}/state", { ioName }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/ios/digitalOutputs/{ioName}/state` — set a digital output state. */
  writeDigitalOutputState(
    ioName: string,
    body: DigitalPointStateObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/ios/digitalOutputs/{ioName}/state", { ioName }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/floats` — every float table definition. */
  readFloatTables(options: RequestOptions = {}): Promise<TableDef[]> {
    return this.request<TableDef[]>("GET", "/device/strategy/tables/floats", {}, undefined, options);
  }

  /** `GET /device/strategy/tables/floats/{tableName}` — read float table elements. */
  readFloatTable(tableName: string, range: TableRange = {}, options: RequestOptions = {}): Promise<number[]> {
    return this.request<number[]>(
      "GET",
      fillPath("/device/strategy/tables/floats/{tableName}", { tableName }),
      this.rangeQuery(range, true),
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/floats/{tableName}` — write float table elements. */
  writeFloatTable(
    tableName: string,
    body: readonly number[],
    range: TableRange = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/floats/{tableName}", { tableName }),
      this.rangeQuery(range, false),
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/floats/{tableName}/{index}` — read one float element. */
  readFloatTableElement(tableName: string, index: number, options: RequestOptions = {}): Promise<FloatValueObject> {
    return this.request<FloatValueObject>(
      "GET",
      fillPath("/device/strategy/tables/floats/{tableName}/{index}", { tableName, index }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/floats/{tableName}/{index}` — write one float element. */
  writeFloatTableElement(
    tableName: string,
    index: number,
    body: FloatValueObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/floats/{tableName}/{index}", { tableName, index }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/int32s` — every integer32 table definition. */
  readInt32Tables(options: RequestOptions = {}): Promise<TableDef[]> {
    return this.request<TableDef[]>("GET", "/device/strategy/tables/int32s", {}, undefined, options);
  }

  /** `GET /device/strategy/tables/int32s/{tableName}` — read integer32 table elements. */
  readInt32Table(tableName: string, range: TableRange = {}, options: RequestOptions = {}): Promise<number[]> {
    return this.request<number[]>(
      "GET",
      fillPath("/device/strategy/tables/int32s/{tableName}", { tableName }),
      this.rangeQuery(range, true),
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/int32s/{tableName}` — write integer32 table elements. */
  writeInt32Table(
    tableName: string,
    body: readonly number[],
    range: TableRange = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/int32s/{tableName}", { tableName }),
      this.rangeQuery(range, false),
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/int32s/{tableName}/{index}` — read one integer32 element. */
  readInt32TableElement(tableName: string, index: number, options: RequestOptions = {}): Promise<Int32ValueObject> {
    return this.request<Int32ValueObject>(
      "GET",
      fillPath("/device/strategy/tables/int32s/{tableName}/{index}", { tableName, index }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/int32s/{tableName}/{index}` — write one integer32 element. */
  writeInt32TableElement(
    tableName: string,
    index: number,
    body: Int32ValueObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/int32s/{tableName}/{index}", { tableName, index }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/int64s` — every integer64 table definition. */
  readInt64Tables(options: RequestOptions = {}): Promise<TableDef[]> {
    return this.request<TableDef[]>("GET", "/device/strategy/tables/int64s", {}, undefined, options);
  }

  /** `GET /device/strategy/tables/int64s/{tableName}` — read integer64 table elements. */
  readInt64Table(tableName: string, range: TableRange = {}, options: RequestOptions = {}): Promise<number[]> {
    return this.request<number[]>(
      "GET",
      fillPath("/device/strategy/tables/int64s/{tableName}", { tableName }),
      this.rangeQuery(range, true),
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/int64s/{tableName}` — write integer64 table elements. */
  writeInt64Table(
    tableName: string,
    body: readonly number[],
    range: TableRange = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/int64s/{tableName}", { tableName }),
      this.rangeQuery(range, false),
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/int64s/{tableName}/_string` — read integer64 elements as strings. */
  readInt64TableAsString(tableName: string, range: TableRange = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>(
      "GET",
      fillPath("/device/strategy/tables/int64s/{tableName}/_string", { tableName }),
      this.rangeQuery(range, true),
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/int64s/{tableName}/_string` — write integer64 elements as strings. */
  writeInt64TableAsString(
    tableName: string,
    body: readonly string[],
    range: TableRange = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/int64s/{tableName}/_string", { tableName }),
      this.rangeQuery(range, false),
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/int64s/{tableName}/{index}` — read one integer64 element. */
  readInt64TableElement(tableName: string, index: number, options: RequestOptions = {}): Promise<Int64ValueObject> {
    return this.request<Int64ValueObject>(
      "GET",
      fillPath("/device/strategy/tables/int64s/{tableName}/{index}", { tableName, index }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/int64s/{tableName}/{index}` — write one integer64 element. */
  writeInt64TableElement(
    tableName: string,
    index: number,
    body: Int64ValueObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/int64s/{tableName}/{index}", { tableName, index }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/int64s/{tableName}/{index}/_string` — read one element as string. */
  readInt64TableElementAsString(
    tableName: string,
    index: number,
    options: RequestOptions = {}
  ): Promise<Int64StringValueObject> {
    return this.request<Int64StringValueObject>(
      "GET",
      fillPath("/device/strategy/tables/int64s/{tableName}/{index}/_string", { tableName, index }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/int64s/{tableName}/{index}/_string` — write one element as string. */
  writeInt64TableElementAsString(
    tableName: string,
    index: number,
    body: Int64StringValueObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/int64s/{tableName}/{index}/_string", { tableName, index }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/strings` — every string table definition. */
  readStringTables(options: RequestOptions = {}): Promise<TableDef[]> {
    return this.request<TableDef[]>("GET", "/device/strategy/tables/strings", {}, undefined, options);
  }

  /** `GET /device/strategy/tables/strings/{tableName}` — read string table elements. */
  readStringTable(tableName: string, range: TableRange = {}, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>(
      "GET",
      fillPath("/device/strategy/tables/strings/{tableName}", { tableName }),
      this.rangeQuery(range, true),
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/strings/{tableName}` — write string table elements. */
  writeStringTable(
    tableName: string,
    body: readonly string[],
    range: TableRange = {},
    options: RequestOptions = {}
  ): Promise<ErrorResponse> {
    return this.request<ErrorResponse>(
      "POST",
      fillPath("/device/strategy/tables/strings/{tableName}", { tableName }),
      this.rangeQuery(range, false),
      body,
      options
    );
  }

  /** `GET /device/strategy/tables/strings/{tableName}/{index}` — read one string element. */
  readStringTableElement(
    tableName: string,
    index: number,
    options: RequestOptions = {}
  ): Promise<StringValueObject> {
    return this.request<StringValueObject>(
      "GET",
      fillPath("/device/strategy/tables/strings/{tableName}/{index}", { tableName, index }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/tables/strings/{tableName}/{index}` — write one string element. */
  writeStringTableElement(
    tableName: string,
    index: number,
    body: StringValueObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/tables/strings/{tableName}/{index}", { tableName, index }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/vars/downTimers` — every down timer and its value. */
  readDownTimerVars(options: RequestOptions = {}): Promise<FloatVar[]> {
    return this.request<FloatVar[]>("GET", "/device/strategy/vars/downTimers", {}, undefined, options);
  }

  /** `GET /device/strategy/vars/downTimers/{downTimerName}/value` — one down timer value. */
  readDownTimerValue(downTimerName: string, options: RequestOptions = {}): Promise<FloatValueObject> {
    return this.request<FloatValueObject>(
      "GET",
      fillPath("/device/strategy/vars/downTimers/{downTimerName}/value", { downTimerName }),
      {},
      undefined,
      options
    );
  }

  /** `GET /device/strategy/vars/floats` — every float variable and its value. */
  readFloatVars(options: RequestOptions = {}): Promise<FloatVar[]> {
    return this.request<FloatVar[]>("GET", "/device/strategy/vars/floats", {}, undefined, options);
  }

  /** `GET /device/strategy/vars/floats/{floatName}` — one float variable value. */
  readFloatVar(floatName: string, options: RequestOptions = {}): Promise<FloatValueObject> {
    return this.request<FloatValueObject>(
      "GET",
      fillPath("/device/strategy/vars/floats/{floatName}", { floatName }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/vars/floats/{floatName}` — set a float variable value. */
  writeFloatVar(floatName: string, body: FloatValueObject, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/vars/floats/{floatName}", { floatName }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/vars/int32s` — every integer32 variable and its value. */
  readInt32Vars(options: RequestOptions = {}): Promise<Int32Var[]> {
    return this.request<Int32Var[]>("GET", "/device/strategy/vars/int32s", {}, undefined, options);
  }

  /** `GET /device/strategy/vars/int32s/{int32Name}` — one integer32 variable value. */
  readInt32Var(int32Name: string, options: RequestOptions = {}): Promise<Int32ValueObject> {
    return this.request<Int32ValueObject>(
      "GET",
      fillPath("/device/strategy/vars/int32s/{int32Name}", { int32Name }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/vars/int32s/{int32Name}` — set an integer32 variable value. */
  writeInt32Var(int32Name: string, body: Int32ValueObject, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/vars/int32s/{int32Name}", { int32Name }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/vars/int64s` — every integer64 variable and its value. */
  readInt64Vars(options: RequestOptions = {}): Promise<Int64Var[]> {
    return this.request<Int64Var[]>("GET", "/device/strategy/vars/int64s", {}, undefined, options);
  }

  /** `GET /device/strategy/vars/int64s/_string` — every integer64 variable as decimal strings. */
  readInt64VarsAsStrings(options: RequestOptions = {}): Promise<Int64VarAsString[]> {
    return this.request<Int64VarAsString[]>(
      "GET",
      "/device/strategy/vars/int64s/_string",
      {},
      undefined,
      options
    );
  }

  /** `GET /device/strategy/vars/int64s/{int64Name}` — one integer64 variable value. */
  readInt64Var(int64Name: string, options: RequestOptions = {}): Promise<Int64ValueObject> {
    return this.request<Int64ValueObject>(
      "GET",
      fillPath("/device/strategy/vars/int64s/{int64Name}", { int64Name }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/vars/int64s/{int64Name}` — set an integer64 variable value. */
  writeInt64Var(int64Name: string, body: Int64ValueObject, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/vars/int64s/{int64Name}", { int64Name }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/vars/int64s/{int64Name}/_string` — one integer64 variable as a string. */
  readInt64VarAsString(int64Name: string, options: RequestOptions = {}): Promise<Int64StringValueObject> {
    return this.request<Int64StringValueObject>(
      "GET",
      fillPath("/device/strategy/vars/int64s/{int64Name}/_string", { int64Name }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/vars/int64s/{int64Name}/_string` — set an integer64 variable from a string. */
  writeInt64VarAsString(
    int64Name: string,
    body: Int64StringValueObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath("/device/strategy/vars/int64s/{int64Name}/_string", { int64Name }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/vars/strings` — every string variable and its value. */
  readStringVars(options: RequestOptions = {}): Promise<StringVar[]> {
    return this.request<StringVar[]>("GET", "/device/strategy/vars/strings", {}, undefined, options);
  }

  /** `GET /device/strategy/vars/strings/{stringName}` — one string variable value. */
  readStringVar(stringName: string, options: RequestOptions = {}): Promise<StringValueObject> {
    return this.request<StringValueObject>(
      "GET",
      fillPath("/device/strategy/vars/strings/{stringName}", { stringName }),
      {},
      undefined,
      options
    );
  }

  /** `POST /device/strategy/vars/strings/{stringName}` — set a string variable value. */
  writeStringVar(stringName: string, body: StringValueObject, options: RequestOptions = {}): Promise<ErrorResponse> {
    return this.request<ErrorResponse>(
      "POST",
      fillPath("/device/strategy/vars/strings/{stringName}", { stringName }),
      {},
      body,
      options
    );
  }

  /** `GET /device/strategy/vars/upTimers` — every up timer and its value. */
  readUpTimerVars(options: RequestOptions = {}): Promise<FloatVar[]> {
    return this.request<FloatVar[]>("GET", "/device/strategy/vars/upTimers", {}, undefined, options);
  }

  /** `GET /device/strategy/vars/upTimers/{upTimerName}/value` — one up timer value. */
  readUpTimerValue(upTimerName: string, options: RequestOptions = {}): Promise<FloatValueObject> {
    return this.request<FloatValueObject>(
      "GET",
      fillPath("/device/strategy/vars/upTimers/{upTimerName}/value", { upTimerName }),
      {},
      undefined,
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
