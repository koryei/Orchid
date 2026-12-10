/**
 * Zero-dependency TypeScript SDK for the Azure Security Center application
 * whitelistings (adaptive application controls) management API
 * (`apisguru-apis-azure.com-security-applicationwhitelistings-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the applicationWhitelistings OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/applicationWhitelistings",
    operationId: "AdaptiveApplicationControls_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}",
    operationId: "AdaptiveApplicationControls_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}",
    operationId: "AdaptiveApplicationControls_Put",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The configuration status of a VM/server group, machine or rule. */
export type ConfigurationStatus = "Configured" | "NotConfigured" | "InProgress" | "Failed" | "NoStatus";

/** The application control policy enforcement mode of a VM/server group. */
export type EnforcementMode = "Audit" | "Enforce" | "None";

/** The type of the file (for Linux files - Executable is used). */
export type FileType = "Exe" | "Dll" | "Msi" | "Script" | "Executable" | "Unknown";

/** The recommendation action of the VM/server or rule. */
export type RecommendationAction = "Recommended" | "Add" | "Remove";

/** The recommendation status of the VM/server group or VM/server. */
export type RecommendationStatus = "Recommended" | "NotRecommended" | "NotAvailable" | "NoStatus";

/** The type of the rule to be allowed. */
export type RecommendationType =
  | "File"
  | "FileHash"
  | "PublisherSignature"
  | "ProductSignature"
  | "BinarySignature"
  | "VersionAndAboveSignature";

/** The source type of the VM/server group. */
export type SourceSystem = "Azure_AppLocker" | "Azure_AuditD" | "NonAzure_AppLocker" | "NonAzure_AuditD" | "None";

/** An alert that VMs/servers within a group can have. */
export type AppWhitelistingIssue =
  | "ViolationsAudited"
  | "ViolationsBlocked"
  | "MsiAndScriptViolationsAudited"
  | "MsiAndScriptViolationsBlocked"
  | "ExecutableViolationsAudited"
  | "RulesViolatedManually";

/** Publisher information of a process/rule. */
export interface PublisherInfo {
  readonly binaryName?: string;
  readonly productName?: string;
  readonly publisherName?: string;
  readonly version?: string;
}

/** A user that is recommended to be allowed for a certain rule. */
export interface UserRecommendation {
  readonly recommendationAction?: RecommendationAction;
  readonly username?: string;
}

/** A path that is recommended to be allowed and its properties. */
export interface PathRecommendation {
  readonly action?: RecommendationAction;
  readonly common?: boolean;
  readonly configurationStatus?: ConfigurationStatus;
  readonly fileType?: FileType;
  readonly path?: string;
  readonly publisherInfo?: PublisherInfo;
  readonly type?: RecommendationType;
  readonly userSids?: readonly string[];
  readonly usernames?: readonly UserRecommendation[];
}

/** The protection mode of the collection/file types. */
export interface ProtectionMode {
  readonly exe?: EnforcementMode;
  readonly executable?: EnforcementMode;
  readonly msi?: EnforcementMode;
  readonly script?: EnforcementMode;
}

/** A machine that is part of a VM/server group. */
export interface VmRecommendation {
  readonly configurationStatus?: ConfigurationStatus;
  readonly recommendationAction?: RecommendationAction;
  readonly resourceId?: string;
}

/** A summary of the alerts of the VM/server group. */
export interface AppWhitelistingIssueSummary {
  readonly issue?: AppWhitelistingIssue;
  readonly numberOfVms?: number;
}

/** The properties of a VM/server group and its recommended rule set. */
export interface AppWhitelistingGroupData {
  readonly configurationStatus?: ConfigurationStatus;
  readonly enforcementMode?: EnforcementMode;
  readonly issues?: readonly AppWhitelistingIssueSummary[];
  readonly pathRecommendations?: readonly PathRecommendation[];
  readonly protectionMode?: ProtectionMode;
  readonly recommendationStatus?: RecommendationStatus;
  readonly sourceSystem?: SourceSystem;
  readonly vmRecommendations?: readonly VmRecommendation[];
}

/** A VM/server group and the set of rules recommended to be allowed. */
export interface AppWhitelistingGroup {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly properties: AppWhitelistingGroupData;
}

/** The response of the list operation. */
export interface AppWhitelistingGroups {
  readonly value?: readonly AppWhitelistingGroup[];
}

/** The altered data of the recommended VM/server group policy. */
export interface AppWhitelistingPutGroupData {
  readonly enforcementMode?: EnforcementMode;
  readonly pathRecommendations?: readonly PathRecommendation[];
  readonly protectionMode?: ProtectionMode;
  readonly vmRecommendations?: readonly VmRecommendation[];
}

/** Constructor options for {@link ApplicationWhitelistingsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
}

/** Parameters for the list operation. */
export interface ListGroupsParams {
  /** Include the policy rules. */
  readonly includePathRecommendations?: boolean;
  /** Return output in a summarized form. */
  readonly summary?: boolean;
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
const DEFAULT_API_VERSION = "2015-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Security Center adaptive application controls API.
 *
 * @example
 * const client = new ApplicationWhitelistingsClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listGroups(subscriptionId);
 */
export class ApplicationWhitelistingsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/applicationWhitelistings`. */
  async listGroups(
    subscriptionId: string,
    params: ListGroupsParams = {},
    options: RequestOptions = {}
  ): Promise<AppWhitelistingGroups> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/applicationWhitelistings", {
      subscriptionId,
    });
    return this.send<AppWhitelistingGroups>("GET", path, {
      query: {
        includePathRecommendations: params.includePathRecommendations,
        summary: params.summary,
      },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}`. */
  async getGroup(
    subscriptionId: string,
    ascLocation: string,
    groupName: string,
    options: RequestOptions = {}
  ): Promise<AppWhitelistingGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}",
      { subscriptionId, ascLocation, groupName }
    );
    return this.send<AppWhitelistingGroup>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}`. */
  async putGroup(
    subscriptionId: string,
    ascLocation: string,
    groupName: string,
    body: AppWhitelistingPutGroupData,
    options: RequestOptions = {}
  ): Promise<AppWhitelistingGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/applicationWhitelistings/{groupName}",
      { subscriptionId, ascLocation, groupName }
    );
    return this.send<AppWhitelistingGroup>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ApplicationWhitelistingsClient(options)`. */
export function createClient(options: ClientOptions = {}): ApplicationWhitelistingsClient {
  return new ApplicationWhitelistingsClient(options);
}
