/**
 * Zero-dependency TypeScript SDK for the Google Cloud Binary Authorization API
 * (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-binaryauthorization-v1-openapi.json`.
 */
import type {
  Attestor,
  Empty,
  EvaluateGkePolicyRequest,
  EvaluateGkePolicyResponse,
  IamPolicy,
  ListAttestorsResponse,
  ListPlatformPoliciesResponse,
  PlatformPolicy,
  Policy,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  ValidateAttestationOccurrenceRequest,
  ValidateAttestationOccurrenceResponse,
} from "./types";
import { encodeSegment } from "./segment";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link BinaryAuthorizationClient}. */
export interface BinaryAuthorizationClientOptions {
  /** API root, defaults to `https://binaryauthorization.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses or transport failures. */
export class BinaryAuthorizationApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BinaryAuthorizationApiError";
    this.status = status;
    this.body = body;
  }
}

/** A value accepted for a `{placeholder}` in an OpenAPI path template. */
export type PathParams = Record<string, string | number | boolean>;
/** Query parameters; `undefined` and `null` entries are omitted. */
export type QueryParams = Record<string, string | number | boolean | undefined | null>;
/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: QueryParams;
  /** Caller-supplied abort signal. */
  signal?: AbortSignal;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://binaryauthorization.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Expands an OpenAPI path template such as `/v1/{parent}/attestors` using the
 * supplied parameters. Google Cloud resource names are slash-separated, so `/`
 * separators are preserved while every other unsafe character is encoded.
 */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return String(value).split("/").map(encodeSegment).join("/");
  });
}

/**
 * Joins the configured base URL with an API path, rejecting anything that could
 * escape the configured origin (SSRF / protocol smuggling).
 */
