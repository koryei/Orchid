/**
 * Zero-dependency TypeScript SDK for the AWS Clean Rooms Service API
 * (`cleanrooms`, version 2022-02-17).
 *
 * Built only on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. Every `(method, path)` pair declared by
 * `specs/valid/apisguru-apis-amazonaws.com-cleanrooms-2022-02-17-openapi.json`
 * is present in {@link SDK_ENDPOINTS} and backed by a typed method.
 *
 * Transport concerns (origin locking, query encoding, timeouts, abort
 * signals and retry with backoff) live in one place so each endpoint method
 * stays a thin wrapper around {@link CleanRoomsClient.invoke}.
 */

/** Loose JSON object shape used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Values accepted for a query string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/** Query string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Values substituted into `{name}` placeholders of a path template. */
export type PathParams = Record<string, string>;

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Options accepted by {@link CleanRoomsClient.invoke}. */
export interface InvokeOptions extends CallOptions {
  pathParams?: PathParams;
}

/** Configuration for {@link CleanRoomsClient}. */
export interface CleanRoomsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CleanRoomsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operation: string;

  constructor(message: string, status: number, body: unknown, operation: string) {
    super(message);
    this.name = "CleanRoomsApiError";
    this.status = status;
    this.body = body;
    this.operation = operation;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cleanrooms.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Analysis rule discriminator shared by several resources. */
export type AnalysisRuleType = "AGGREGATION" | "LIST" | "CUSTOM";
/** Query logging toggle. */
export type QueryLogStatus = "ENABLED" | "DISABLED";
/** Abilities granted to a collaboration member. */
export type MemberAbility = "CAN_QUERY" | "CAN_RECEIVE_RESULTS";
/** Status of a protected query. */
export type ProtectedQueryStatus =
  | "SUBMITTED"
  | "STARTED"
  | "CANCELLED"
  | "CANCELLING"
  | "FAILED"
  | "SUCCESS"
  | "TIMED_OUT";

/** Body of `BatchGetCollaborationAnalysisTemplate`. */
export interface BatchGetCollaborationAnalysisTemplateInput extends JsonObject {
  analysisTemplateArns: string[];
}

/** Body of `BatchGetSchema`. */
export interface BatchGetSchemaInput extends JsonObject {
  names: string[];
}

/** Body of `CreateAnalysisTemplate`. */
export interface CreateAnalysisTemplateInput extends JsonObject {
  name: string;
  format: "SQL";
  source: { text?: string };
  description?: string;
  tags?: Record<string, string>;
  analysisParameters?: Array<{ name: string; type: string; defaultValue?: string }>;
}

/** Body of `CreateCollaboration`. */
export interface CreateCollaborationInput extends JsonObject {
  members: Array<{ accountId: string; memberAbilities: MemberAbility[]; displayName: string }>;
  name: string;
  description: string;
  creatorMemberAbilities: MemberAbility[];
  creatorDisplayName: string;
  queryLogStatus: QueryLogStatus;
  dataEncryptionMetadata?: {
    allowCleartext: boolean;
    allowDuplicates: boolean;
    allowJoinsOnColumnsWithDifferentNames: boolean;
    preserveNulls: boolean;
  };
  tags?: Record<string, string>;
}

/** Body of `CreateConfiguredTable`. */
export interface CreateConfiguredTableInput extends JsonObject {
  name: string;
  tableReference: { glue?: { tableName: string; databaseName: string } };
  allowedColumns: string[];
  analysisMethod: "DIRECT_QUERY";
  description?: string;
  tags?: Record<string, string>;
}

/** Body of `CreateConfiguredTableAnalysisRule`. */
export interface CreateConfiguredTableAnalysisRuleInput extends JsonObject {
  analysisRuleType: AnalysisRuleType;
  analysisRulePolicy: JsonObject;
}

/** Body of `CreateConfiguredTableAssociation`. */
export interface CreateConfiguredTableAssociationInput extends JsonObject {
  name: string;
  configuredTableIdentifier: string;
  roleArn: string;
  description?: string;
  tags?: Record<string, string>;
}

/** Body of `CreateMembership`. */
export interface CreateMembershipInput extends JsonObject {
  collaborationIdentifier: string;
  queryLogStatus: QueryLogStatus;
  tags?: Record<string, string>;
}

/** Body of `StartProtectedQuery`. */
export interface StartProtectedQueryInput extends JsonObject {
  type: "SQL";
  sqlParameters: {
    queryString?: string;
    analysisTemplateArn?: string;
    parameters?: Record<string, string>;
  };
  resultConfiguration: {
    outputConfiguration: {
      s3?: { resultFormat: "CSV" | "PARQUET"; bucket: string; keyPrefix?: string };
    };
  };
}

/** Body of `TagResource`. */
export interface TagResourceInput extends JsonObject {
  tags: Record<string, string>;
}

/**
 * Every operation of the Clean Rooms API keyed by its `operationId`, with the
 * HTTP method and the path template from the OpenAPI document.
 */
const OPERATIONS = {
  BatchGetCollaborationAnalysisTemplate: ["POST", "/collaborations/{collaborationIdentifier}/batch-analysistemplates"],
  BatchGetSchema: ["POST", "/collaborations/{collaborationIdentifier}/batch-schema"],
  CreateAnalysisTemplate: ["POST", "/memberships/{membershipIdentifier}/analysistemplates"],
  ListAnalysisTemplates: ["GET", "/memberships/{membershipIdentifier}/analysistemplates"],
  CreateCollaboration: ["POST", "/collaborations"],
  ListCollaborations: ["GET", "/collaborations"],
  CreateConfiguredTable: ["POST", "/configuredTables"],
  ListConfiguredTables: ["GET", "/configuredTables"],
  CreateConfiguredTableAnalysisRule: ["POST", "/configuredTables/{configuredTableIdentifier}/analysisRule"],
  CreateConfiguredTableAssociation: ["POST", "/memberships/{membershipIdentifier}/configuredTableAssociations"],
  ListConfiguredTableAssociations: ["GET", "/memberships/{membershipIdentifier}/configuredTableAssociations"],
  CreateMembership: ["POST", "/memberships"],
  ListMemberships: ["GET", "/memberships"],
  DeleteAnalysisTemplate: ["DELETE", "/memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}"],
  GetAnalysisTemplate: ["GET", "/memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}"],
  UpdateAnalysisTemplate: ["PATCH", "/memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}"],
  DeleteCollaboration: ["DELETE", "/collaborations/{collaborationIdentifier}"],
  GetCollaboration: ["GET", "/collaborations/{collaborationIdentifier}"],
  UpdateCollaboration: ["PATCH", "/collaborations/{collaborationIdentifier}"],
  DeleteConfiguredTable: ["DELETE", "/configuredTables/{configuredTableIdentifier}"],
  GetConfiguredTable: ["GET", "/configuredTables/{configuredTableIdentifier}"],
  UpdateConfiguredTable: ["PATCH", "/configuredTables/{configuredTableIdentifier}"],
  DeleteConfiguredTableAnalysisRule: ["DELETE", "/configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}"],
  GetConfiguredTableAnalysisRule: ["GET", "/configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}"],
  UpdateConfiguredTableAnalysisRule: ["PATCH", "/configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}"],
  DeleteConfiguredTableAssociation: ["DELETE", "/memberships/{membershipIdentifier}/configuredTableAssociations/{configuredTableAssociationIdentifier}"],
  GetConfiguredTableAssociation: ["GET", "/memberships/{membershipIdentifier}/configuredTableAssociations/{configuredTableAssociationIdentifier}"],
  UpdateConfiguredTableAssociation: ["PATCH", "/memberships/{membershipIdentifier}/configuredTableAssociations/{configuredTableAssociationIdentifier}"],
  DeleteMember: ["DELETE", "/collaborations/{collaborationIdentifier}/member/{accountId}"],
  DeleteMembership: ["DELETE", "/memberships/{membershipIdentifier}"],
  GetMembership: ["GET", "/memberships/{membershipIdentifier}"],
  UpdateMembership: ["PATCH", "/memberships/{membershipIdentifier}"],
  GetCollaborationAnalysisTemplate: ["GET", "/collaborations/{collaborationIdentifier}/analysistemplates/{analysisTemplateArn}"],
  GetProtectedQuery: ["GET", "/memberships/{membershipIdentifier}/protectedQueries/{protectedQueryIdentifier}"],
  UpdateProtectedQuery: ["PATCH", "/memberships/{membershipIdentifier}/protectedQueries/{protectedQueryIdentifier}"],
  GetSchema: ["GET", "/collaborations/{collaborationIdentifier}/schemas/{name}"],
  GetSchemaAnalysisRule: ["GET", "/collaborations/{collaborationIdentifier}/schemas/{name}/analysisRule/{type}"],
  ListCollaborationAnalysisTemplates: ["GET", "/collaborations/{collaborationIdentifier}/analysistemplates"],
  ListMembers: ["GET", "/collaborations/{collaborationIdentifier}/members"],
  ListProtectedQueries: ["GET", "/memberships/{membershipIdentifier}/protectedQueries"],
  StartProtectedQuery: ["POST", "/memberships/{membershipIdentifier}/protectedQueries"],
  ListSchemas: ["GET", "/collaborations/{collaborationIdentifier}/schemas"],
  ListTagsForResource: ["GET", "/tags/{resourceArn}"],
  TagResource: ["POST", "/tags/{resourceArn}"],
  UntagResource: ["DELETE", "/tags/{resourceArn}#tagKeys"],
} as const;

/** Identifier of any operation exposed by this SDK. */
export type OperationId = keyof typeof OPERATIONS;

/** Every `(method, path)` pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPERATIONS).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Substitutes `{name}` placeholders, percent-encoding every value. */
export function buildPath(template: string, pathParams: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = pathParams[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Appends query parameters to `path`, keeping any `#fragment` at the end. */
export function withQuery(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl` while refusing protocol-relative, absolute
 * or backslash-smuggled paths that would escape the base origin (SSRF guard).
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

/**
 * Client for the AWS Clean Rooms Service API.
 *
 * ```ts
 * const client = new CleanRoomsClient({ region: "eu-west-1" });
 * const page = await client.listMemberships({ maxResults: 10 });
 * ```
 */
export class CleanRoomsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CleanRoomsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://cleanrooms.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** The normalized base URL requests are sent to. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Invokes an operation by id: fills path parameters, appends the query
   * string, serializes the JSON body and retries retryable failures.
   */
  async invoke<T = JsonObject>(operationId: OperationId, options: InvokeOptions = {}): Promise<T> {
    const entry = OPERATIONS[operationId] as readonly [string, string];
    const method = entry[0];
    const withParams = withQuery(buildPath(entry[1], options.pathParams), options.query);
    const url = this.buildUrl(withParams.replace(/#.*$/, ""));
    const external = options.signal ?? this.signal;
    const hasBody = options.body !== undefined && method !== "GET" && method !== "DELETE";
    const payload = hasBody ? JSON.stringify(options.body) : undefined;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `CleanRoomsService.${operationId}`);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new CleanRoomsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CleanRoomsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.backoffMs(attempt, null));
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

  private backoffMs(attempt: number, retryAfter: string | null): number {
    const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.retryBaseDelayMs * (attempt + 1);
  }

  /** Retrieves multiple analysis templates within a collaboration by ARN. */
  batchGetCollaborationAnalysisTemplate(
    collaborationIdentifier: string,
    body: BatchGetCollaborationAnalysisTemplateInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("BatchGetCollaborationAnalysisTemplate", {
      ...options,
      pathParams: { collaborationIdentifier },
      body,
    });
  }

  /** Retrieves multiple schemas by their identifiers. */
  batchGetSchema(
    collaborationIdentifier: string,
    body: BatchGetSchemaInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("BatchGetSchema", {
      ...options,
      pathParams: { collaborationIdentifier },
      body,
    });
  }

  /** Creates a new analysis template. */
  createAnalysisTemplate(
    membershipIdentifier: string,
    body: CreateAnalysisTemplateInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("CreateAnalysisTemplate", {
      ...options,
      pathParams: { membershipIdentifier },
      body,
    });
  }

  /** Lists analysis templates that the caller owns. */
  listAnalysisTemplates(
    membershipIdentifier: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("ListAnalysisTemplates", {
      ...options,
      pathParams: { membershipIdentifier },
      query,
    });
  }

  /** Creates a new collaboration. */
  createCollaboration(
    body: CreateCollaborationInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("CreateCollaboration", { ...options, body });
  }

  /** Lists collaborations the caller owns, is active in, or was invited to. */
  listCollaborations(query: QueryParams = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.invoke("ListCollaborations", { ...options, query });
  }

  /** Creates a new configured table resource. */
  createConfiguredTable(
    body: CreateConfiguredTableInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("CreateConfiguredTable", { ...options, body });
  }

  /** Lists configured tables. */
  listConfiguredTables(query: QueryParams = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.invoke("ListConfiguredTables", { ...options, query });
  }

  /** Creates a new analysis rule for a configured table. */
  createConfiguredTableAnalysisRule(
    configuredTableIdentifier: string,
    body: CreateConfiguredTableAnalysisRuleInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("CreateConfiguredTableAnalysisRule", {
      ...options,
      pathParams: { configuredTableIdentifier },
      body,
    });
  }

  /** Links a configured table to a collaboration through a membership. */
  createConfiguredTableAssociation(
    membershipIdentifier: string,
    body: CreateConfiguredTableAssociationInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("CreateConfiguredTableAssociation", {
      ...options,
      pathParams: { membershipIdentifier },
      body,
    });
  }

  /** Lists configured table associations for a membership. */
  listConfiguredTableAssociations(
    membershipIdentifier: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("ListConfiguredTableAssociations", {
      ...options,
      pathParams: { membershipIdentifier },
      query,
    });
  }

  /** Creates a membership for a collaboration and joins it. */
  createMembership(body: CreateMembershipInput, options: CallOptions = {}): Promise<JsonObject> {
    return this.invoke("CreateMembership", { ...options, body });
  }

  /** Lists all membership resources within the caller's account. */
  listMemberships(query: QueryParams = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.invoke("ListMemberships", { ...options, query });
  }

  /** Deletes an analysis template. */
  deleteAnalysisTemplate(
    membershipIdentifier: string,
    analysisTemplateIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteAnalysisTemplate", {
      ...options,
      pathParams: { membershipIdentifier, analysisTemplateIdentifier },
    });
  }

  /** Retrieves an analysis template. */
  getAnalysisTemplate(
    membershipIdentifier: string,
    analysisTemplateIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetAnalysisTemplate", {
      ...options,
      pathParams: { membershipIdentifier, analysisTemplateIdentifier },
    });
  }

  /** Updates the analysis template metadata. */
  updateAnalysisTemplate(
    membershipIdentifier: string,
    analysisTemplateIdentifier: string,
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UpdateAnalysisTemplate", {
      ...options,
      pathParams: { membershipIdentifier, analysisTemplateIdentifier },
      body,
    });
  }

  /** Deletes a collaboration. Only the collaboration owner may call this. */
  deleteCollaboration(
    collaborationIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteCollaboration", {
      ...options,
      pathParams: { collaborationIdentifier },
    });
  }

  /** Returns metadata about a collaboration. */
  getCollaboration(
    collaborationIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetCollaboration", {
      ...options,
      pathParams: { collaborationIdentifier },
    });
  }

  /** Updates collaboration metadata. Only the collaboration owner may call this. */
  updateCollaboration(
    collaborationIdentifier: string,
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UpdateCollaboration", {
      ...options,
      pathParams: { collaborationIdentifier },
      body,
    });
  }

  /** Deletes a configured table. */
  deleteConfiguredTable(
    configuredTableIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteConfiguredTable", {
      ...options,
      pathParams: { configuredTableIdentifier },
    });
  }

  /** Retrieves a configured table. */
  getConfiguredTable(
    configuredTableIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetConfiguredTable", {
      ...options,
      pathParams: { configuredTableIdentifier },
    });
  }

  /** Updates a configured table. */
  updateConfiguredTable(
    configuredTableIdentifier: string,
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UpdateConfiguredTable", {
      ...options,
      pathParams: { configuredTableIdentifier },
      body,
    });
  }

  /** Deletes a configured table analysis rule. */
  deleteConfiguredTableAnalysisRule(
    configuredTableIdentifier: string,
    analysisRuleType: AnalysisRuleType,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteConfiguredTableAnalysisRule", {
      ...options,
      pathParams: { configuredTableIdentifier, analysisRuleType },
    });
  }

  /** Retrieves a configured table analysis rule. */
  getConfiguredTableAnalysisRule(
    configuredTableIdentifier: string,
    analysisRuleType: AnalysisRuleType,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetConfiguredTableAnalysisRule", {
      ...options,
      pathParams: { configuredTableIdentifier, analysisRuleType },
    });
  }

  /** Updates a configured table analysis rule. */
  updateConfiguredTableAnalysisRule(
    configuredTableIdentifier: string,
    analysisRuleType: AnalysisRuleType,
    body: JsonObject,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UpdateConfiguredTableAnalysisRule", {
      ...options,
      pathParams: { configuredTableIdentifier, analysisRuleType },
      body,
    });
  }

  /** Deletes a configured table association. */
  deleteConfiguredTableAssociation(
    membershipIdentifier: string,
    configuredTableAssociationIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteConfiguredTableAssociation", {
      ...options,
      pathParams: { membershipIdentifier, configuredTableAssociationIdentifier },
    });
  }

  /** Retrieves a configured table association. */
  getConfiguredTableAssociation(
    membershipIdentifier: string,
    configuredTableAssociationIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetConfiguredTableAssociation", {
      ...options,
      pathParams: { membershipIdentifier, configuredTableAssociationIdentifier },
    });
  }

  /** Updates a configured table association. */
  updateConfiguredTableAssociation(
    membershipIdentifier: string,
    configuredTableAssociationIdentifier: string,
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UpdateConfiguredTableAssociation", {
      ...options,
      pathParams: { membershipIdentifier, configuredTableAssociationIdentifier },
      body,
    });
  }

  /** Removes a member from a collaboration. */
  deleteMember(
    collaborationIdentifier: string,
    accountId: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("DeleteMember", {
      ...options,
      pathParams: { collaborationIdentifier, accountId },
    });
  }

  /** Deletes a membership. All resources under it must be deleted first. */
  deleteMembership(membershipIdentifier: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.invoke("DeleteMembership", {
      ...options,
      pathParams: { membershipIdentifier },
    });
  }

  /** Retrieves a membership for an identifier. */
  getMembership(membershipIdentifier: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.invoke("GetMembership", {
      ...options,
      pathParams: { membershipIdentifier },
    });
  }

  /** Updates a membership. */
  updateMembership(
    membershipIdentifier: string,
    body: JsonObject = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UpdateMembership", {
      ...options,
      pathParams: { membershipIdentifier },
      body,
    });
  }

  /** Retrieves an analysis template within a collaboration. */
  getCollaborationAnalysisTemplate(
    collaborationIdentifier: string,
    analysisTemplateArn: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetCollaborationAnalysisTemplate", {
      ...options,
      pathParams: { collaborationIdentifier, analysisTemplateArn },
    });
  }

  /** Returns query processing metadata. */
  getProtectedQuery(
    membershipIdentifier: string,
    protectedQueryIdentifier: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetProtectedQuery", {
      ...options,
      pathParams: { membershipIdentifier, protectedQueryIdentifier },
    });
  }

  /** Updates the processing of a currently running query. */
  updateProtectedQuery(
    membershipIdentifier: string,
    protectedQueryIdentifier: string,
    body: JsonObject,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UpdateProtectedQuery", {
      ...options,
      pathParams: { membershipIdentifier, protectedQueryIdentifier },
      body,
    });
  }

  /** Retrieves the schema for a relation within a collaboration. */
  getSchema(
    collaborationIdentifier: string,
    name: string,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetSchema", {
      ...options,
      pathParams: { collaborationIdentifier, name },
    });
  }

  /** Retrieves a schema analysis rule. */
  getSchemaAnalysisRule(
    collaborationIdentifier: string,
    name: string,
    type: AnalysisRuleType,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("GetSchemaAnalysisRule", {
      ...options,
      pathParams: { collaborationIdentifier, name, type },
    });
  }

  /** Lists analysis templates within a collaboration. */
  listCollaborationAnalysisTemplates(
    collaborationIdentifier: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("ListCollaborationAnalysisTemplates", {
      ...options,
      pathParams: { collaborationIdentifier },
      query,
    });
  }

  /** Lists all members within a collaboration. */
  listMembers(
    collaborationIdentifier: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("ListMembers", {
      ...options,
      pathParams: { collaborationIdentifier },
      query,
    });
  }

  /** Lists protected queries, most recent first. */
  listProtectedQueries(
    membershipIdentifier: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("ListProtectedQueries", {
      ...options,
      pathParams: { membershipIdentifier },
      query,
    });
  }

  /** Creates and starts a protected query. */
  startProtectedQuery(
    membershipIdentifier: string,
    body: StartProtectedQueryInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("StartProtectedQuery", {
      ...options,
      pathParams: { membershipIdentifier },
      body,
    });
  }

  /** Lists the schemas for relations within a collaboration. */
  listSchemas(
    collaborationIdentifier: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("ListSchemas", {
      ...options,
      pathParams: { collaborationIdentifier },
      query,
    });
  }

  /** Lists all tags added to a resource. */
  listTagsForResource(resourceArn: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.invoke("ListTagsForResource", {
      ...options,
      pathParams: { resourceArn },
    });
  }

  /** Tags a resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceInput,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("TagResource", {
      ...options,
      pathParams: { resourceArn },
      body,
    });
  }

  /** Removes a tag or list of tags from a resource. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.invoke("UntagResource", {
      ...options,
      pathParams: { resourceArn },
      query: { tagKeys, ...options.query },
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CleanRoomsClientConfig = {}): CleanRoomsClient {
  return new CleanRoomsClient(config);
}
