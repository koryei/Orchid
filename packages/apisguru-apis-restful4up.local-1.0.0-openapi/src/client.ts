/**
 * Zero-dependency TypeScript SDK for the RESTful4Up API
 * (`apisguru-apis-restful4up.local-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/apply-yara-rules", operationId: "applyYaraRules" },
  { method: "HEAD", path: "/clean", operationId: "clean" },
  { method: "POST", path: "/emulation-output", operationId: "emulationOutput" },
  { method: "POST", path: "/generate-partial-yara-rules", operationId: "generatePartialYaraRule" },
  { method: "POST", path: "/unpack", operationId: "unpack" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Binary payload accepted for `multipart/form-data` uploads. */
export type FileInput = Blob | ArrayBuffer | Uint8Array;

/** Boolean-ish switch the API serialises as the strings `"true"` / `"false"`. */
export type FlagInput = boolean | "true" | "false";

/** `components.schemas.error` */
export interface ErrorResponse {
  readonly status: number;
  readonly message: string;
}

/** A single YARA match entry. */
export interface MatchedYaraRule {
  readonly rule: string;
  readonly string_information: readonly string[];
}

/** `components.schemas.apply_yara_rule` */
export interface ApplyYaraRuleResult {
  readonly yara_command: string;
  readonly is_success: boolean;
  readonly error_message?: string;
  readonly matched_yara_rules?: readonly (readonly MatchedYaraRule[])[];
}

/** Meta section of a generated YARA rule. */
export interface YaraMeta {
  readonly date: string;
  readonly md5sum: string;
  readonly sha256sum: string;
  readonly sha512sum: string;
}

/** `components.schemas.yara` */
export interface YaraRule {
  readonly name: string;
  readonly meta: YaraMeta;
  readonly strings: readonly (readonly string[])[];
}

/** Response envelope of `POST /generate-partial-yara-rules`. */
export interface YaraRuleResponse {
  readonly rule?: YaraRule;
}

/** Response envelope of `POST /emulation-output`. */
export interface EmulationOutputResponse {
  readonly output: readonly string[];
}

/** Parameters of {@link OrchidClient.applyYaraRules}. */
export interface ApplyYaraRulesParams {
  file: FileInput;
  rules: readonly string[];
  isUnpackingRequired?: FlagInput;
  filename?: string;
}

/** Parameters of {@link OrchidClient.unpack} and {@link OrchidClient.emulationOutput}. */
export interface FileParams {
  file: FileInput;
  filename?: string;
}

/** Parameters of {@link OrchidClient.generatePartialYaraRule}. */
export interface GeneratePartialYaraRuleParams extends FileParams {
  isUnpackingRequired?: FlagInput;
  minimumStringLength?: string | number;
  stringsToIgnore?: readonly string[];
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "http://restful4up.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_FILENAME = "upload.bin";
const OCTET_STREAM = "application/octet-stream";

type ResponseMode = "json" | "binary" | "none";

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

function toBlob(file: FileInput): Blob {
  if (file instanceof Blob) {
    return file;
  }
  if (file instanceof ArrayBuffer) {
    return new Blob([file], { type: OCTET_STREAM });
  }
  const buffer = new ArrayBuffer(file.byteLength);
  new Uint8Array(buffer).set(file);
  return new Blob([buffer], { type: OCTET_STREAM });
}

function flagValue(value: FlagInput): string {
  return value === true ? "true" : value === false ? "false" : value;
}

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function parseJsonBody(text: string, path: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError(`Malformed JSON response for ${path}`, 200, text);
  }
}

/**
 * Typed client for the RESTful4Up unpacking API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://localhost:8080" });
 * const output = await client.emulationOutput({ file: bytes });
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

  /** `POST /apply-yara-rules` — apply up to 10 YARA rules to an executable. */
  async applyYaraRules(
    params: ApplyYaraRulesParams,
    options: RequestOptions = {}
  ): Promise<ApplyYaraRuleResult> {
    if (params.rules.length < 1 || params.rules.length > 10) {
      throw new Error("rules must contain between 1 and 10 entries");
    }
    const form = new FormData();
    form.set("file", toBlob(params.file), params.filename ?? DEFAULT_FILENAME);
    for (const rule of params.rules) {
      form.append("rules", rule);
    }
    if (params.isUnpackingRequired !== undefined) {
      form.set("is_unpacking_required", flagValue(params.isUnpackingRequired));
    }
    return (await this.request("POST", "/apply-yara-rules", form, options, "json")) as ApplyYaraRuleResult;
  }

  /** `HEAD /clean` — remove previously uploaded files (204, no body). */
  async clean(options: RequestOptions = {}): Promise<void> {
    await this.request("HEAD", "/clean", undefined, options, "none");
  }

  /** `POST /emulation-output` — emulation output produced while unpacking. */
  async emulationOutput(
    params: FileParams,
    options: RequestOptions = {}
  ): Promise<EmulationOutputResponse> {
    const form = new FormData();
    form.set("file", toBlob(params.file), params.filename ?? DEFAULT_FILENAME);
    return (await this.request("POST", "/emulation-output", form, options, "json")) as EmulationOutputResponse;
  }

  /** `POST /generate-partial-yara-rules` — partial YARA rule (no condition). */
  async generatePartialYaraRule(
    params: GeneratePartialYaraRuleParams,
    options: RequestOptions = {}
  ): Promise<YaraRuleResponse> {
    const form = new FormData();
    form.set("file", toBlob(params.file), params.filename ?? DEFAULT_FILENAME);
    if (params.isUnpackingRequired !== undefined) {
      form.set("is_unpacking_required", flagValue(params.isUnpackingRequired));
    }
    if (params.minimumStringLength !== undefined) {
      form.set("minimum_string_length", String(params.minimumStringLength));
    }
    for (const ignored of params.stringsToIgnore ?? []) {
      form.append("strings_to_ignore", ignored);
    }
    return (await this.request("POST", "/generate-partial-yara-rules", form, options, "json")) as YaraRuleResponse;
  }

  /** `POST /unpack` — unpack an executable, returning the raw binary result. */
  async unpack(params: FileParams, options: RequestOptions = {}): Promise<ArrayBuffer> {
    const form = new FormData();
    form.set("file", toBlob(params.file), params.filename ?? DEFAULT_FILENAME);
    return (await this.request("POST", "/unpack", form, options, "binary")) as ArrayBuffer;
  }

  private async request(
    method: string,
    path: string,
    body: FormData | undefined,
    options: RequestOptions,
    mode: ResponseMode
  ): Promise<unknown> {
    const url = this.buildUrl(path);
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
        headers.set("Accept", "*/*");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);

        if (response.ok) {
          if (mode === "none") {
            await response.body?.cancel();
            return undefined;
          }
          if (mode === "binary") {
            return await response.arrayBuffer();
          }
          return parseJsonBody(await response.text(), path);
        }

        const parsedError = parseErrorBody(await response.text());
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsedError);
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
