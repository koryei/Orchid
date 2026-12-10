/**
 * Zero-dependency TypeScript SDK for the agentOS Maintenance Call Group API
 * (`apisguru-apis-letmc.com-maintenance-v3-maintenance-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CREATE_MAINTENANCE_JOB_PATH =
  "/v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: CREATE_MAINTENANCE_JOB_PATH,
    operationId: "MaintenanceController_CreateMaintenanceJob",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A document attached to a submitted maintenance job. */
export interface MaintenanceDocument {
  /** The document Mime Type. */
  readonly MimeType?: string;
  /** The document URL (has to be public). */
  readonly URL?: string;
}

/** Priority of a maintenance job; the API defaults to `Low` when empty or invalid. */
export type MaintenancePriority = "Low" | "Medium" | "High";

/** Submission model describing an online maintenance job. */
export interface MaintenanceIssue {
  /** Documents linked to a submitted maintenance job. */
  readonly Documents?: readonly MaintenanceDocument[];
  /** External job identifier, limited to 10 characters. */
  readonly ExternalID?: string;
  /** The fault title if applicable. */
  readonly IssueFault?: string;
  /** Fault notes. */
  readonly IssueNotes?: string;
  /** Priority of the job. */
  readonly IssuePriority?: MaintenancePriority;
  /** The title of the issue. */
  readonly IssueTitle?: string;
  /** The first line of the property address. */
  readonly PropertyAddress1?: string;
  /** The second line of the property address. */
  readonly PropertyAddress2?: string;
  /** The third line of the property address. */
  readonly PropertyAddress3?: string;
  /** The fourth line of the property address. */
  readonly PropertyAddress4?: string;
  /** The country the property is located in. */
  readonly PropertyCountry?: string;
  /** The property postcode. */
  readonly PropertyPostcode?: string;
  /** The date the job was reported (RFC 3339 date-time). */
  readonly ReportedAt?: string;
  /** The email address of the tenant. */
  readonly TenantEMailAddress?: string;
  /** The forename of the tenant. */
  readonly TenantForename?: string;
  /** The primary phone number of the tenant. */
  readonly TenantPhonePrimary?: string;
  /** The secondary phone number of the tenant. */
  readonly TenantPhoneSecondary?: string;
  /** Whether the tenant's presence is requested during the visit. */
  readonly TenantPresenceRequested?: boolean;
  /** The surname of the tenant. */
  readonly TenantSurname?: string;
  /** The title of the tenant. */
  readonly TenantTitle?: string;
}

/** Response envelope returned by the create-maintenance-job operation. */
export type MaintenanceJobResponse = Record<string, unknown>;

/** Parameters accepted by {@link OrchidClient.createMaintenanceJob}. */
export interface CreateMaintenanceJobParams {
  /** The unique client short-name. */
  readonly shortName: string;
  /** The unique ID of the branch. */
  readonly branchID: string;
  /** Details of the maintenance job to create. */
  readonly issue: MaintenanceIssue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent through the `ApiKey` header. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://live-api.letmc.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${key}`);
  }
  for (const segment of value.split(/[/\\]/)) {
    if (segment === "." || segment === "..") {
      throw new Error(`Invalid path parameter (traversal blocked): ${key}`);
    }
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
 * Typed client for the agentOS Maintenance Call Group API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "..." });
 * await client.createMaintenanceJob({
 *   shortName: "acme",
 *   branchID: "12",
 *   issue: { IssueTitle: "Leaking tap", IssuePriority: "High" },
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

  /** Build a same-origin URL for a known endpoint path, filling in path parameters. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathParam(key, value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const expectedPrefix = `${new URL(base).pathname.replace(/\/+$/, "")}${relative.split("?")[0] ?? ""}`;
    const normalizedPrefix = new URL(`${base}${relative}`).pathname;
    if (url.pathname !== normalizedPrefix && url.pathname !== expectedPrefix) {
      throw new Error("URL path was rewritten (traversal blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /v3/maintenance/{shortName}/maintenance/{branchID}/createmaintenancejob`
   *
   * Create a maintenance job for a specific branch.
   */
  async createMaintenanceJob(
    params: CreateMaintenanceJobParams,
    options: RequestOptions = {}
  ): Promise<MaintenanceJobResponse> {
    const body = await this.request(
      "POST",
      CREATE_MAINTENANCE_JOB_PATH,
      { shortName: params.shortName, branchID: params.branchID },
      {},
      params.issue,
      options
    );
    return (body ?? {}) as MaintenanceJobResponse;
  }

  private async request(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey !== undefined) {
          headers.set("ApiKey", sanitizeHeaderValue(this.apiKey));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
