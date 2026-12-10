/**
 * Zero-dependency TypeScript SDK for the VTEX Policies System API
 * (`apisguru-apis-vtex.local-policies-system-api-1.0.0-openapi`).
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
  { method: "POST", path: "/api/policy-engine/evaluate", operationId: "Policy_Evaluate" },
  { method: "GET", path: "/api/policy-engine/policies", operationId: "Policy_List" },
  { method: "DELETE", path: "/api/policy-engine/policies/{id}", operationId: "Policy_Delete" },
  { method: "GET", path: "/api/policy-engine/policies/{id}", operationId: "Policy_Get" },
  {
    method: "POST",
    path: "/api/policy-engine/policies/{id}",
    operationId: "Policy_CreateOrUpdate",
  },
  { method: "PUT", path: "/api/policy-engine/policies/{id}", operationId: "Policy_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Metadata object attached to a policy action. */
export type ActionMetadata = Record<string, unknown>;

/** Context bag evaluated against the policy conditions. */
export type PolicyContext = Record<string, unknown>;

/** One action executed when a statement matches. */
export interface StatementAction {
  readonly id?: string;
  readonly metadata?: ActionMetadata;
}

/** Leaf or nested condition of a statement. */
export interface ConditionNode {
  readonly conditions?: readonly ConditionNode[];
  readonly key?: string;
  readonly operation?: string;
  readonly values?: readonly string[];
}

/** One statement of a policy: condition plus the actions it triggers. */
export interface Statement {
  readonly actions?: readonly StatementAction[];
  readonly condition?: ConditionNode;
  readonly effect?: string;
  readonly operation?: string;
  readonly resource?: string;
}

/** Policy as returned by the read endpoints. */
export interface Policy {
  readonly description?: string;
  readonly id?: string;
  readonly name?: string;
  readonly statements?: readonly Statement[];
}

/** Payload accepted by the create and update endpoints. */
export interface PolicySaveRequest {
  readonly name: string;
  readonly description: string;
  readonly statements: readonly Statement[];
}

/** Payload accepted by the evaluate endpoint. */
export interface EvaluatePolicyRequest {
  readonly resource: string;
  readonly context: PolicyContext;
}

/** Action returned by the evaluate endpoint. */
export interface PolicyAction {
  readonly id?: string;
  readonly metadata?: ActionMetadata;
}

/** Constructor options for {@link PoliciesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX account name, used when `baseUrl` is not given. */
  accountName?: string;
  /** VTEX environment, used together with `accountName`. */
  environment?: string;
  /** `X-VTEX-API-AppKey` credential. */
  appKey?: string;
  /** `X-VTEX-API-AppToken` credential. */
  appToken?: string;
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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const POLICY_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizePolicyId(id: string): string {
  if (!POLICY_ID_PATTERN.test(id)) {
    throw new Error(`Invalid policy id: ${id}`);
  }
  return id;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isBinary(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }
  return contentType.includes("octet-stream") || contentType.includes("application/zip");
}

function parseBody(text: string, allowText: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (allowText) {
      return text;
    }
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the VTEX Policies System API.
 *
 * @example
 * const client = new PoliciesClient({ accountName: "mystore", environment: "vtexcommercestable" });
 * const policies = await client.listPolicies();
 */
export class PoliciesClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const templated =
      options.accountName !== undefined && options.environment !== undefined
        ? `https://${options.accountName}.${options.environment}.com.br`
        : undefined;
    this.baseUrl = options.baseUrl ?? templated ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /api/policy-engine/evaluate` — consult every policy and return the matching actions. */
  async evaluatePolicies(
    body: EvaluatePolicyRequest,
    options: RequestOptions = {}
  ): Promise<readonly PolicyAction[]> {
    if (body.resource.trim().length === 0) {
      throw new Error("resource must not be empty");
    }
    const payload: EvaluatePolicyRequest = { resource: body.resource, context: body.context };
    return this.request<readonly PolicyAction[]>(
      "POST",
      "/api/policy-engine/evaluate",
      {},
      payload,
      options
    );
  }

  /** `GET /api/policy-engine/policies` — list every policy of the account. */
  async listPolicies(options: RequestOptions = {}): Promise<readonly Policy[]> {
    return this.request<readonly Policy[]>(
      "GET",
      "/api/policy-engine/policies",
      {},
      undefined,
      options
    );
  }

  /** `GET /api/policy-engine/policies/{id}` — read one policy by ID. */
  async getPolicy(id: string, options: RequestOptions = {}): Promise<readonly Policy[]> {
    return this.request<readonly Policy[]>(
      "GET",
      "/api/policy-engine/policies/{id}",
      { id: sanitizePolicyId(id) },
      undefined,
      options
    );
  }

  /** `POST /api/policy-engine/policies/{id}` — create a policy from scratch. */
  async createPolicy(
    id: string,
    body: PolicySaveRequest,
    options: RequestOptions = {}
  ): Promise<readonly Policy[]> {
    validateSaveRequest(body);
    return this.request<readonly Policy[]>(
      "POST",
      "/api/policy-engine/policies/{id}",
      { id: sanitizePolicyId(id) },
      body,
      options
    );
  }

  /** `PUT /api/policy-engine/policies/{id}` — update an existing policy. */
  async updatePolicy(
    id: string,
    body: PolicySaveRequest,
    options: RequestOptions = {}
  ): Promise<readonly Policy[]> {
    validateSaveRequest(body);
    return this.request<readonly Policy[]>(
      "PUT",
      "/api/policy-engine/policies/{id}",
      { id: sanitizePolicyId(id) },
      body,
      options
    );
  }

  /** `DELETE /api/policy-engine/policies/{id}` — delete a policy by ID. */
  async deletePolicy(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      "/api/policy-engine/policies/{id}",
      { id: sanitizePolicyId(id) },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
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
        if (this.appKey !== undefined) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          return parseBody(text, isBinary(response.headers.get("Content-Type"))) as T;
        }
        const parsed = parseBody(text, true);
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

function validateSaveRequest(body: PolicySaveRequest): void {
  if (body.name.trim().length === 0) {
    throw new Error("Policy name must not be empty");
  }
  if (!Array.isArray(body.statements) || body.statements.length === 0) {
    throw new Error("Policy needs at least one statement");
  }
}

/** Convenience factory mirroring `new PoliciesClient(options)`. */
export function createClient(options: ClientOptions = {}): PoliciesClient {
  return new PoliciesClient(options);
}
