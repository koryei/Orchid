/**
 * Zero-dependency TypeScript SDK for Amazon Connect Customer Profiles.
 *
 * Built purely on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. Every operation of the OpenAPI document is available
 * both as a named typed method and through the generic `request` dispatcher,
 * and is advertised in {@link SDK_ENDPOINTS}.
 */
import {
  OPERATIONS,
  OPERATIONS_BY_ID,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  operationFor,
  type EndpointSpec,
  type HttpMethod,
  type OperationId,
  type OperationSpec,
} from "./operations";

export {
  OPERATIONS,
  OPERATIONS_BY_ID,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  operationFor,
  type EndpointSpec,
  type HttpMethod,
  type OperationId,
  type OperationSpec,
};

/** Loose JSON object shape used for free-form request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Arguments of {@link CustomerProfilesClient.request}. */
export interface RequestArgs {
  operationId: OperationId;
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: JsonObject;
  options?: RequestOptions;
}

/** Configuration for {@link CustomerProfilesClient}. */
export interface CustomerProfilesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CustomerProfilesApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;
  readonly operationId: string;

  constructor(
    message: string,
    status: number,
    body: unknown,
    operationId: string,
    code?: string
  ) {
    super(message);
    this.name = "CustomerProfilesApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_SERVICE_NAME = "profile";
export const DEFAULT_BASE_URL = `https://${DEFAULT_SERVICE_NAME}.${DEFAULT_REGION}.amazonaws.com`;
export const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_MAX_RETRIES = 2;

/** Error code documented for each HTTP status of the OpenAPI responses. */
const STATUS_ERROR_CODES: Record<number, string> = {
  400: "BadRequestException",
  403: "AccessDeniedException",
  404: "ResourceNotFoundException",
  429: "ThrottlingException",
  480: "BadRequestException",
  481: "ResourceNotFoundException",
  482: "AccessDeniedException",
  483: "ThrottlingException",
  484: "InternalServerException",
  500: "InternalServerException",
};

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(status: number, body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["code", "Code", "__type", "name"]) {
      const raw = record[key];
      if (typeof raw === "string" && raw.length > 0) {
        const at = raw.indexOf("#");
        return at < 0 ? raw : raw.slice(at + 1);
      }
    }
  }
  return STATUS_ERROR_CODES[status];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * 2 ** attempt;
}

function encodeSegment(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Fills `{Param}` placeholders of a path template with encoded values.
 *
 * @throws Error when a placeholder has no value.
 */
export function fillPath(
  template: string,
  params: Record<string, string | number> = {}
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(value);
  });
}

/**
 * Appends `params` to `path` as a query string, keeping any existing fragment
 * intact. `undefined`, `null` and empty-string values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {}
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Path parameters filled into the template before the request is sent. */
export type PathParams = Record<string, string | number>;

/** Query parameters mirrored from the request inputs. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/**
 * Client for Amazon Connect Customer Profiles.
 *
 * Transport concerns (origin pinning, timeouts, abort signals and retry with
 * exponential backoff) live in `send`, so each endpoint method stays a thin,
 * typed wrapper over {@link CustomerProfilesClient.request}.
 */
