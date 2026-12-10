/**
 * Zero-dependency TypeScript SDK for the UK Parliament Statutory Instruments API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-parliament.uk-statutoryinstruments-v1-openapi.json`.
 */
import type {
  BusinessItemResource,
  BusinessItemResourceCollection,
  House,
  LaidPaperType,
  LayingBodyResourceCollection,
  ParliamentaryProcess,
  ProcedureDetailsResource,
  ProcedureResourceCollection,
  ProposedNegativeStatutoryInstrumentQuery,
  ProposedNegativeStatutoryInstrumentResource,
  ProposedNegativeStatutoryInstrumentResourceCollection,
  StatutoryInstrumentQuery,
  StatutoryInstrumentResource,
  StatutoryInstrumentResourceCollection,
  StatutoryInstrumentType,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link StatutoryInstrumentsClient}. */
export interface StatutoryInstrumentsClientOptions {
  /** API root, defaults to `https://statutoryinstruments-api.parliament.uk`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link StatutoryInstrumentsClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class StatutoryInstrumentsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "StatutoryInstrumentsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://statutoryinstruments-api.parliament.uk";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof StatutoryInstrumentsApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the UK Parliament Statutory Instruments API v1. */
export class StatutoryInstrumentsClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: StatutoryInstrumentsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof StatutoryInstrumentsApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new StatutoryInstrumentsApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- BusinessItem -------------------------------------------------------

  /** `GET /api/v1/BusinessItem/{id}` - Returns business item by ID. */
  getBusinessItemById(id: string, query: { LaidPaper?: LaidPaperType } = {}): Promise<BusinessItemResource> {
    return this.request<BusinessItemResource>("GET", "/api/v1/BusinessItem/{id}", {
      pathParams: { id },
      query: { LaidPaper: query.LaidPaper },
    });
  }

  // ---- LayingBody ---------------------------------------------------------

  /** `GET /api/v1/LayingBody` - Returns all laying bodies. */
  getLayingBodies(): Promise<LayingBodyResourceCollection> {
    return this.request<LayingBodyResourceCollection>("GET", "/api/v1/LayingBody");
  }

  // ---- Procedure ----------------------------------------------------------

  /** `GET /api/v1/Procedure` - Returns all procedures. */
  getProcedures(): Promise<ProcedureResourceCollection> {
    return this.request<ProcedureResourceCollection>("GET", "/api/v1/Procedure");
  }

  /** `GET /api/v1/Procedure/{id}` - Returns procedure by ID. */
  getProcedureById(id: string): Promise<ProcedureDetailsResource> {
    return this.request<ProcedureDetailsResource>("GET", "/api/v1/Procedure/{id}", { pathParams: { id } });
  }

  // ---- ProposedNegativeStatutoryInstrument --------------------------------

  /** `GET /api/v1/ProposedNegativeStatutoryInstrument` - Returns a list of proposed negative statutory instruments. */
  getProposedNegativeStatutoryInstruments(
    query: ProposedNegativeStatutoryInstrumentQuery = {}
  ): Promise<ProposedNegativeStatutoryInstrumentResourceCollection> {
    return this.request<ProposedNegativeStatutoryInstrumentResourceCollection>(
      "GET",
      "/api/v1/ProposedNegativeStatutoryInstrument",
      {
        query: {
          Name: query.Name,
          RecommendedForProcedureChange: query.RecommendedForProcedureChange,
          DepartmentId: query.DepartmentId,
          LayingBodyId: query.LayingBodyId,
          Skip: query.Skip,
          Take: query.Take,
        },
      }
    );
  }

  /** `GET /api/v1/ProposedNegativeStatutoryInstrument/{id}` - Returns proposed negative statutory instrument by ID. */
  getProposedNegativeStatutoryInstrumentById(
    id: string
  ): Promise<ProposedNegativeStatutoryInstrumentResource> {
    return this.request<ProposedNegativeStatutoryInstrumentResource>(
      "GET",
      "/api/v1/ProposedNegativeStatutoryInstrument/{id}",
      { pathParams: { id } }
    );
  }

