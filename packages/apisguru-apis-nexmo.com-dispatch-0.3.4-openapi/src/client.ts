/**
 * Zero-dependency TypeScript SDK for the Vonage Dispatch API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface FromProperty {
  type: "sms" | "viber_service_msg" | "messenger" | "whatsapp";
  id?: string;
  number?: string;
}

export interface ToProperty {
  type: "sms" | "viber_service_msg" | "messenger" | "whatsapp";
  id?: string;
  number?: string;
}

export interface AudioAttachment {
  url?: string;
}

export interface FileAttachment {
  url?: string;
  caption?: string;
}

export interface ImageAttachment {
  url?: string;
  caption?: string;
}

export interface VideoAttachment {
  url?: string;
}

export interface TemplateParameter {
  default?: string;
}

export interface TemplateAttachment {
  name?: string;
  parameters?: TemplateParameter[];
}

export type ContentType = "text" | "image" | "audio" | "video" | "file" | "template" | "custom";

export interface MessageContent {
  type: ContentType;
  text?: string;
  image?: ImageAttachment;
  audio?: AudioAttachment;
  video?: VideoAttachment;
  file?: FileAttachment;
  template?: TemplateAttachment;
}

export interface MessengerOptions {
  category?: "response" | "update" | "message_tag";
  tag?: string;
}

export interface ViberOptions {
  category?: "transaction" | "promotion";
  ttl?: number;
}

export interface WhatsappOptions {
  locale?: string;
  policy?: "fallback" | "deterministic";
}

export interface MessageProperty {
  content: MessageContent;
  messenger?: MessengerOptions;
  viber_service_msg?: ViberOptions;
  whatsapp?: WhatsappOptions;
}

export interface FailoverProperty {
  condition_status?: "delivered" | "read";
  expiry_time?: number;
}

export interface SendMessageStep {
  to: ToProperty;
  from: FromProperty;
  message: MessageProperty;
}

export interface SendWithFailoverStep extends SendMessageStep {
  failover: FailoverProperty;
}

export type WorkflowStep = SendMessageStep | SendWithFailoverStep;

export interface CreateWorkflowRequest {
  template?: "failover";
  workflow?: WorkflowStep[];
}

export interface WorkflowResponse {
  dispatch_uuid: string;
}

export interface ErrorBody {
  type: string;
  title?: string;
  detail: string;
  instance: string;
  invalid_parameters?: { name?: string; reason?: string };
}

export interface CreateWorkflowParams {
  body: CreateWorkflowRequest;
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
  /** Bearer JWT credential for the `bearerAuth` security scheme. */
  bearerToken?: string;
  /** Basic credentials for the `basicAuth` security scheme. */
  basicAuth?: { username: string; password: string };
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
  { method: "POST", path: "/", operationId: "createWorkflow" },
];

const DEFAULT_BASE_URL = "https://api.nexmo.com/v0.1/dispatch";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DispatchClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly bearerToken: string | undefined;
  private readonly basicAuth: { username: string; password: string } | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.bearerToken = options.bearerToken;
    this.basicAuth = options.basicAuth;
  }

  private authHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.bearerToken) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.bearerToken}`));
    } else if (this.basicAuth) {
      const raw = `${this.basicAuth.username}:${this.basicAuth.password}`;
      const encoded =
        typeof btoa === "function"
          ? btoa(raw)
          : Buffer.from(raw, "utf8").toString("base64");
      headers.set("Authorization", sanitizeHeaderValue(`Basic ${encoded}`));
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    options: { query?: Record<string, string | undefined>; body?: unknown } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.authHeaders();
      const init: RequestInit = { method, headers };
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      init.signal = controller.signal;
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, init);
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
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Create a workflow (POST /). */
  async createWorkflow(params: CreateWorkflowParams): Promise<WorkflowResponse> {
    if (!params || !params.body) {
      throw new Error("body is required");
    }
    return this.request<WorkflowResponse>("POST", "/", { body: params.body });
  }
}

export function createClient(options: ClientOptions = {}): DispatchClient {
  return new DispatchClient(options);
}
