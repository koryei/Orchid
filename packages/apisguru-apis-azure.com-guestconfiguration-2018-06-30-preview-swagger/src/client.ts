/**
 * Zero-dependency TypeScript SDK for the Azure Guest Configuration API
 * (2018-06-30-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-azure.com-guestconfiguration-2018-06-30-preview-swagger.json`.
 */
import type {
  ErrorResponse,
  GuestConfigurationAssignment,
  GuestConfigurationAssignmentList,
  GuestConfigurationAssignmentReport,
  GuestConfigurationAssignmentReportList,
  OperationList,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link GuestConfigurationClient}. */
export interface GuestConfigurationClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link GuestConfigurationClientOptions.getToken} for refreshable credentials. */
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
export class GuestConfigurationApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GuestConfigurationApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-06-30-preview";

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
  if (err instanceof GuestConfigurationApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Path of the guest configuration assignment collection for a virtual machine. */
const ASSIGNMENTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments";

/** Path of a single guest configuration assignment. */
const ASSIGNMENT = `${ASSIGNMENTS}/{guestConfigurationAssignmentName}`;

/** Typed client for the Azure Guest Configuration API. */
export class GuestConfigurationClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: GuestConfigurationClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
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
          err instanceof GuestConfigurationApiError && err.retryAfterMs !== undefined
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
      const error = new GuestConfigurationApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed as ErrorResponse
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /providers/Microsoft.GuestConfiguration/operations` - Lists all available GuestConfiguration REST API operations. */
  listOperations(apiVersion: string = API_VERSION): Promise<OperationList> {
    return this.request<OperationList>("GET", "/providers/Microsoft.GuestConfiguration/operations", {
      query: { "api-version": apiVersion },
    });
  }

  // ---- guest configuration assignments -----------------------------------

  /** `GET .../guestConfigurationAssignments` - Lists all guest configuration assignments for a VM. */
  listAssignments(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string,
    apiVersion: string = API_VERSION
  ): Promise<GuestConfigurationAssignmentList> {
    return this.request<GuestConfigurationAssignmentList>("GET", ASSIGNMENTS, {
      pathParams: { subscriptionId, resourceGroupName, vmName },
      query: { "api-version": apiVersion },
    });
  }

  /** `GET .../guestConfigurationAssignments/{guestConfigurationAssignmentName}` - Gets a guest configuration assignment. */
  getAssignment(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string,
    guestConfigurationAssignmentName: string,
    apiVersion: string = API_VERSION
  ): Promise<GuestConfigurationAssignment> {
    return this.request<GuestConfigurationAssignment>("GET", ASSIGNMENT, {
      pathParams: { subscriptionId, resourceGroupName, vmName, guestConfigurationAssignmentName },
      query: { "api-version": apiVersion },
    });
  }

  /** `PUT .../guestConfigurationAssignments/{guestConfigurationAssignmentName}` - Creates or updates an assignment. */
  createOrUpdateAssignment(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string,
    guestConfigurationAssignmentName: string,
    body: GuestConfigurationAssignment,
    apiVersion: string = API_VERSION
  ): Promise<GuestConfigurationAssignment> {
    return this.request<GuestConfigurationAssignment>("PUT", ASSIGNMENT, {
      pathParams: { subscriptionId, resourceGroupName, vmName, guestConfigurationAssignmentName },
      query: { "api-version": apiVersion },
      body,
    });
  }

  /** `DELETE .../guestConfigurationAssignments/{guestConfigurationAssignmentName}` - Deletes an assignment. */
  async deleteAssignment(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string,
    guestConfigurationAssignmentName: string,
    apiVersion: string = API_VERSION
  ): Promise<void> {
    await this.request<void>("DELETE", ASSIGNMENT, {
      pathParams: { subscriptionId, resourceGroupName, vmName, guestConfigurationAssignmentName },
      query: { "api-version": apiVersion },
    });
  }

  // ---- guest configuration assignment reports ----------------------------

  /** `GET .../guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports` - Lists reports, latest first. */
  listReports(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string,
    guestConfigurationAssignmentName: string,
    apiVersion: string = API_VERSION
  ): Promise<GuestConfigurationAssignmentReportList> {
    return this.request<GuestConfigurationAssignmentReportList>("GET", `${ASSIGNMENT}/reports`, {
      pathParams: { subscriptionId, resourceGroupName, vmName, guestConfigurationAssignmentName },
      query: { "api-version": apiVersion },
    });
  }

  /** `GET .../guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports/{reportId}` - Gets a report by id. */
  getReport(
    subscriptionId: string,
    resourceGroupName: string,
    vmName: string,
    guestConfigurationAssignmentName: string,
    reportId: string,
    apiVersion: string = API_VERSION
  ): Promise<GuestConfigurationAssignmentReport> {
    return this.request<GuestConfigurationAssignmentReport>("GET", `${ASSIGNMENT}/reports/{reportId}`, {
      pathParams: { subscriptionId, resourceGroupName, vmName, guestConfigurationAssignmentName, reportId },
      query: { "api-version": apiVersion },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.GuestConfiguration/operations", operationId: "Operations_List" },
  { method: "GET", path: ASSIGNMENTS, operationId: "GuestConfigurationAssignments_List" },
  { method: "DELETE", path: ASSIGNMENT, operationId: "GuestConfigurationAssignments_Delete" },
  { method: "GET", path: ASSIGNMENT, operationId: "GuestConfigurationAssignments_Get" },
  { method: "PUT", path: ASSIGNMENT, operationId: "GuestConfigurationAssignments_CreateOrUpdate" },
  { method: "GET", path: `${ASSIGNMENT}/reports`, operationId: "GuestConfigurationAssignmentReports_List" },
  { method: "GET", path: `${ASSIGNMENT}/reports/{reportId}`, operationId: "GuestConfigurationAssignmentReports_Get" },
];
