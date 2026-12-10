/**
 * Zero-dependency TypeScript SDK for the Azure Management Groups REST API
 * (2017-08-31-preview). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ManagementGroupType = "Enrollment" | "Department" | "Account" | "Subscription";

export interface ParentGroupInfo {
  displayName?: string;
  parentId?: string;
}

export interface ManagementGroupDetailsProperties {
  managementGroupType?: ManagementGroupType;
  parent?: ParentGroupInfo;
  updatedBy?: string;
  updatedTime?: string;
  version?: number;
}

export interface ManagementGroupInfoProperties {
  displayName?: string;
  tenantId?: string;
}

export interface ManagementGroupInfo {
  id?: string;
  name?: string;
  properties?: ManagementGroupInfoProperties;
  type?: string;
}

export interface ManagementGroupListResult {
  nextLink?: string;
  value?: ManagementGroupInfo[];
}

export interface ManagementGroupChildInfo {
  childId?: string;
  childType?: ManagementGroupType;
  displayName?: string;
  tenantId?: string;
}

export interface ManagementGroupRecursiveChildInfo {
  childId?: string;
  childType?: ManagementGroupType;
  children?: ManagementGroupRecursiveChildInfo[];
  displayName?: string;
  tenantId?: string;
}

export interface ManagementGroupProperties {
  details?: ManagementGroupDetailsProperties;
  displayName?: string;
  tenantId?: string;
}

export interface ManagementGroupPropertiesWithChildren extends ManagementGroupProperties {
  children?: ManagementGroupChildInfo[];
}

export interface ManagementGroupPropertiesWithHierarchy extends ManagementGroupProperties {
  children?: ManagementGroupRecursiveChildInfo[];
}

export interface ManagementGroup {
  id?: string;
  name?: string;
  properties?: ManagementGroupProperties;
  type?: string;
}

export interface ManagementGroupWithChildren {
  id?: string;
  name?: string;
  properties?: ManagementGroupPropertiesWithChildren;
  type?: string;
}

export interface ManagementGroupWithHierarchy {
  id?: string;
  name?: string;
  properties?: ManagementGroupPropertiesWithHierarchy;
  type?: string;
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export interface ErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorResponse {
  error?: ErrorDetails;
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
  apiVersion?: string;
}

export interface GetManagementGroupParams {
  groupId: string;
  expand?: "children";
  recurse?: boolean;
}

export interface ListManagementGroupsParams {
  skipToken?: string;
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
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups", operationId: "ManagementGroups_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Get",
  },
  { method: "GET", path: "/providers/Microsoft.Management/operations", operationId: "Operations_List" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-08-31-preview";

/** Rejects path values that could escape the intended resource path. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes `{param}` placeholders in an OpenAPI path template. */
export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ManagementGroupsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | boolean | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | boolean | undefined>
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
    throw new ApiError("Request failed after retries", 0, undefined);
  }

  /** Lists management groups for the authenticated user. */
  async listManagementGroups(
    params: ListManagementGroupsParams = {}
  ): Promise<ManagementGroupListResult | undefined> {
    return this.request<ManagementGroupListResult | undefined>(
      "GET",
      "/providers/Microsoft.Management/managementGroups",
      { $skiptoken: params.skipToken }
    );
  }

  /** Gets the details of one management group. */
  async getManagementGroup(
    params: GetManagementGroupParams
  ): Promise<ManagementGroupWithHierarchy | undefined> {
    const groupId = requireValue("groupId", params.groupId);
    return this.request<ManagementGroupWithHierarchy | undefined>(
      "GET",
      buildPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId }),
      { $expand: params.expand, $recurse: params.recurse }
    );
  }

  /** Lists all of the available management REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.Management/operations",
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): ManagementGroupsClient {
  return new ManagementGroupsClient(options);
}
