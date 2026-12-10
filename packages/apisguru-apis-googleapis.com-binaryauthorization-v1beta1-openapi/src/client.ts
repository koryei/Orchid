/**
 * Zero-dependency TypeScript SDK for the Binary Authorization API
 * (`apisguru-apis-googleapis.com-binaryauthorization-v1beta1-openapi`).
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
  {
    method: "POST",
    path: "/v1beta1/{attestor}:validateAttestationOccurrence",
    operationId: "binaryauthorization.projects.attestors.validateAttestationOccurrence",
  },
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "binaryauthorization.projects.attestors.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "binaryauthorization.systempolicy.getPolicy",
  },
  {
    method: "PUT",
    path: "/v1beta1/{name}",
    operationId: "binaryauthorization.projects.attestors.update",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/attestors",
    operationId: "binaryauthorization.projects.attestors.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/attestors",
    operationId: "binaryauthorization.projects.attestors.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "binaryauthorization.projects.policy.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "binaryauthorization.projects.policy.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "binaryauthorization.projects.policy.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** An attestor that attests to container image artifacts. */
export interface Attestor {
  name?: string;
  description?: string;
  etag?: string;
  updateTime?: string;
  userOwnedDrydockNote?: JsonObject;
}

/** A policy for Binary Authorization. */
export interface Policy {
  name?: string;
  description?: string;
  etag?: string;
  globalPolicyEvaluationMode?: string;
  admissionWhitelistPatterns?: JsonObject[];
  defaultAdmissionRule?: JsonObject;
  clusterAdmissionRules?: Record<string, JsonObject>;
}

/** An IAM policy document. */
export interface IamPolicy {
  bindings?: JsonObject[];
  etag?: string;
  version?: number;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: JsonObject;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** A single attestation occurrence submitted for validation. */
export interface AttestationOccurrence {
  jwts?: JsonObject[];
  serializedPayload?: string;
  signatures?: JsonObject[];
}

/** Request message for `ValidateAttestationOccurrence`. */
export interface ValidateAttestationOccurrenceRequest {
  attestation?: JsonObject;
  occurrenceNote?: string;
  occurrenceResourceUri?: string;
}

/** Response message for `ValidateAttestationOccurrence`. */
export interface ValidateAttestationOccurrenceResponse {
  denialReason?: string;
  result?: string;
}

/** Response message for `ListAttestors`. */
export interface ListAttestorsResponse {
  attestors?: Attestor[];
  nextPageToken?: string;
}

/** Generic empty response. */
export type Empty = Record<string, never>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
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

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Extra query-string parameters (Google common parameters included). */
  query?: Record<string, QueryValue>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Options accepted by the internal request pipeline. */
export interface RequestOptions extends CallOptions {
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://binaryauthorization.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => {
        if (segment === "." || segment === "..") {
          throw new Error(`Illegal path segment "${segment}" (path traversal blocked)`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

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
 * Typed client for the Binary Authorization API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const { attestors } = await client.listAttestors("projects/my-project");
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `POST /v1beta1/{attestor}:validateAttestationOccurrence` */
  async validateAttestationOccurrence(
    attestor: string,
    body: ValidateAttestationOccurrenceRequest,
    options: CallOptions = {}
  ): Promise<ValidateAttestationOccurrenceResponse> {
    return this.request<ValidateAttestationOccurrenceResponse>(
      "POST",
      "/v1beta1/{attestor}:validateAttestationOccurrence",
      { attestor },
      { ...options, body }
    );
  }

  /** `DELETE /v1beta1/{name}` */
  async deleteAttestor(name: string, options: CallOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta1/{name}", { name }, options);
  }

  /** `GET /v1beta1/{name}` */
  async getSystemPolicy(name: string, options: CallOptions = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1beta1/{name}", { name }, options);
  }

  /** `PUT /v1beta1/{name}` */
  async updateAttestor(name: string, body: Attestor, options: CallOptions = {}): Promise<Attestor> {
    return this.request<Attestor>("PUT", "/v1beta1/{name}", { name }, { ...options, body });
  }

  /** `GET /v1beta1/{parent}/attestors` */
  async listAttestors(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: CallOptions = {}
  ): Promise<ListAttestorsResponse> {
    return this.request<ListAttestorsResponse>("GET", "/v1beta1/{parent}/attestors", { parent }, {
      ...options,
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
    });
  }

  /** `POST /v1beta1/{parent}/attestors` */
  async createAttestor(
    parent: string,
    body: Attestor,
    params: { attestorId?: string } = {},
    options: CallOptions = {}
  ): Promise<Attestor> {
    return this.request<Attestor>("POST", "/v1beta1/{parent}/attestors", { parent }, {
      ...options,
      query: { attestorId: params.attestorId, ...options.query },
      body,
    });
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` */
  async getIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number } = {},
    options: CallOptions = {}
  ): Promise<IamPolicy> {
    return this.request<IamPolicy>("GET", "/v1beta1/{resource}:getIamPolicy", { resource }, {
      ...options,
      query: { "options.requestedPolicyVersion": params.requestedPolicyVersion, ...options.query },
    });
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options: CallOptions = {}
  ): Promise<IamPolicy> {
    return this.request<IamPolicy>("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, {
      ...options,
      body,
    });
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: CallOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1beta1/{resource}:testIamPermissions",
      { resource },
      { ...options, body }
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const query: Record<string, QueryValue> = { ...options.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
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