export function buildUrl(baseUrl: string, path: string, query: QueryParams = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/")) {
    throw new Error(`API path must start with "/": ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin || url.pathname !== `${basePath}${path}`) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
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
  if (err instanceof BinaryAuthorizationApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Binary Authorization API. */
export class BinaryAuthorizationClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: BinaryAuthorizationClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(
    method: string,
    pathTemplate: string,
    params: PathParams = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const query: QueryParams = { ...options.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, expandPath(pathTemplate, params), query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, body, options.signal);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err) || options.signal?.aborted === true) {
          throw err;
        }
        const delay =
          err instanceof BinaryAuthorizationApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private async attempt<T>(method: string, url: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (this.token !== undefined) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${this.token}`));
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new BinaryAuthorizationApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  // ---- attestors ---------------------------------------------------------

  /**
   * Lists attestors.
   * `GET /v1/{parent}/attestors` (`binaryauthorization.projects.attestors.list`)
   */
  listAttestors(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListAttestorsResponse> {
    return this.request("GET", "/v1/{parent}/attestors", { parent }, undefined, {
      ...options,
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
    });
  }

  /**
   * Creates an attestor.
   * `POST /v1/{parent}/attestors` (`binaryauthorization.projects.attestors.create`)
   */
  createAttestor(
    parent: string,
    body: Attestor,
    params: { attestorId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Attestor> {
    return this.request("POST", "/v1/{parent}/attestors", { parent }, body, {
      ...options,
      query: { attestorId: params.attestorId, ...options.query },
    });
  }

  /**
   * Validates an attestation occurrence against an attestor.
   * `POST /v1/{attestor}:validateAttestationOccurrence`
   * (`binaryauthorization.projects.attestors.validateAttestationOccurrence`)
   */
  validateAttestationOccurrence(
    attestor: string,
    body: ValidateAttestationOccurrenceRequest,
    options: RequestOptions = {}
  ): Promise<ValidateAttestationOccurrenceResponse> {
    return this.request("POST", "/v1/{attestor}:validateAttestationOccurrence", { attestor }, body, options);
  }

  // ---- platform policies -------------------------------------------------

  /**
   * Lists platform policies owned by a project in the specified platform.
   * `GET /v1/{parent}/policies` (`binaryauthorization.projects.platforms.policies.list`)
   */
  listPlatformPolicies(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListPlatformPoliciesResponse> {
    return this.request("GET", "/v1/{parent}/policies", { parent }, undefined, {
      ...options,
      query: { pageSize: params.pageSize, pageToken: params.pageToken, ...options.query },
    });
  }

  /**
   * Creates a platform policy.
   * `POST /v1/{parent}/policies` (`binaryauthorization.projects.platforms.policies.create`)
   */
  createPlatformPolicy(
    parent: string,
    body: PlatformPolicy,
    params: { policyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<PlatformPolicy> {
    return this.request("POST", "/v1/{parent}/policies", { parent }, body, {
      ...options,
      query: { policyId: params.policyId, ...options.query },
    });
  }

  /**
   * Deletes a platform policy.
   * `DELETE /v1/{name}` (`binaryauthorization.projects.platforms.policies.delete`)
   */
  deletePlatformPolicy(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request("DELETE", "/v1/{name}", { name }, undefined, options);
  }

  /**
   * Gets the current system policy in the specified location.
   * `GET /v1/{name}` (`binaryauthorization.systempolicy.getPolicy`)
   */
  getSystemPolicy(name: string, options: RequestOptions = {}): Promise<Policy> {
    return this.request("GET", "/v1/{name}", { name }, undefined, options);
  }

  /**
   * Replaces a platform policy.
   * `PUT /v1/{name}` (`binaryauthorization.projects.platforms.policies.replacePlatformPolicy`)
   */
  replacePlatformPolicy(name: string, body: PlatformPolicy, options: RequestOptions = {}): Promise<PlatformPolicy> {
    return this.request("PUT", "/v1/{name}", { name }, body, options);
  }

  /**
   * Evaluates a Kubernetes object against a GKE platform policy.
   * `POST /v1/{name}:evaluate` (`binaryauthorization.projects.platforms.gke.policies.evaluate`)
   */
  evaluateGkePolicy(
    name: string,
    body: EvaluateGkePolicyRequest,
    options: RequestOptions = {}
  ): Promise<EvaluateGkePolicyResponse> {
    return this.request("POST", "/v1/{name}:evaluate", { name }, body, options);
  }

  // ---- IAM ---------------------------------------------------------------

  /**
   * Gets the access control policy for a resource.
   * `GET /v1/{resource}:getIamPolicy` (`binaryauthorization.projects.policy.getIamPolicy`)
   */
  getIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<IamPolicy> {
    return this.request("GET", "/v1/{resource}:getIamPolicy", { resource }, undefined, {
      ...options,
      query: { "options.requestedPolicyVersion": params.requestedPolicyVersion, ...options.query },
    });
  }

  /**
   * Sets the access control policy on a resource.
   * `POST /v1/{resource}:setIamPolicy` (`binaryauthorization.projects.policy.setIamPolicy`)
   */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options: RequestOptions = {}): Promise<IamPolicy> {
    return this.request("POST", "/v1/{resource}:setIamPolicy", { resource }, body, options);
  }

  /**
   * Returns the permissions a caller has on a resource.
   * `POST /v1/{resource}:testIamPermissions` (`binaryauthorization.projects.policy.testIamPermissions`)
   */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request("POST", "/v1/{resource}:testIamPermissions", { resource }, body, options);
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "POST",
    path: "/v1/{attestor}:validateAttestationOccurrence",
    operationId: "binaryauthorization.projects.attestors.validateAttestationOccurrence",
  },
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "binaryauthorization.projects.platforms.policies.delete",
  },
  { method: "GET", path: "/v1/{name}", operationId: "binaryauthorization.systempolicy.getPolicy" },
  {
    method: "PUT",
    path: "/v1/{name}",
    operationId: "binaryauthorization.projects.platforms.policies.replacePlatformPolicy",
  },
  {
    method: "POST",
    path: "/v1/{name}:evaluate",
    operationId: "binaryauthorization.projects.platforms.gke.policies.evaluate",
  },
  { method: "GET", path: "/v1/{parent}/attestors", operationId: "binaryauthorization.projects.attestors.list" },
  { method: "POST", path: "/v1/{parent}/attestors", operationId: "binaryauthorization.projects.attestors.create" },
  {
    method: "GET",
    path: "/v1/{parent}/policies",
    operationId: "binaryauthorization.projects.platforms.policies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/policies",
    operationId: "binaryauthorization.projects.platforms.policies.create",
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "binaryauthorization.projects.policy.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "binaryauthorization.projects.policy.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "binaryauthorization.projects.policy.testIamPermissions",
  },
];
