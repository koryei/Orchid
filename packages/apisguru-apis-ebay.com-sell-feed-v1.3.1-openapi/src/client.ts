/**
 * Zero-dependency TypeScript SDK for the eBay Feed API (v1.3.1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController, FormData, Blob.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorParameter {
  name?: string;
  value?: string;
}

export interface ApiErrorPayload {
  category?: string;
  domain?: string;
  subdomain?: string;
  errorId?: number;
  message?: string;
  longMessage?: string;
  inputRefIds?: string[];
  outputRefIds?: string[];
  parameters?: ErrorParameter[];
}

export interface UploadSummary {
  failureCount?: number;
  successCount?: number;
}

export interface DateRange {
  from?: string;
  to?: string;
}

export interface Task {
  completionDate?: string;
  creationDate?: string;
  detailHref?: string;
  feedType?: string;
  schemaVersion?: string;
  status?: string;
  taskId?: string;
  uploadSummary?: UploadSummary;
}

export interface TaskCollection {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  tasks?: Task[];
  total?: number;
}

export interface InventoryFilterCriteria {
  listingFormat?: string;
}

export interface InventoryTask {
  completionDate?: string;
  creationDate?: string;
  detailHref?: string;
  feedType?: string;
  filterCriteria?: InventoryFilterCriteria;
  schemaVersion?: string;
  status?: string;
  taskId?: string;
  uploadSummary?: UploadSummary;
}

export interface InventoryTaskCollection {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  tasks?: InventoryTask[];
  total?: number;
}

export interface OrderFilterCriteria {
  creationDateRange?: DateRange;
  modifiedDateRange?: DateRange;
  orderStatus?: string;
}

export interface OrderTask {
  completionDate?: string;
  creationDate?: string;
  detailHref?: string;
  feedType?: string;
  filterCriteria?: OrderFilterCriteria;
  schemaVersion?: string;
  status?: string;
  taskId?: string;
  uploadSummary?: UploadSummary;
}

export interface OrderTaskCollection {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  tasks?: OrderTask[];
  total?: number;
}

export interface CustomerServiceMetricsFilterCriteria {
  customerServiceMetricType?: string;
  evaluationMarketplaceId?: string;
  listingCategories?: string[];
  shippingRegions?: string[];
}

export interface ServiceMetricsTask {
  completionDate?: string;
  creationDate?: string;
  detailHref?: string;
  feedType?: string;
  filterCriteria?: CustomerServiceMetricsFilterCriteria;
  schemaVersion?: string;
  status?: string;
  taskId?: string;
}

export interface CustomerServiceMetricTaskCollection {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  tasks?: ServiceMetricsTask[];
  total?: number;
}

export interface SupportedConfiguration {
  defaultValue?: string;
  property?: string;
  usage?: string;
}

export interface ScheduleTemplateResponse {
  feedType?: string;
  frequency?: string;
  name?: string;
  scheduleTemplateId?: string;
  status?: string;
  supportedConfigurations?: SupportedConfiguration[];
}

export interface ScheduleTemplateCollection {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  scheduleTemplates?: ScheduleTemplateResponse[];
  total?: number;
}

export interface UserScheduleResponse {
  creationDate?: string;
  feedType?: string;
  lastModifiedDate?: string;
  preferredTriggerDayOfMonth?: number;
  preferredTriggerDayOfWeek?: string;
  preferredTriggerHour?: string;
  scheduleEndDate?: string;
  scheduleId?: string;
  scheduleName?: string;
  scheduleStartDate?: string;
  scheduleTemplateId?: string;
  schemaVersion?: string;
  status?: string;
  statusReason?: string;
}

export interface UserScheduleCollection {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  schedules?: UserScheduleResponse[];
  total?: number;
}

export interface CreateTaskRequest {
  feedType?: string;
  schemaVersion?: string;
}

export interface CreateInventoryTaskRequest {
  feedType?: string;
  filterCriteria?: InventoryFilterCriteria;
  schemaVersion?: string;
}

export interface CreateOrderTaskRequest {
  feedType?: string;
  filterCriteria?: OrderFilterCriteria;
  schemaVersion?: string;
}

export interface CreateServiceMetricsTaskRequest {
  feedType?: string;
  filterCriteria?: CustomerServiceMetricsFilterCriteria;
  schemaVersion?: string;
}

export interface CreateUserScheduleRequest {
  feedType?: string;
  preferredTriggerDayOfMonth?: number;
  preferredTriggerDayOfWeek?: string;
  preferredTriggerHour?: string;
  scheduleEndDate?: string;
  scheduleName?: string;
  scheduleStartDate?: string;
  scheduleTemplateId?: string;
  schemaVersion?: string;
}

export interface UpdateUserScheduleRequest {
  preferredTriggerDayOfMonth?: number;
  preferredTriggerDayOfWeek?: string;
  preferredTriggerHour?: string;
  scheduleEndDate?: string;
  scheduleName?: string;
  scheduleStartDate?: string;
  schemaVersion?: string;
}

export interface FormDataContentDisposition {
  creationDate?: string;
  fileName?: string;
  modificationDate?: string;
  name?: string;
  parameters?: Record<string, string>;
  readDate?: string;
  size?: number;
  type?: string;
}

export type JsonObject = Record<string, unknown>;

export interface FileDownload {
  contentType: string;
  contentDisposition: string | undefined;
  data: ArrayBuffer;
}

export type FeedQuery = {
  date_range?: string;
  feed_type?: string;
  limit?: string;
  look_back_days?: string;
  offset?: string;
  schedule_id?: string;
};

export type ScheduleQuery = {
  feed_type: string;
  limit?: string;
  offset?: string;
};

export interface TaskIdParams {
  taskId: string;
}

export interface ScheduleIdParams {
  scheduleId: string;
}

export interface UploadFileParams {
  taskId: string;
  file: Blob;
  fileName?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/customer_service_metric_task", operationId: "getCustomerServiceMetricTasks" },
  { method: "POST", path: "/customer_service_metric_task", operationId: "createCustomerServiceMetricTask" },
  { method: "GET", path: "/customer_service_metric_task/{task_id}", operationId: "getCustomerServiceMetricTask" },
  { method: "GET", path: "/inventory_task", operationId: "getInventoryTasks" },
  { method: "POST", path: "/inventory_task", operationId: "createInventoryTask" },
  { method: "GET", path: "/inventory_task/{task_id}", operationId: "getInventoryTask" },
  { method: "GET", path: "/order_task", operationId: "getOrderTasks" },
  { method: "POST", path: "/order_task", operationId: "createOrderTask" },
  { method: "GET", path: "/order_task/{task_id}", operationId: "getOrderTask" },
  { method: "GET", path: "/schedule", operationId: "getSchedules" },
  { method: "POST", path: "/schedule", operationId: "createSchedule" },
  { method: "DELETE", path: "/schedule/{schedule_id}", operationId: "deleteSchedule" },
  { method: "GET", path: "/schedule/{schedule_id}", operationId: "getSchedule" },
  { method: "PUT", path: "/schedule/{schedule_id}", operationId: "updateSchedule" },
  { method: "GET", path: "/schedule/{schedule_id}/download_result_file", operationId: "getLatestResultFile" },
  { method: "GET", path: "/schedule_template", operationId: "getScheduleTemplates" },
  { method: "GET", path: "/schedule_template/{schedule_template_id}", operationId: "getScheduleTemplate" },
  { method: "GET", path: "/task", operationId: "getTasks" },
  { method: "POST", path: "/task", operationId: "createTask" },
  { method: "GET", path: "/task/{task_id}", operationId: "getTask" },
  { method: "GET", path: "/task/{task_id}/download_input_file", operationId: "getInputFile" },
  { method: "GET", path: "/task/{task_id}/download_result_file", operationId: "getResultFile" },
  { method: "POST", path: "/task/{task_id}/upload_file", operationId: "uploadFile" },
];

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/feed/v1";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /%2e/i.test(raw) ||
    /[\r\n]/.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>
): string {
  const base = parseBaseUrl(baseUrl);
  const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestExtras {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  json?: unknown;
  formData?: FormData;
  acceptLanguage?: string;
  marketplaceId?: string;
}

export class EbayFeedClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.getAccessToken = options.getAccessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(method: string, path: string, extras: RequestExtras = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, path, extras.pathParams ?? {}, extras.query ?? {});
    let attempt = 0;
    let lastError: unknown = new Error("Request failed");

    while (attempt <= this.maxRetries) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (extras.marketplaceId) {
        headers.set("X-EBAY-C-MARKETPLACE-ID", sanitizeHeaderValue(extras.marketplaceId));
      }
      if (extras.acceptLanguage) {
        headers.set("accept-language", sanitizeHeaderValue(extras.acceptLanguage));
      }
      if (extras.json !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: extras.formData ?? (extras.json === undefined ? undefined : JSON.stringify(extras.json)),
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        const text = await response.text();
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          attempt += 1;
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * attempt);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          attempt += 1;
          await delay(this.baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async request<T>(method: string, path: string, extras: RequestExtras = {}): Promise<T> {
    const response = await this.send(method, path, extras);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as unknown as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
    }
  }

  private async requestFile(method: string, path: string, extras: RequestExtras = {}): Promise<FileDownload> {
    const response = await this.send(method, path, extras);
    const disposition = response.headers.get("content-disposition");
    return {
      contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
      contentDisposition: disposition ?? undefined,
      data: await response.arrayBuffer(),
    };
  }

  /** GET /customer_service_metric_task */
  getCustomerServiceMetricTasks(params: Omit<FeedQuery, "schedule_id"> = {}): Promise<CustomerServiceMetricTaskCollection> {
    return this.request<CustomerServiceMetricTaskCollection>("GET", "/customer_service_metric_task", { query: params });
  }

  /** POST /customer_service_metric_task */
  async createCustomerServiceMetricTask(params: {
    acceptLanguage: string;
    body: CreateServiceMetricsTaskRequest;
  }): Promise<void> {
    await this.request<undefined>("POST", "/customer_service_metric_task", {
      acceptLanguage: params.acceptLanguage,
      json: params.body,
    });
  }

  /** GET /customer_service_metric_task/{task_id} */
  getCustomerServiceMetricTask(params: TaskIdParams): Promise<ServiceMetricsTask> {
    return this.request<ServiceMetricsTask>("GET", "/customer_service_metric_task/{task_id}", {
      pathParams: { task_id: params.taskId },
    });
  }

  /** GET /inventory_task */
  getInventoryTasks(params: FeedQuery = {}): Promise<InventoryTaskCollection> {
    return this.request<InventoryTaskCollection>("GET", "/inventory_task", { query: params });
  }

  /** POST /inventory_task */
  async createInventoryTask(body: CreateInventoryTaskRequest): Promise<void> {
    await this.request<undefined>("POST", "/inventory_task", { json: body });
  }

  /** GET /inventory_task/{task_id} */
  getInventoryTask(params: TaskIdParams): Promise<InventoryTask> {
    return this.request<InventoryTask>("GET", "/inventory_task/{task_id}", {
      pathParams: { task_id: params.taskId },
    });
  }

  /** GET /order_task */
  getOrderTasks(params: FeedQuery = {}): Promise<OrderTaskCollection> {
    return this.request<OrderTaskCollection>("GET", "/order_task", { query: params });
  }

  /** POST /order_task */
  async createOrderTask(body: CreateOrderTaskRequest): Promise<void> {
    await this.request<undefined>("POST", "/order_task", { json: body });
  }

  /** GET /order_task/{task_id} */
  getOrderTask(params: TaskIdParams): Promise<OrderTask> {
    return this.request<OrderTask>("GET", "/order_task/{task_id}", {
      pathParams: { task_id: params.taskId },
    });
  }

  /** GET /schedule */
  getSchedules(params: ScheduleQuery): Promise<UserScheduleCollection> {
    return this.request<UserScheduleCollection>("GET", "/schedule", { query: params });
  }

  /** POST /schedule */
  async createSchedule(body: CreateUserScheduleRequest): Promise<void> {
    await this.request<undefined>("POST", "/schedule", { json: body });
  }

  /** DELETE /schedule/{schedule_id} */
  async deleteSchedule(params: ScheduleIdParams): Promise<void> {
    await this.request<undefined>("DELETE", "/schedule/{schedule_id}", {
      pathParams: { schedule_id: params.scheduleId },
    });
  }

  /** GET /schedule/{schedule_id} */
  getSchedule(params: ScheduleIdParams): Promise<UserScheduleResponse> {
    return this.request<UserScheduleResponse>("GET", "/schedule/{schedule_id}", {
      pathParams: { schedule_id: params.scheduleId },
    });
  }

  /** PUT /schedule/{schedule_id} */
  async updateSchedule(params: { scheduleId: string; body: UpdateUserScheduleRequest }): Promise<void> {
    await this.request<undefined>("PUT", "/schedule/{schedule_id}", {
      pathParams: { schedule_id: params.scheduleId },
      json: params.body,
    });
  }

  /** GET /schedule/{schedule_id}/download_result_file */
  getLatestResultFile(params: ScheduleIdParams): Promise<FileDownload> {
    return this.requestFile("GET", "/schedule/{schedule_id}/download_result_file", {
      pathParams: { schedule_id: params.scheduleId },
    });
  }

  /** GET /schedule_template */
  getScheduleTemplates(params: ScheduleQuery): Promise<ScheduleTemplateCollection> {
    return this.request<ScheduleTemplateCollection>("GET", "/schedule_template", { query: params });
  }

  /** GET /schedule_template/{schedule_template_id} */
  getScheduleTemplate(params: { scheduleTemplateId: string }): Promise<ScheduleTemplateResponse> {
    return this.request<ScheduleTemplateResponse>("GET", "/schedule_template/{schedule_template_id}", {
      pathParams: { schedule_template_id: params.scheduleTemplateId },
    });
  }

  /** GET /task */
  getTasks(params: FeedQuery = {}): Promise<TaskCollection> {
    return this.request<TaskCollection>("GET", "/task", { query: params });
  }

  /** POST /task */
  async createTask(params: { body: CreateTaskRequest; marketplaceId?: string }): Promise<void> {
    await this.request<undefined>("POST", "/task", {
      json: params.body,
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /task/{task_id} */
  getTask(params: TaskIdParams): Promise<Task> {
    return this.request<Task>("GET", "/task/{task_id}", {
      pathParams: { task_id: params.taskId },
    });
  }

  /** GET /task/{task_id}/download_input_file */
  getInputFile(params: TaskIdParams): Promise<FileDownload> {
    return this.requestFile("GET", "/task/{task_id}/download_input_file", {
      pathParams: { task_id: params.taskId },
    });
  }

  /** GET /task/{task_id}/download_result_file */
  getResultFile(params: TaskIdParams): Promise<FileDownload> {
    return this.requestFile("GET", "/task/{task_id}/download_result_file", {
      pathParams: { task_id: params.taskId },
    });
  }

  /** POST /task/{task_id}/upload_file */
  uploadFile(params: UploadFileParams): Promise<JsonObject> {
    const form = new FormData();
    form.append("file", params.file, params.fileName ?? "file");
    return this.request<JsonObject>("POST", "/task/{task_id}/upload_file", {
      pathParams: { task_id: params.taskId },
      formData: form,
    });
  }
}

export function createClient(options: ClientOptions = {}): EbayFeedClient {
  return new EbayFeedClient(options);
}