export class CustomerProfilesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CustomerProfilesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://${DEFAULT_SERVICE_NAME}.${region}.amazonaws.com`)
      .replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.signal = config.signal;
  }

  /** The configured service origin, without a trailing slash. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Dispatches one operation of the OpenAPI document.
   *
   * @throws CustomerProfilesApiError for non-2xx responses.
   */
  request<T = JsonObject>(args: RequestArgs): Promise<T> {
    const operation = operationFor(args.operationId);
    const path = fillPath(operation.path, args.pathParams ?? {});
    const query: QueryParams = {};
    for (const name of operation.queryParams) {
      const value = args.query?.[name];
      if (value !== undefined) {
        query[name] = value;
      }
    }
    for (const name of operation.requiredQueryParams) {
      if (query[name] === undefined) {
        throw new Error(`Missing query parameter: ${name}`);
      }
    }
    if (operation.hasBody && args.body === undefined) {
      throw new Error(`Operation ${operation.operationId} requires a request body`);
    }
    return this.send<T>(
      operation,
      appendQuery(path, query),
      operation.hasBody ? args.body : undefined,
      args.options
    );
  }

  private async send<T>(
    operation: OperationSpec,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = {
          method: operation.method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CustomerProfilesApiError(
          `HTTP ${response.status} for ${operation.operationId}`,
          response.status,
          parsed,
          operation.operationId,
          errorCode(response.status, parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CustomerProfilesApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** AddProfileKey: associates a new key value with a profile. */
  addProfileKey(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "AddProfileKey", pathParams, body, options });
  }

  /** CreateCalculatedAttributeDefinition: creates a calculated attribute. */
  createCalculatedAttributeDefinition(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      operationId: "CreateCalculatedAttributeDefinition",
      pathParams,
      body,
      options,
    });
  }

  /** DeleteCalculatedAttributeDefinition: deletes a calculated attribute. */
  deleteCalculatedAttributeDefinition(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      operationId: "DeleteCalculatedAttributeDefinition",
      pathParams,
      options,
    });
  }

  /** GetCalculatedAttributeDefinition: reads a calculated attribute. */
  getCalculatedAttributeDefinition(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "GetCalculatedAttributeDefinition", pathParams, options });
  }

  /** UpdateCalculatedAttributeDefinition: updates a calculated attribute. */
  updateCalculatedAttributeDefinition(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      operationId: "UpdateCalculatedAttributeDefinition",
      pathParams,
      body,
      options,
    });
  }

  /** CreateDomain: creates a domain. */
  createDomain(pathParams: PathParams, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "CreateDomain", pathParams, body, options });
  }

  /** DeleteDomain: deletes a domain and all of its data. */
  deleteDomain(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "DeleteDomain", pathParams, options });
  }

  /** GetDomain: returns information about a domain. */
  getDomain(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "GetDomain", pathParams, options });
  }

  /** UpdateDomain: updates the properties of a domain. */
  updateDomain(pathParams: PathParams, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "UpdateDomain", pathParams, body, options });
  }

  /** CreateEventStream: creates an event stream. */
  createEventStream(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "CreateEventStream", pathParams, body, options });
  }

  /** DeleteEventStream: disables and deletes an event stream. */
  deleteEventStream(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "DeleteEventStream", pathParams, options });
  }

  /** GetEventStream: returns information about an event stream. */
  getEventStream(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "GetEventStream", pathParams, options });
  }

  /** CreateIntegrationWorkflow: creates an integration workflow. */
  createIntegrationWorkflow(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "CreateIntegrationWorkflow", pathParams, body, options });
  }

  /** CreateProfile: creates a standard profile. */
  createProfile(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "CreateProfile", pathParams, body, options });
  }

  /** UpdateProfile: updates the properties of a profile. */
  updateProfile(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "UpdateProfile", pathParams, body, options });
  }

  /** DeleteIntegration: removes an integration from a domain. */
  deleteIntegration(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "DeleteIntegration", pathParams, body, options });
  }

  /** DeleteProfile: deletes a profile and all its data. */
  deleteProfile(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "DeleteProfile", pathParams, body, options });
  }

  /** DeleteProfileKey: removes a searchable key from a profile. */
  deleteProfileKey(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "DeleteProfileKey", pathParams, body, options });
  }

  /** DeleteProfileObject: removes an object from a profile. */
  deleteProfileObject(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "DeleteProfileObject", pathParams, body, options });
  }

  /** DeleteProfileObjectType: removes an object type and its objects. */
  deleteProfileObjectType(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "DeleteProfileObjectType", pathParams, options });
  }

  /** GetProfileObjectType: returns an object type of a domain. */
  getProfileObjectType(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "GetProfileObjectType", pathParams, options });
  }

  /** PutProfileObjectType: defines a profile object type. */
  putProfileObjectType(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "PutProfileObjectType", pathParams, body, options });
  }

  /** DeleteWorkflow: deletes a workflow and its resources. */
  deleteWorkflow(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "DeleteWorkflow", pathParams, options });
  }

  /** GetWorkflow: returns details of a workflow. */
  getWorkflow(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "GetWorkflow", pathParams, options });
  }

  /** GetAutoMergingPreview: dry-runs the auto-merging settings. */
  getAutoMergingPreview(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "GetAutoMergingPreview", pathParams, body, options });
  }

  /** GetCalculatedAttributeForProfile: reads one calculated attribute value. */
  getCalculatedAttributeForProfile(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "GetCalculatedAttributeForProfile", pathParams, options });
  }

  /** GetIdentityResolutionJob: returns an identity resolution job. */
  getIdentityResolutionJob(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "GetIdentityResolutionJob", pathParams, options });
  }

  /** GetIntegration: returns an integration of a domain. */
  getIntegration(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "GetIntegration", pathParams, body, options });
  }

  /** ListIntegrations: lists the integrations of a domain. */
  listIntegrations(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListIntegrations", pathParams, query, options });
  }

  /** PutIntegration: adds an integration to a domain. */
  putIntegration(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "PutIntegration", pathParams, body, options });
  }

  /** GetMatches: returns potentially matching profiles. */
  getMatches(pathParams: PathParams, query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "GetMatches", pathParams, query, options });
  }

  /** GetSimilarProfiles: returns profiles of the same matching group. */
  getSimilarProfiles(
    pathParams: PathParams,
    body: JsonObject,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "GetSimilarProfiles", pathParams, body, query, options });
  }

  /** GetProfileObjectTypeTemplate: returns template information. */
  getProfileObjectTypeTemplate(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "GetProfileObjectTypeTemplate", pathParams, options });
  }

  /** GetWorkflowSteps: lists the steps of a workflow. */
  getWorkflowSteps(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "GetWorkflowSteps", pathParams, query, options });
  }

  /** ListAccountIntegrations: lists integrations of a URI. */
  listAccountIntegrations(
    body: JsonObject,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListAccountIntegrations", body, query, options });
  }

  /** ListCalculatedAttributeDefinitions: lists calculated attributes. */
  listCalculatedAttributeDefinitions(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      operationId: "ListCalculatedAttributeDefinitions",
      pathParams,
      query,
      options,
    });
  }

  /** ListCalculatedAttributesForProfile: lists a profile's calculated attributes. */
  listCalculatedAttributesForProfile(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      operationId: "ListCalculatedAttributesForProfile",
      pathParams,
      query,
      options,
    });
  }

  /** ListDomains: lists every domain of the account. */
  listDomains(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "ListDomains", query, options });
  }

  /** ListEventStreams: lists the event streams of a domain. */
  listEventStreams(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListEventStreams", pathParams, query, options });
  }

  /** ListIdentityResolutionJobs: lists identity resolution jobs. */
  listIdentityResolutionJobs(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListIdentityResolutionJobs", pathParams, query, options });
  }

  /** ListProfileObjectTypeTemplates: lists object type templates. */
  listProfileObjectTypeTemplates(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "ListProfileObjectTypeTemplates", query, options });
  }

  /** ListProfileObjectTypes: lists the object types of a domain. */
  listProfileObjectTypes(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListProfileObjectTypes", pathParams, query, options });
  }

  /** ListProfileObjects: lists objects of a profile. */
  listProfileObjects(
    pathParams: PathParams,
    body: JsonObject,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListProfileObjects", pathParams, body, query, options });
  }

  /** PutProfileObject: adds an object to a profile. */
  putProfileObject(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "PutProfileObject", pathParams, body, options });
  }

  /** ListRuleBasedMatches: lists match ids of a domain. */
  listRuleBasedMatches(
    pathParams: PathParams,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListRuleBasedMatches", pathParams, query, options });
  }

  /** ListTagsForResource: lists the tags of a resource. */
  listTagsForResource(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ operationId: "ListTagsForResource", pathParams, options });
  }

  /** TagResource: tags a resource. */
  tagResource(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "TagResource", pathParams, body, options });
  }

  /** ListWorkflows: lists the workflows of a domain. */
  listWorkflows(
    pathParams: PathParams,
    body: JsonObject,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "ListWorkflows", pathParams, body, query, options });
  }

  /** MergeProfiles: merges duplicate profiles into a main profile. */
  mergeProfiles(
    pathParams: PathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "MergeProfiles", pathParams, body, options });
  }

  /** SearchProfiles: searches profiles by one or more keys. */
  searchProfiles(
    pathParams: PathParams,
    body: JsonObject,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "SearchProfiles", pathParams, body, query, options });
  }

  /** UntagResource: removes tags from a resource. */
  untagResource(
    pathParams: PathParams,
    query: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({ operationId: "UntagResource", pathParams, query, options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: CustomerProfilesClientConfig = {}
): CustomerProfilesClient {
  return new CustomerProfilesClient(config);
}
