/**
 * Zero-dependency TypeScript SDK for the Azure Automation Schedule API
 * (`apisguru-apis-azure.com-automation-schedule-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SCHEDULE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/schedules";
const SCHEDULE_ITEM = `${SCHEDULE_COLLECTION}/{scheduleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SCHEDULE_COLLECTION, operationId: "Schedule_ListByAutomationAccount" },
  { method: "DELETE", path: SCHEDULE_ITEM, operationId: "Schedule_Delete" },
  { method: "GET", path: SCHEDULE_ITEM, operationId: "Schedule_Get" },
  { method: "PATCH", path: SCHEDULE_ITEM, operationId: "Schedule_Update" },
  { method: "PUT", path: SCHEDULE_ITEM, operationId: "Schedule_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Days of the week accepted by an advanced schedule. */
export type ScheduleDay = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

/** Frequency of a schedule. */
export type ScheduleFrequency = "OneTime" | "Day" | "Hour" | "Week" | "Month" | "Minute";

/** Monthly occurrence of an advanced schedule. */
export interface AdvancedScheduleMonthlyOccurrence {
  day?: ScheduleDay;
  occurrence?: number;
}

/** The properties of an advanced schedule. */
export interface AdvancedSchedule {
  monthDays?: number[];
  monthlyOccurrences?: AdvancedScheduleMonthlyOccurrence[];
  weekDays?: string[];
}

/** Definition of schedule parameters. */
export interface ScheduleProperties {
  advancedSchedule?: AdvancedSchedule;
  creationTime?: string;
  description?: string;
  expiryTime?: string | null;
  expiryTimeOffsetMinutes?: number;
  frequency?: ScheduleFrequency;
  interval?: unknown;
  isEnabled?: boolean;
  lastModifiedTime?: string;
  nextRun?: string | null;
  nextRunOffsetMinutes?: number;
  startTime?: string;
  startTimeOffsetMinutes?: number;
  timeZone?: string;
}

/** Definition of the schedule. */
export interface Schedule extends ArmResource {
  properties?: ScheduleProperties;
}

/** The response model for the list schedule operation. */
export interface ScheduleListResult {
  nextLink?: string;
  value?: Schedule[];
}

/** The parameters supplied to the create or update schedule operation. */
export interface ScheduleCreateOrUpdateProperties {
  advancedSchedule?: AdvancedSchedule;
  description?: string;
  expiryTime?: string | null;
  frequency: ScheduleFrequency;
  interval?: unknown;
  startTime: string;
  timeZone?: string;
}

/** The parameters supplied to the create or update schedule operation. */
export interface ScheduleCreateOrUpdateParameters {
  name: string;
  properties: ScheduleCreateOrUpdateProperties;
}

/** The parameters supplied to the update schedule operation. */
export interface ScheduleUpdateProperties {
  description?: string;
  isEnabled?: boolean;
}

/** The parameters supplied to the update schedule operation. */
export interface ScheduleUpdateParameters {
  name?: string;
  properties?: ScheduleUpdateProperties;
}

/** Error response of an operation failure. */
export interface AutomationErrorResponse {
  code?: string;
  message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2015-10-31`. */
  apiVersion?: string;
  /** Default subscription id used by every operation. */
  subscriptionId?: string;
  /** Default resource group used by every operation. */
  resourceGroupName?: string;
  /** Default automation account used by every operation. */
  automationAccountName?: string;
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

/** Scope shared by every schedule operation. */
export interface ScheduleScope {
  subscriptionId?: string;
  resourceGroupName?: string;
  automationAccountName?: string;
}

/** Options accepted by `listSchedules`. */
export interface ListSchedulesParams extends ScheduleScope {
  signal?: AbortSignal;
}

/** Options accepted by `getSchedule`. */
export interface GetScheduleParams extends ScheduleScope {
  scheduleName: string;
  signal?: AbortSignal;
}

/** Options accepted by `deleteSchedule`. */
export interface DeleteScheduleParams extends ScheduleScope {
  scheduleName: string;
  signal?: AbortSignal;
}

/** Options accepted by `updateSchedule`. */
export interface UpdateScheduleParams extends ScheduleScope {
  scheduleName: string;
  body: ScheduleUpdateParameters;
  signal?: AbortSignal;
}

/** Options accepted by `createOrUpdateSchedule`. */
export interface CreateOrUpdateScheduleParams extends ScheduleScope {
  scheduleName: string;
  body: ScheduleCreateOrUpdateParameters;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-10-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Automation Schedule API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const schedules = await client.listSchedules({ resourceGroupName: "rg", automationAccountName: "acc" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  readonly automationAccountName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.automationAccountName = options.automationAccountName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private resolve(value: string | undefined, fallback: string | undefined, name: string): string {
    const resolved = value ?? fallback;
    if (!resolved) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return resolved;
  }

  private collectionPath(scope: ScheduleScope): string {
    const subscription = encodeSegment(this.resolve(scope.subscriptionId, this.subscriptionId, "subscriptionId"));
    const resourceGroup = encodeSegment(
      this.resolve(scope.resourceGroupName, this.resourceGroupName, "resourceGroupName")
    );
    const account = encodeSegment(
      this.resolve(scope.automationAccountName, this.automationAccountName, "automationAccountName")
    );
    return `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.Automation/automationAccounts/${account}/schedules`;
  }

  private itemPath(scope: ScheduleScope, scheduleName: string): string {
    return `${this.collectionPath(scope)}/${encodeSegment(scheduleName)}`;
  }

  /** `GET .../schedules` — retrieve a list of schedules. */
  async listSchedules(params: ListSchedulesParams = {}): Promise<ScheduleListResult> {
    return this.request<ScheduleListResult>("GET", this.collectionPath(params), {}, undefined, {
      signal: params.signal,
    });
  }

  /** `GET .../schedules/{scheduleName}` — retrieve the schedule identified by schedule name. */
  async getSchedule(params: GetScheduleParams): Promise<Schedule> {
    return this.request<Schedule>("GET", this.itemPath(params, params.scheduleName), {}, undefined, {
      signal: params.signal,
    });
  }

  /** `DELETE .../schedules/{scheduleName}` — delete the schedule identified by schedule name. */
  async deleteSchedule(params: DeleteScheduleParams): Promise<void> {
    await this.request<unknown>("DELETE", this.itemPath(params, params.scheduleName), {}, undefined, {
      signal: params.signal,
    });
  }

  /** `PATCH .../schedules/{scheduleName}` — update the schedule identified by schedule name. */
  async updateSchedule(params: UpdateScheduleParams): Promise<Schedule> {
    return this.request<Schedule>("PATCH", this.itemPath(params, params.scheduleName), {}, params.body, {
      signal: params.signal,
    });
  }

  /** `PUT .../schedules/{scheduleName}` — create a schedule. */
  async createOrUpdateSchedule(params: CreateOrUpdateScheduleParams): Promise<Schedule> {
    return this.request<Schedule>("PUT", this.itemPath(params, params.scheduleName), {}, params.body, {
      signal: params.signal,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
