/**
 * Zero-dependency TypeScript SDK for the AWS Service Catalog AppRegistry API
 * (2020-06-24).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors one (method, path) pair from the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-servicecatalog-appregistry-2020-06-24-openapi.json`.
 *
 * Every caller supplied value is routed through the guards in `./guards`, so a
 * path parameter cannot traverse, a header cannot inject CRLF, a body cannot
 * pollute a prototype and an error message cannot leak a credential.
 *
 * Transport behaviour is deliberately bounded: retries back off with a
 * configurable cap (so a hostile `Retry-After: 86400` cannot park a caller for
 * a day), every attempt carries an AbortController timeout, and an external
 * signal aborts the whole retry loop instead of only the current attempt.
 */
import {
  GUARD_PREFIX,
  assertPlainValue,
  encodeJsonBody,
  encodePathValue,
  encodeQueryValue,
  hasTraversal,
  isForbiddenKey,
  redact,
  redactDeep,
  safeHeader,
} from "./guards";
import { abortKind, isAborted } from "./signals";

/** Loose JSON object shape used for free-form payloads and responses. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AppRegistryClient}. */
export interface AppRegistryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  /** Value for the `Authorization` header, for example `Bearer <token>`. */
  authorization?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  /** Upper bound for one backoff sleep, in milliseconds. */
  maxRetryDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AppRegistryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppRegistryApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://servicecatalog-appregistry.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Query parameter value: scalars, or a repeated array of strings. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Values for the `{...}` placeholders of a path template. */
export type PathParams = Record<string, string>;

