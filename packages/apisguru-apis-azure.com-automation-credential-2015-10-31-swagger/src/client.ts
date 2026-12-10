/**
 * Zero-dependency TypeScript SDK for the Azure Automation Credential API
 * (`apisguru-apis-azure.com-automation-credential-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CREDENTIALS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/credentials";
const CREDENTIAL_PATH = `${CREDENTIALS_PATH}/{credentialName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: CREDENTIALS_PATH,
    operationId: "Credential_ListByAutomationAccount",
  },
  { method: "DELETE", path: CREDENTIAL_PATH, operationId: "Credential_Delete" },
  { method: "GET", path: CREDENTIAL_PATH, operationId: "Credential_Get" },
  { method: "PATCH", path: CREDENTIAL_PATH, operationId: "Credential_Update" },
  { method: "PUT", path: CREDENTIAL_PATH, operationId: "Credential_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Fields shared by every ARM resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Read-only properties of a stored credential. */
export interface CredentialProperties {
  readonly creationTime?: string;
  readonly description?: string;
  readonly lastModifiedTime?: string;
  readonly userName?: string;
}

/** Definition of a credential resource. */
export interface Credential extends ArmResource {
  readonly properties?: CredentialProperties;
}

/** Response model for the list credential operation. */
export interface CredentialListResult {
  readonly value?: readonly Credential[];
  readonly nextLink?: string;
}

/** Properties supplied when creating a credential. */
export interface CredentialCreateOrUpdateProperties {
  readonly description?: string;
  readonly password?: string;
  readonly userName?: string;
}

/** Body of `PUT .../credentials/{credentialName}`. */
export interface CredentialCreateOrUpdateParameters {
  readonly name: string;
  readonly properties: CredentialCreateOrUpdateProperties;
}

/** Properties supplied when updating a credential. */
export interface CredentialUpdateProperties {
  readonly description?: string;
  readonly password?: string;
  readonly userName?: string;
}

/** Body of `PATCH .../credentials/{credentialName}`. */
export interface CredentialUpdateParameters {
  readonly name?: string;
  readonly properties?: CredentialUpdateProperties;
}

/** Error payload returned by the Automation resource provider. */
export interface AutomationError {
  readonly code?: string;
  readonly message?: string;
}

/** Path parameters identifying the automation account scope. */
export interface ScopeParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly automationAccountName: string;
}

/** Path parameters identifying a single credential. */
export interface CredentialParams extends ScopeParams {
  readonly credentialName: string;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller-controlled cancellation signal. */
  readonly signal?: AbortSignal;
  /** Overrides the `api-version` query parameter for this call. */
  readonly apiVersion?: string;
}

/** Options for the paged list operation. */
export interface ListOptions extends RequestOptions {
  /** Continuation token (`$skip`) for the next page of results. */
  readonly skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Default `api-version` query value (default `2015-10-31`). */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

function requireParam(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure Automation Credential API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listCredentials({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) =>
      encodeURIComponent(requireParam(pathParams[name] ?? "", name))
    );
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base);
    if (
      url.origin !== origin.origin ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      origin.username.length > 0 ||
      origin.password.length > 0
    ) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../credentials` — list the credentials of an automation account. */
  async listCredentials(
    params: ScopeParams,
    options: ListOptions = {}
  ): Promise<CredentialListResult> {
    return this.request<CredentialListResult>(
      "GET",
      CREDENTIALS_PATH,
      this.scopePath(params),
      { "api-version": options.apiVersion ?? this.apiVersion, $skip: options.skip },
      undefined,
      options
    );
  }

  /** `GET .../credentials/{credentialName}` — retrieve one credential. */
  async getCredential(params: CredentialParams, options: RequestOptions = {}): Promise<Credential> {
    return this.request<Credential>(
      "GET",
      CREDENTIAL_PATH,
      this.credentialPath(params),
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../credentials/{credentialName}` — delete a credential. */
  async deleteCredential(params: CredentialParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      CREDENTIAL_PATH,
      this.credentialPath(params),
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../credentials/{credentialName}` — create or replace a credential. */
  async createOrUpdateCredential(
    params: CredentialParams,
    body: CredentialCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Credential> {
    return this.request<Credential>(
      "PUT",
      CREDENTIAL_PATH,
      this.credentialPath(params),
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../credentials/{credentialName}` — update a credential in place. */
  async updateCredential(
    params: CredentialParams,
    body: CredentialUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Credential> {
    return this.request<Credential>(
      "PATCH",
      CREDENTIAL_PATH,
      this.credentialPath(params),
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private scopePath(params: ScopeParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
    };
  }

  private credentialPath(params: CredentialParams): Record<string, string> {
    return { ...this.scopePath(params), credentialName: params.credentialName };
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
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
