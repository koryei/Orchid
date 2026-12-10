/**
 * Zero-dependency TypeScript SDK for the Midjourney REST API by useapi.net.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/account", operationId: "getAccount" },
  { method: "GET", path: "/jobs", operationId: "listJobs" },
  { method: "GET", path: "/jobs/", operationId: "getJob" },
  { method: "POST", path: "/jobs/blend", operationId: "submitBlend" },
  { method: "POST", path: "/jobs/button", operationId: "submitButton" },
  { method: "GET", path: "/jobs/cancel/", operationId: "cancelJob" },
  { method: "POST", path: "/jobs/describe", operationId: "submitDescribe" },
  { method: "POST", path: "/jobs/imagine", operationId: "submitImagine" },
];

export type BlendDimensions = "Portrait" | "Square" | "Landscape";

export type JobStatus =
  | "created"
  | "started"
  | "moderated"
  | "progress"
  | "completed"
  | "failed"
  | "cancelled";

export type JobVerb = "imagine" | "button" | "blend" | "describe";

export type ButtonName =
  | "U1"
  | "U2"
  | "U3"
  | "U4"
  | "V1"
  | "V2"
  | "V3"
  | "V4"
  | "⬅️"
  | "➡️"
  | "⬆️"
  | "⬇️"
  | "🔄"
  | "Vary (Strong)"
  | "Vary (Subtle)"
  | "Zoom Out 1.5x"
  | "Zoom Out 2x"
  | "Make Square"
  | "Make Variations"
  | "Remaster";

export interface AccountResponse {
  created: string;
  email: string;
  name: string;
  sub: string;
  verified: string;
}

export type JobsResponse = string[];

export interface Attachment {
  content_type?: string;
  filename?: string;
  height?: number;
  id?: string;
  proxy_url?: string;
  size?: number;
  url?: string;
  width?: number;
}

export interface EmbedImage {
  height?: number;
  proxy_url?: string;
  url?: string;
  width?: number;
}

export interface Embed {
  description?: string;
  image?: EmbedImage;
  type?: string;
}

export interface JobChild {
  button: ButtonName;
  jobid: string;
  messageId: string;
}

export interface JobResponse {
  attachments?: Attachment[];
  blendDimensions?: BlendDimensions;
  blendUrls?: string[];
  button?: ButtonName;
  buttons?: ButtonName[];
  channel: string;
  children?: JobChild[];
  code: 200;
  content?: string;
  created: string;
  describeUrl?: string;
  embeds?: Embed[];
  jobid: string;
  maxJobs: number;
  messageId?: string;
  parentJobId?: string;
  prompt?: string;
  server: string;
  status: JobStatus;
  timestamp?: string;
  updated?: string;
  verb: JobVerb;
}

export interface ImagineResponse {
  channel: string;
  code: 200;
  content?: string;
  created: string;
  jobid: string;
  maxJobs: number;
  messageId?: string;
  prompt: string;
  server: string;
  status: "started";
  timestamp?: string;
  updated?: string;
  verb: "imagine";
}

export interface BlendResponse {
  blendDimensions?: BlendDimensions;
  blendUrls: string[];
  channel: string;
  code: 200;
  content?: string;
  created: string;
  jobid: string;
  maxJobs: number;
  messageId?: string;
  server: string;
  status: "started";
  timestamp?: string;
  updated?: string;
  verb: "blend";
}

export interface DescribeResponse {
  channel: string;
  code: 200;
  content?: string;
  created: string;
  describeUrl: string;
  embeds?: Embed[];
  jobid: string;
  maxJobs: number;
  messageId?: string;
  server: string;
  status: "started" | "completed";
  timestamp?: string;
  updated?: string;
  verb: "describe";
}

export interface ButtonResponse {
  button: ButtonName;
  channel: string;
  code: 200;
  created: string;
  jobid: string;
  maxJobs: number;
  parentJobId: string;
  server: string;
  status: "started" | "completed";
  updated?: string;
  verb: "button";
}

export interface JobCancelResponse {
  code: 200;
  jobid: string;
  status: JobStatus;
}

export interface ErrorResponse {
  code: 400 | 401 | 404 | 412 | 413;
  error: string;
}

export interface MaxJobsResponse {
  code: 429;
  error: string;
  executingJobs: string[];
}

export interface ModeratedResponse {
  code: 422;
  error: string;
  jobid: string;
  status: "moderated";
}

export interface UpscaledResponse {
  button: "U1" | "U2" | "U3" | "U4";
  code: 409;
  error: string;
  jobid: string;
}

export interface JobOptions {
  maxJobs?: number;
  replyRef?: string;
  replyUrl?: string;
}

export interface ImagineParams extends JobOptions {
  channel: string;
  discord: string;
  prompt: string;
  server: string;
}

export interface BlendParams extends JobOptions {
  blendDimensions?: BlendDimensions;
  blendUrls: string[];
  channel: string;
  discord: string;
  server: string;
}

export interface DescribeParams extends JobOptions {
  channel: string;
  describeUrl: string;
  discord: string;
  server: string;
}

export interface ButtonParams extends JobOptions {
  button: ButtonName;
  discord?: string;
  jobid: string;
}

export interface ClientOptions {
  baseDelayMs?: number;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  timeoutMs?: number;
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.useapi.net/v1";

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class UseApiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly token: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined> = {},
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      if (this.token) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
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
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Retrieve account information (GET /account). */
  async getAccount(): Promise<AccountResponse> {
    return this.request<AccountResponse>("GET", "/account");
  }

  /** Get the list of currently executing jobs (GET /jobs). */
  async listJobs(): Promise<JobsResponse> {
    return this.request<JobsResponse>("GET", "/jobs");
  }

  /** Retrieve status and results of a job (GET /jobs/?jobid=...). */
  async getJob(jobid: string): Promise<JobResponse> {
    if (!jobid) {
      throw new Error("jobid is required");
    }
    return this.request<JobResponse>("GET", "/jobs/", { jobid });
  }

  /** Cancel execution of a job (GET /jobs/cancel/?jobid=...). */
  async cancelJob(jobid: string): Promise<JobCancelResponse> {
    if (!jobid) {
      throw new Error("jobid is required");
    }
    return this.request<JobCancelResponse>("GET", "/jobs/cancel/", { jobid });
  }

  /** Submit the Midjourney /imagine command (POST /jobs/imagine). */
  async submitImagine(params: ImagineParams): Promise<ImagineResponse> {
    return this.request<ImagineResponse>("POST", "/jobs/imagine", {}, params);
  }

  /** Submit the Midjourney /blend command (POST /jobs/blend). */
  async submitBlend(params: BlendParams): Promise<BlendResponse> {
    return this.request<BlendResponse>("POST", "/jobs/blend", {}, params);
  }

  /** Submit the Midjourney /describe command (POST /jobs/describe). */
  async submitDescribe(params: DescribeParams): Promise<DescribeResponse> {
    return this.request<DescribeResponse>("POST", "/jobs/describe", {}, params);
  }

  /** Submit a Midjourney button action (POST /jobs/button). */
  async submitButton(params: ButtonParams): Promise<ButtonResponse> {
    return this.request<ButtonResponse>("POST", "/jobs/button", {}, params);
  }
}

export function createClient(options: ClientOptions = {}): UseApiClient {
  return new UseApiClient(options);
}