/**
 * Substitutes `{name}` placeholders in `template` with percent-encoded values.
 *
 * Values go through {@link encodePathValue}, which escapes `.` runs, slashes and
 * already-encoded sequences, so `../`, `%2e%2e/` and `%2f` cannot introduce a new
 * path segment. Throws when a placeholder has no value or a value is hostile.
 */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (hasTraversal(value)) {
      throw new Error(`${GUARD_PREFIX}: path parameter may not traverse`);
    }
    return encodePathValue(value);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty string values are dropped; array values are repeated. Keys that could
 * pollute a prototype are skipped and every value is percent-encoded, so CRLF
 * sequences can never reach the request line.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "" || isForbiddenKey(key)) {
      continue;
    }
    const encodedKey = encodeQueryValue(key);
    if (typeof value === "object") {
      for (const item of value) {
        pairs.push(`${encodedKey}=${encodeQueryValue(item)}`);
      }
    } else {
      pairs.push(`${encodedKey}=${encodeQueryValue(String(value))}`);
    }
  }
  const query = pairs.join("&");
  if (query.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${query}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * userinfo-bearing or backslash-smuggled paths that would escape the base
 * origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    relative.includes("@") ||
    /[\u0000-\u001f\u007f]/.test(relative)
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** A tag value: up to 256 letters, digits, spaces and `_ . : / = + - @`. */
export type TagValue = string;

/** Key-value pairs attached to an application or attribute group. */
export type Tags = Record<string, TagValue>;

/** The type of resource associated with an application. */
export type ResourceType = "CFN_STACK" | "RESOURCE_TAG_VALUE";

/** Opaque pagination token. */
export type NextToken = string;

/** Page size between 1 and 100. */
export type MaxResults = number;

/** Action taken by {@link AppRegistryClient.syncResource}. */
export type SyncAction = "START_SYNC" | "NO_ACTION";

/** State of the resource group propagation. */
export type ResourceGroupState =
  | "CREATING"
  | "CREATE_COMPLETE"
  | "CREATE_FAILED"
  | "UPDATING"
  | "UPDATE_COMPLETE"
  | "UPDATE_FAILED";

/** Top-level application abstraction. */
export interface Application {
  id?: string;
  arn?: string;
  name?: string;
  description?: string;
  creationTime?: string;
  lastUpdateTime?: string;
  tags?: Tags;
}

/** Short form of an application. */
export interface ApplicationSummary {
  id?: string;
  arn?: string;
  name?: string;
  description?: string;
  creationTime?: string;
  lastUpdateTime?: string;
}

/** Attribute group holding machine-readable application metadata. */
export interface AttributeGroup {
  id?: string;
  arn?: string;
  name?: string;
  description?: string;
  creationTime?: string;
  lastUpdateTime?: string;
  tags?: Tags;
}

/** Short form of an attribute group. */
export interface AttributeGroupSummary {
  id?: string;
  arn?: string;
  name?: string;
  description?: string;
  creationTime?: string;
  lastUpdateTime?: string;
  createdBy?: string;
}

/** Details of one attribute group associated with an application. */
export interface AttributeGroupDetails {
  id?: string;
  arn?: string;
  name?: string;
  createdBy?: string;
}

/** Resource group integration state. */
export interface ResourceGroup {
  state?: ResourceGroupState;
  arn?: string;
  errorMessage?: string;
}

/** Service integration information about a resource. */
export interface ResourceIntegrations {
  resourceGroup?: ResourceGroup;
}

/** A resource associated with an application. */
export interface ResourceInfo {
  name?: string;
  arn?: string;
  resourceType?: ResourceType;
  resourceDetails?: { tagValue?: TagValue };
}

/** Settings that apply to an account. */
export interface AppRegistryConfiguration {
  tagQueryConfiguration?: { tagKey?: string };
}

/** Query parameters shared by the paginated list operations. */
export interface ListQuery {
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface CreateApplicationRequest {
  name: string;
  description?: string;
  tags?: Tags;
  clientToken: string;
}

export interface CreateAttributeGroupRequest {
  name: string;
  description?: string;
  attributes: string;
  tags?: Tags;
  clientToken: string;
}

export interface UpdateApplicationRequest {
  name?: string;
  description?: string;
}

export interface UpdateAttributeGroupRequest {
  name?: string;
  description?: string;
  attributes?: string;
}

export interface PutConfigurationRequest {
  configuration: AppRegistryConfiguration;
}

export interface TagResourceRequest {
  tags: Tags;
}

export interface AssociateAttributeGroupResponse extends JsonObject {
  applicationArn?: string;
  attributeGroupArn?: string;
}

export interface DisassociateAttributeGroupResponse extends JsonObject {
  applicationArn?: string;
  attributeGroupArn?: string;
}

export interface AssociateResourceResponse extends JsonObject {
  applicationArn?: string;
  resourceArn?: string;
}

export interface DisassociateResourceResponse extends JsonObject {
  applicationArn?: string;
  resourceArn?: string;
}

export interface GetAssociatedResourceResponse extends JsonObject {
  resource?: ResourceInfo;
}

export interface CreateApplicationResponse extends JsonObject {
  application?: Application;
}

export interface UpdateApplicationResponse extends JsonObject {
  application?: Application;
}

export interface DeleteApplicationResponse extends JsonObject {
  application?: ApplicationSummary;
}

export interface GetApplicationResponse extends JsonObject {
  id?: string;
  arn?: string;
  name?: string;
  description?: string;
  creationTime?: string;
  lastUpdateTime?: string;
  associatedResourceCount?: number;
  tags?: Tags;
  integrations?: { resourceGroup?: ResourceGroup };
}

export interface ListApplicationsResponse extends JsonObject {
  applications?: ApplicationSummary[];
  nextToken?: NextToken;
}

export interface CreateAttributeGroupResponse extends JsonObject {
  attributeGroup?: AttributeGroup;
}

export interface UpdateAttributeGroupResponse extends JsonObject {
  attributeGroup?: AttributeGroup;
}

export interface DeleteAttributeGroupResponse extends JsonObject {
  attributeGroup?: AttributeGroupSummary;
}

export interface GetAttributeGroupResponse extends JsonObject {
  id?: string;
  arn?: string;
  name?: string;
  description?: string;
  attributes?: string;
  creationTime?: string;
  lastUpdateTime?: string;
  tags?: Tags;
  createdBy?: string;
}

export interface ListAttributeGroupsResponse extends JsonObject {
  attributeGroups?: AttributeGroupSummary[];
  nextToken?: NextToken;
}

export interface GetConfigurationResponse extends JsonObject {
  configuration?: AppRegistryConfiguration;
}

export interface ListAssociatedAttributeGroupsResponse extends JsonObject {
  attributeGroups?: string[];
  nextToken?: NextToken;
}

export interface ListAssociatedResourcesResponse extends JsonObject {
  resources?: ResourceInfo[];
  nextToken?: NextToken;
}

export interface ListAttributeGroupsForApplicationResponse extends JsonObject {
  attributeGroupsDetails?: AttributeGroupDetails[];
  nextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: Tags;
}

export interface SyncResourceResponse extends JsonObject {
  applicationArn?: string;
  resourceArn?: string;
  actionTaken?: SyncAction;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "PUT",
    path: "/applications/{application}/attribute-groups/{attributeGroup}",
    operationId: "AssociateAttributeGroup",
  },
  {
    method: "DELETE",
    path: "/applications/{application}/attribute-groups/{attributeGroup}",
    operationId: "DisassociateAttributeGroup",
  },
  {
    method: "PUT",
    path: "/applications/{application}/resources/{resourceType}/{resource}",
    operationId: "AssociateResource",
  },
  {
    method: "DELETE",
    path: "/applications/{application}/resources/{resourceType}/{resource}",
    operationId: "DisassociateResource",
  },
  {
    method: "GET",
    path: "/applications/{application}/resources/{resourceType}/{resource}",
    operationId: "GetAssociatedResource",
  },
  { method: "POST", path: "/applications", operationId: "CreateApplication" },
  { method: "GET", path: "/applications", operationId: "ListApplications" },
  { method: "POST", path: "/attribute-groups", operationId: "CreateAttributeGroup" },
  { method: "GET", path: "/attribute-groups", operationId: "ListAttributeGroups" },
  {
    method: "DELETE",
    path: "/applications/{application}",
    operationId: "DeleteApplication",
  },
  { method: "GET", path: "/applications/{application}", operationId: "GetApplication" },
  { method: "PATCH", path: "/applications/{application}", operationId: "UpdateApplication" },
  {
    method: "DELETE",
    path: "/attribute-groups/{attributeGroup}",
    operationId: "DeleteAttributeGroup",
  },
  {
    method: "GET",
    path: "/attribute-groups/{attributeGroup}",
    operationId: "GetAttributeGroup",
  },
  {
    method: "PATCH",
    path: "/attribute-groups/{attributeGroup}",
    operationId: "UpdateAttributeGroup",
  },
  { method: "GET", path: "/configuration", operationId: "GetConfiguration" },
  { method: "PUT", path: "/configuration", operationId: "PutConfiguration" },
  {
    method: "GET",
    path: "/applications/{application}/attribute-groups",
    operationId: "ListAssociatedAttributeGroups",
  },
  {
    method: "GET",
    path: "/applications/{application}/resources",
    operationId: "ListAssociatedResources",
  },
  {
    method: "GET",
    path: "/applications/{application}/attribute-group-details",
    operationId: "ListAttributeGroupsForApplication",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/sync/{resourceType}/{resource}",
    operationId: "SyncResource",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    assertPlainValue(parsed, "response body");
    return parsed;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(GUARD_PREFIX)) {
      throw error;
    }
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Delay before retry `attempt` (0-based): `Retry-After` seconds when the server
 * sent a positive one, otherwise linear backoff. Always capped by `maxDelayMs`,
 * and a hostile non-numeric or negative header falls back to the linear delay.
 */
export function backoffDelay(
  attempt: number,
  baseDelayMs: number,
  retryAfter: string | null,
  maxDelayMs = 2_000
): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  const delay =
    Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : baseDelayMs * (attempt + 1);
  return Math.min(delay, maxDelayMs);
}

/**
 * Client for the AWS Service Catalog AppRegistry API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AppRegistryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxRetryDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppRegistryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://servicecatalog-appregistry.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (config.authorization !== undefined) {
      const auth = safeHeader("Authorization", config.authorization);
      headers[auth.name] = auth.value;
    }
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      const safe = safeHeader(name, value);
      headers[safe.name] = safe.value;
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? 2_000;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Every credential this client knows about, for output redaction. */
  private secrets(options?: RequestOptions): string[] {
    const found: string[] = [];
    const collect = (headers: Record<string, string> | undefined): void => {
      for (const [name, value] of Object.entries(headers ?? {})) {
        if (name.toLowerCase() === "authorization") {
          found.push(value.replace(/^Bearer\s+/i, ""));
        }
      }
    };
    collect(this.defaultHeaders);
    collect(options?.headers);
    return found;
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : encodeJsonBody(body);
    const extraHeaders = Object.entries(options?.headers ?? {}).map(([name, value]) =>
      safeHeader(name, value)
    );
    const secrets = this.secrets(options);
    const external = options?.signal ?? this.signal;
    let lastError: unknown = new Error(`request failed for ${operationId}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        const aborted = new Error(`request aborted for ${operationId}`);
        aborted.name = "AbortError";
        throw aborted;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const header of extraHeaders) {
          headers.set(header.name, header.value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(
            backoffDelay(attempt, 50, response.headers.get("Retry-After"), this.maxRetryDelayMs)
          );
          continue;
        }
        throw new AppRegistryApiError(
          redact(`HTTP ${response.status} for ${operationId}`, secrets),
          response.status,
          redactDeep(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof AppRegistryApiError) {
          throw error;
        }
        const kind = abortKind(error, external);
        const safe = new Error(
          redact(error instanceof Error ? error.message : "request failed", secrets)
        );
        if (kind !== "none") {
          safe.name = "AbortError";
        }
        lastError = safe;
        if (kind === "external" || attempt >= this.maxRetries) {
          throw safe;
        }
        await sleep(backoffDelay(attempt, 50, null, this.maxRetryDelayMs));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Associates an attribute group with an application. */
  associateAttributeGroup(
    params: { application: string; attributeGroup: string },
    options?: RequestOptions
  ): Promise<AssociateAttributeGroupResponse> {
    const path = fillPath("/applications/{application}/attribute-groups/{attributeGroup}", {
      application: params.application,
      attributeGroup: params.attributeGroup,
    });
    return this.request<AssociateAttributeGroupResponse>(
      "AssociateAttributeGroup",
      "PUT",
      path,
      undefined,
      options
    );
  }

  /** Removes an attribute group from an application. */
  disassociateAttributeGroup(
    params: { application: string; attributeGroup: string },
    options?: RequestOptions
  ): Promise<DisassociateAttributeGroupResponse> {
    const path = fillPath("/applications/{application}/attribute-groups/{attributeGroup}", {
      application: params.application,
      attributeGroup: params.attributeGroup,
    });
    return this.request<DisassociateAttributeGroupResponse>(
      "DisassociateAttributeGroup",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Associates a resource with an application. */
  associateResource(
    params: { application: string; resourceType: ResourceType; resource: string },
    options?: RequestOptions
  ): Promise<AssociateResourceResponse> {
    const path = fillPath("/applications/{application}/resources/{resourceType}/{resource}", {
      application: params.application,
      resourceType: params.resourceType,
      resource: params.resource,
    });
    return this.request<AssociateResourceResponse>(
      "AssociateResource",
      "PUT",
      path,
      undefined,
      options
    );
  }

  /** Disassociates a resource from an application. */
  disassociateResource(
    params: { application: string; resourceType: ResourceType; resource: string },
    options?: RequestOptions
  ): Promise<DisassociateResourceResponse> {
    const path = fillPath("/applications/{application}/resources/{resourceType}/{resource}", {
      application: params.application,
      resourceType: params.resourceType,
      resource: params.resource,
    });
    return this.request<DisassociateResourceResponse>(
      "DisassociateResource",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Gets the resource associated with an application. */
  getAssociatedResource(
    params: { application: string; resourceType: ResourceType; resource: string },
    options?: RequestOptions
  ): Promise<GetAssociatedResourceResponse> {
    const path = fillPath("/applications/{application}/resources/{resourceType}/{resource}", {
      application: params.application,
      resourceType: params.resourceType,
      resource: params.resource,
    });
    return this.request<GetAssociatedResourceResponse>(
      "GetAssociatedResource",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Creates a new application. */
  createApplication(
    body: CreateApplicationRequest,
    options?: RequestOptions
  ): Promise<CreateApplicationResponse> {
    return this.request<CreateApplicationResponse>(
      "CreateApplication",
      "POST",
      "/applications",
      { ...body },
      options
    );
  }

  /** Lists all applications, paginated. */
  listApplications(
    params: ListQuery = {},
    options?: RequestOptions
  ): Promise<ListApplicationsResponse> {
    const path = appendQuery("/applications", {
      nextToken: params.nextToken,
      maxResults: params.maxResults,
    });
    return this.request<ListApplicationsResponse>(
      "ListApplications",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Creates a new attribute group. */
  createAttributeGroup(
    body: CreateAttributeGroupRequest,
    options?: RequestOptions
  ): Promise<CreateAttributeGroupResponse> {
    return this.request<CreateAttributeGroupResponse>(
      "CreateAttributeGroup",
      "POST",
      "/attribute-groups",
      { ...body },
      options
    );
  }

  /** Lists all attribute groups, paginated. */
  listAttributeGroups(
    params: ListQuery = {},
    options?: RequestOptions
  ): Promise<ListAttributeGroupsResponse> {
    const path = appendQuery("/attribute-groups", {
      nextToken: params.nextToken,
      maxResults: params.maxResults,
    });
    return this.request<ListAttributeGroupsResponse>(
      "ListAttributeGroups",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Deletes an application by ID, name or ARN. */
  deleteApplication(
    params: { application: string },
    options?: RequestOptions
  ): Promise<DeleteApplicationResponse> {
    const path = fillPath("/applications/{application}", { application: params.application });
    return this.request<DeleteApplicationResponse>(
      "DeleteApplication",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Retrieves application metadata by ARN, ID or name. */
  getApplication(
    params: { application: string },
    options?: RequestOptions
  ): Promise<GetApplicationResponse> {
    const path = fillPath("/applications/{application}", { application: params.application });
    return this.request<GetApplicationResponse>(
      "GetApplication",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Updates an existing application. */
  updateApplication(
    params: { application: string },
    body: UpdateApplicationRequest,
    options?: RequestOptions
  ): Promise<UpdateApplicationResponse> {
    const path = fillPath("/applications/{application}", { application: params.application });
    return this.request<UpdateApplicationResponse>(
      "UpdateApplication",
      "PATCH",
      path,
      { ...body },
      options
    );
  }

  /** Deletes an attribute group by ID, name or ARN. */
  deleteAttributeGroup(
    params: { attributeGroup: string },
    options?: RequestOptions
  ): Promise<DeleteAttributeGroupResponse> {
    const path = fillPath("/attribute-groups/{attributeGroup}", {
      attributeGroup: params.attributeGroup,
    });
    return this.request<DeleteAttributeGroupResponse>(
      "DeleteAttributeGroup",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Retrieves an attribute group by ARN, ID or name. */
  getAttributeGroup(
    params: { attributeGroup: string },
    options?: RequestOptions
  ): Promise<GetAttributeGroupResponse> {
    const path = fillPath("/attribute-groups/{attributeGroup}", {
      attributeGroup: params.attributeGroup,
    });
    return this.request<GetAttributeGroupResponse>(
      "GetAttributeGroup",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Updates an existing attribute group. */
  updateAttributeGroup(
    params: { attributeGroup: string },
    body: UpdateAttributeGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateAttributeGroupResponse> {
    const path = fillPath("/attribute-groups/{attributeGroup}", {
      attributeGroup: params.attributeGroup,
    });
    return this.request<UpdateAttributeGroupResponse>(
      "UpdateAttributeGroup",
      "PATCH",
      path,
      { ...body },
      options
    );
  }

  /** Retrieves the account TagKey configuration. */
  getConfiguration(options?: RequestOptions): Promise<GetConfigurationResponse> {
    return this.request<GetConfigurationResponse>(
      "GetConfiguration",
      "GET",
      "/configuration",
      undefined,
      options
    );
  }

  /** Associates a TagKey configuration with the account. */
  putConfiguration(
    body: PutConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PutConfiguration",
      "PUT",
      "/configuration",
      { ...body },
      options
    );
  }

  /** Lists attribute group IDs associated with an application. */
  listAssociatedAttributeGroups(
    params: { application: string } & ListQuery,
    options?: RequestOptions
  ): Promise<ListAssociatedAttributeGroupsResponse> {
    const path = appendQuery(
      fillPath("/applications/{application}/attribute-groups", {
        application: params.application,
      }),
      { nextToken: params.nextToken, maxResults: params.maxResults }
    );
    return this.request<ListAssociatedAttributeGroupsResponse>(
      "ListAssociatedAttributeGroups",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Lists resources associated with an application. */
  listAssociatedResources(
    params: { application: string } & ListQuery,
    options?: RequestOptions
  ): Promise<ListAssociatedResourcesResponse> {
    const path = appendQuery(
      fillPath("/applications/{application}/resources", { application: params.application }),
      { nextToken: params.nextToken, maxResults: params.maxResults }
    );
    return this.request<ListAssociatedResourcesResponse>(
      "ListAssociatedResources",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Lists attribute group details for an application. */
  listAttributeGroupsForApplication(
    params: { application: string } & ListQuery,
    options?: RequestOptions
  ): Promise<ListAttributeGroupsForApplicationResponse> {
    const path = appendQuery(
      fillPath("/applications/{application}/attribute-group-details", {
        application: params.application,
      }),
      { nextToken: params.nextToken, maxResults: params.maxResults }
    );
    return this.request<ListAttributeGroupsForApplicationResponse>(
      "ListAttributeGroupsForApplication",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Lists the tags on a resource. */
  listTagsForResource(
    params: { resourceArn: string },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    const path = fillPath("/tags/{resourceArn}", { resourceArn: params.resourceArn });
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Assigns one or more tags to a resource. */
  tagResource(
    params: { resourceArn: string; tags: Tags },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = fillPath("/tags/{resourceArn}", { resourceArn: params.resourceArn });
    return this.request<JsonObject>("TagResource", "POST", path, { tags: params.tags }, options);
  }

  /** Syncs a resource with current AppRegistry records. */
  syncResource(
    params: { resourceType: ResourceType; resource: string },
    options?: RequestOptions
  ): Promise<SyncResourceResponse> {
    const path = fillPath("/sync/{resourceType}/{resource}", {
      resourceType: params.resourceType,
      resource: params.resource,
    });
    return this.request<SyncResourceResponse>(
      "SyncResource",
      "POST",
      path,
      undefined,
      options
    );
  }

  /** Removes tags from a resource. */
  untagResource(
    params: { resourceArn: string; tagKeys: readonly string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/tags/{resourceArn}#tagKeys", { resourceArn: params.resourceArn }),
      { tagKeys: params.tagKeys }
    );
    return this.request<JsonObject>("UntagResource", "DELETE", path, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppRegistryClientConfig = {}): AppRegistryClient {
  return new AppRegistryClient(config);
}
