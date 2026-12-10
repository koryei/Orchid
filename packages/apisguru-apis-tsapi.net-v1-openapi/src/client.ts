/**
 * Zero-dependency TypeScript SDK for the TSAPI survey analytics API
 * (`apisguru-apis-tsapi.net-v1-openapi`).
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
  { method: "GET", path: "/Surveys", operationId: "listSurveys" },
  { method: "GET", path: "/Surveys/{surveyId}/Interviews", operationId: "listInterviews" },
  { method: "GET", path: "/Surveys/{surveyId}/Metadata", operationId: "getSurveyMetadata" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Mode of an alternative label. */
export type AltLabelMode = 1 | 2;

/** How a variable value is used. */
export type UseType = 1 | 2 | 3 | 4;

/** Parent variable type discriminator. */
export type ParentType = 1 | 2 | 3;

/** Variable type discriminator. */
export type VariableType = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** An alternative label for a label. */
export interface AltLabel {
  readonly langIdent?: string | null;
  readonly mode?: AltLabelMode;
  readonly text?: string | null;
}

/** Reference to a parent value/variable pair. */
export interface ParentRef {
  readonly parentValueIdent?: string | null;
  readonly parentVariableIdent?: string | null;
}

/** A single answered data item. */
export interface DataItem {
  readonly ident?: string | null;
  readonly parentIdent?: ParentRef | null;
  readonly values?: readonly string[] | null;
}

/** Hierarchy level reference. */
export interface Level {
  readonly ident?: string | null;
}

/** A node of the hierarchical interview tree. */
export interface HierarchicalInterview {
  readonly dataItems?: readonly DataItem[] | null;
  readonly hierarchicalInterviews?: readonly HierarchicalInterview[] | null;
  readonly ident?: string | null;
  readonly level?: Level | null;
}

/** Interview record returned for a survey. */
export interface Interview {
  readonly dataItems?: readonly DataItem[] | null;
  readonly hierarchicalInterviews?: readonly HierarchicalInterview[] | null;
  readonly ident?: string | null;
}

/** Human readable label with optional translations. */
export interface Label {
  readonly altLabels?: readonly AltLabel[] | null;
  readonly text?: string | null;
}

/** A language supported by a survey. */
export interface Language {
  readonly ident?: string | null;
  readonly name?: string | null;
  readonly subLanguages?: readonly Language[] | null;
}

/** Parent details for a hierarchy node. */
export interface ParentDetails {
  readonly level?: string | null;
  readonly linkVar?: string | null;
  readonly ordered?: boolean;
}

/** Hierarchy entry inside survey metadata. */
export interface Hierarchy {
  readonly ident?: string | null;
  readonly metadata?: SurveyMetadataBase | null;
  readonly parent?: ParentDetails | null;
}

/** Range of a value list. */
export interface ValueRange {
  readonly from?: string | null;
  readonly to?: string | null;
}

/** A single answer option. */
export interface Value {
  readonly code?: string | null;
  readonly ident?: string | null;
  readonly label?: Label | null;
  readonly score?: number | null;
}

/** Values (and optional range) for a variable. */
export interface VariableValues {
  readonly range?: ValueRange | null;
  readonly values?: readonly Value[] | null;
}

/** A survey variable/question definition. */
export interface Variable {
  readonly ident?: string | null;
  readonly label?: Label | null;
  readonly maxResponses?: number;
  readonly name?: string | null;
  readonly parentType?: ParentType;
  readonly questions?: readonly Variable[] | null;
  readonly type?: VariableType;
  readonly use?: UseType;
  readonly variableValues?: VariableValues | null;
}

/** Summary of an available survey. */
export interface SurveyDetail {
  readonly id?: string;
  readonly name?: string | null;
  readonly title?: string | null;
}

/** Metadata shared between a survey and its hierarchies. */
export interface SurveyMetadataBase {
  readonly interviewCount?: number;
  readonly languages?: readonly Language[] | null;
  readonly name?: string | null;
  readonly title?: string | null;
  readonly variables?: readonly Variable[] | null;
}

/** Full metadata for a survey. */
export interface SurveyMetadata extends SurveyMetadataBase {
  readonly hierarchies?: readonly Hierarchy[] | null;
}

/** Paging parameters accepted by {@link TsapiClient.listInterviews}. */
export interface InterviewParams {
  /** Zero-based offset of the first interview to return. */
  start?: number;
  /** Maximum number of interviews to return. */
  maxLength?: number;
}

/** Constructor options for {@link TsapiClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.tsapi.net`. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://api.tsapi.net";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[/\\]/.test(value) || value.includes("..")) {
    throw new Error("Invalid path parameter (path traversal blocked)");
  }
  return encodeURIComponent(value);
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
 * Typed client for the TSAPI survey analytics API.
 *
 * @example
 * const client = new TsapiClient({ apiKey: process.env.TSAPI_TOKEN });
 * const surveys = await client.listSurveys();
 */
export class TsapiClient {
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

  /** `GET /Surveys` — returns a list of available surveys. */
  async listSurveys(options: RequestOptions = {}): Promise<SurveyDetail[]> {
    return this.request<SurveyDetail[]>("GET", "/Surveys", {}, options);
  }

  /** `GET /Surveys/{surveyId}/Interviews` — fetches interview records for a survey. */
  async listInterviews(
    surveyId: string,
    params: InterviewParams = {},
    options: RequestOptions = {}
  ): Promise<Interview[]> {
    const segment = encodePathSegment(surveyId);
    return this.request<Interview[]>(
      "GET",
      `/Surveys/${segment}/Interviews`,
      { start: params.start, maxLength: params.maxLength },
      options
    );
  }

  /** `GET /Surveys/{surveyId}/Metadata` — fetches the metadata for a survey. */
  async getSurveyMetadata(surveyId: string, options: RequestOptions = {}): Promise<SurveyMetadata> {
    const segment = encodePathSegment(surveyId);
    return this.request<SurveyMetadata>("GET", `/Surveys/${segment}/Metadata`, {}, options);
  }

  /** Whether a value is a well-formed survey identifier (UUID). */
  static isSurveyId(value: string): boolean {
    return UUID_PATTERN.test(value);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new TsapiClient(options)`. */
export function createClient(options: ClientOptions = {}): TsapiClient {
  return new TsapiClient(options);
}