  /** `GET /api/v1/ProposedNegativeStatutoryInstrument/{id}/BusinessItems` - Returns business items belonging to a proposed negative statutory instrument. */
  getBusinessItemsByProposedNegativeStatutoryInstrumentId(id: string): Promise<BusinessItemResourceCollection> {
    return this.request<BusinessItemResourceCollection>(
      "GET",
      "/api/v1/ProposedNegativeStatutoryInstrument/{id}/BusinessItems",
      { pathParams: { id } }
    );
  }

  // ---- StatutoryInstrument ------------------------------------------------

  /** `GET /api/v1/StatutoryInstrument` - Returns a list of statutory instruments. */
  getStatutoryInstruments(query: StatutoryInstrumentQuery = {}): Promise<StatutoryInstrumentResourceCollection> {
    return this.request<StatutoryInstrumentResourceCollection>("GET", "/api/v1/StatutoryInstrument", {
      query: {
        Name: query.Name,
        StatutoryInstrumentType: query.StatutoryInstrumentType,
        ScheduledDebate: query.ScheduledDebate,
        MotionToStop: query.MotionToStop,
        ConcernsRaisedByCommittee: query.ConcernsRaisedByCommittee,
        ParliamentaryProcessConcluded: query.ParliamentaryProcessConcluded,
        DepartmentId: query.DepartmentId,
        LayingBodyId: query.LayingBodyId,
        House: query.House,
        Skip: query.Skip,
        Take: query.Take,
      },
    });
  }

  /** `GET /api/v1/StatutoryInstrument/{id}` - Returns a statutory instrument by ID. */
  getStatutoryInstrumentById(id: string): Promise<StatutoryInstrumentResource> {
    return this.request<StatutoryInstrumentResource>("GET", "/api/v1/StatutoryInstrument/{id}", { pathParams: { id } });
  }

  /** `GET /api/v1/StatutoryInstrument/{id}/BusinessItems` - Returns business items belonging to statutory instrument with ID. */
  getBusinessItemsByStatutoryInstrumentId(id: string): Promise<BusinessItemResourceCollection> {
    return this.request<BusinessItemResourceCollection>("GET", "/api/v1/StatutoryInstrument/{id}/BusinessItems", {
      pathParams: { id },
    });
  }
}

/** Filter values accepted by the statutory instrument list operation. */
export interface StatutoryInstrumentFilters {
  house?: House;
  parliamentaryProcess?: ParliamentaryProcess;
  statutoryInstrumentType?: StatutoryInstrumentType;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/v1/BusinessItem/{id}", operationId: "getBusinessItemById" },
  { method: "GET", path: "/api/v1/LayingBody", operationId: "getLayingBodies" },
  { method: "GET", path: "/api/v1/Procedure", operationId: "getProcedures" },
  { method: "GET", path: "/api/v1/Procedure/{id}", operationId: "getProcedureById" },
  {
    method: "GET",
    path: "/api/v1/ProposedNegativeStatutoryInstrument",
    operationId: "getProposedNegativeStatutoryInstruments",
  },
  {
    method: "GET",
    path: "/api/v1/ProposedNegativeStatutoryInstrument/{id}",
    operationId: "getProposedNegativeStatutoryInstrumentById",
  },
  {
    method: "GET",
    path: "/api/v1/ProposedNegativeStatutoryInstrument/{id}/BusinessItems",
    operationId: "getBusinessItemsByProposedNegativeStatutoryInstrumentId",
  },
  { method: "GET", path: "/api/v1/StatutoryInstrument", operationId: "getStatutoryInstruments" },
  { method: "GET", path: "/api/v1/StatutoryInstrument/{id}", operationId: "getStatutoryInstrumentById" },
  {
    method: "GET",
    path: "/api/v1/StatutoryInstrument/{id}/BusinessItems",
    operationId: "getBusinessItemsByStatutoryInstrumentId",
  },
];
