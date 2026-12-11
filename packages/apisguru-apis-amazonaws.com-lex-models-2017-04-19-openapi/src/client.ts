/**
 * Zero-dependency TypeScript SDK for the Amazon Lex Model Building Service,
 * API version 2017-04-19.
 *
 * Every operation is described by the OpenAPI document in
 * `specs/valid/apisguru-apis-amazonaws.com-lex-models-2017-04-19-openapi.json`.
 * Only Web Standards are used: fetch, URL, URLSearchParams, Headers and
 * AbortController.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted by a query string parameter. */
export type QueryValue = string | number | boolean | Array<string | number> | undefined;

/** Query string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  query?: QueryParams;
  body?: unknown;
}

/** Configuration for {@link LexClient}. */
export interface LexClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class LexApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "LexApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2017-04-19";
export const SERVICE_NAME = "lex-models";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://models.lex.${DEFAULT_REGION}.amazonaws.com`;

/**
 * Every (method, path) pair of the OpenAPI document, in document order.
 * Paths keep the literal templates, fragments and `$LATEST` segments used by
 * the specification so that the manifest is an exact mirror of the API.
 */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/bots/{name}/versions", operationId: "CreateBotVersion" },
  { method: "POST", path: "/intents/{name}/versions", operationId: "CreateIntentVersion" },
  { method: "POST", path: "/slottypes/{name}/versions", operationId: "CreateSlotTypeVersion" },
  { method: "DELETE", path: "/bots/{name}", operationId: "DeleteBot" },
  { method: "DELETE", path: "/bots/{botName}/aliases/{name}", operationId: "DeleteBotAlias" },
  { method: "GET", path: "/bots/{botName}/aliases/{name}", operationId: "GetBotAlias" },
  { method: "PUT", path: "/bots/{botName}/aliases/{name}", operationId: "PutBotAlias" },
  {
    method: "DELETE",
    path: "/bots/{botName}/aliases/{aliasName}/channels/{name}",
    operationId: "DeleteBotChannelAssociation",
  },
  {
    method: "GET",
    path: "/bots/{botName}/aliases/{aliasName}/channels/{name}",
    operationId: "GetBotChannelAssociation",
  },
  { method: "DELETE", path: "/bots/{name}/versions/{version}", operationId: "DeleteBotVersion" },
  { method: "DELETE", path: "/intents/{name}", operationId: "DeleteIntent" },
  {
    method: "DELETE",
    path: "/intents/{name}/versions/{version}",
    operationId: "DeleteIntentVersion",
  },
  { method: "GET", path: "/intents/{name}/versions/{version}", operationId: "GetIntent" },
  { method: "DELETE", path: "/slottypes/{name}", operationId: "DeleteSlotType" },
  {
    method: "DELETE",
    path: "/slottypes/{name}/version/{version}",
    operationId: "DeleteSlotTypeVersion",
  },
  {
    method: "DELETE",
    path: "/bots/{botName}/utterances/{userId}",
    operationId: "DeleteUtterances",
  },
  { method: "GET", path: "/bots/{name}/versions/{versionoralias}", operationId: "GetBot" },
  { method: "GET", path: "/bots/{botName}/aliases/", operationId: "GetBotAliases" },
  {
    method: "GET",
    path: "/bots/{botName}/aliases/{aliasName}/channels/",
    operationId: "GetBotChannelAssociations",
  },
  { method: "GET", path: "/bots/{name}/versions/", operationId: "GetBotVersions" },
  { method: "GET", path: "/bots/", operationId: "GetBots" },
  { method: "GET", path: "/builtins/intents/{signature}", operationId: "GetBuiltinIntent" },
  { method: "GET", path: "/builtins/intents/", operationId: "GetBuiltinIntents" },
  { method: "GET", path: "/builtins/slottypes/", operationId: "GetBuiltinSlotTypes" },
  {
    method: "GET",
    path: "/exports/#name&version&resourceType&exportType",
    operationId: "GetExport",
  },
  { method: "GET", path: "/imports/{importId}", operationId: "GetImport" },
  { method: "GET", path: "/intents/{name}/versions/", operationId: "GetIntentVersions" },
  { method: "GET", path: "/intents/", operationId: "GetIntents" },
  { method: "GET", path: "/migrations/{migrationId}", operationId: "GetMigration" },
  { method: "GET", path: "/migrations", operationId: "GetMigrations" },
  { method: "POST", path: "/migrations", operationId: "StartMigration" },
  { method: "GET", path: "/slottypes/{name}/versions/{version}", operationId: "GetSlotType" },
  { method: "GET", path: "/slottypes/{name}/versions/", operationId: "GetSlotTypeVersions" },
  { method: "GET", path: "/slottypes/", operationId: "GetSlotTypes" },
  {
    method: "GET",
    path: "/bots/{botname}/utterances#view=aggregation&bot_versions&status_type",
    operationId: "GetUtterancesView",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "PUT", path: "/bots/{name}/versions/$LATEST", operationId: "PutBot" },
  { method: "PUT", path: "/intents/{name}/versions/$LATEST", operationId: "PutIntent" },
  { method: "PUT", path: "/slottypes/{name}/versions/$LATEST", operationId: "PutSlotType" },
  { method: "POST", path: "/imports/", operationId: "StartImport" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Operation ids of the service, in document order. */
export const OPERATION_IDS: string[] = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);

const ENDPOINTS_BY_ID = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

const RETRYABLE_STATUS = new Set([429, 480, 481, 482, 483, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "LimitExceededException",
  "InternalFailureException",
  "ThrottlingException",
  "ServiceUnavailableException",
]);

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

function errorCode(parsed: unknown, status: number): string {
  if (parsed !== null && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"] ?? record["Code"] ?? record["message"];
    if (typeof raw === "string" && raw.length > 0) {
      const parts = raw.split("#");
      const tail = parts[parts.length - 1];
      return tail === undefined || tail.length === 0 ? raw : tail;
    }
  }
  return `HttpStatus${status}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return Math.min(25 * 2 ** attempt, 1000);
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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

/** Appends query parameters to `path`, repeating keys for array values. */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, String(item)]);
      }
    } else {
      entries.push([key, String(value)]);
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${qs}`;
}

/**
 * Encodes one path parameter. `$` stays literal because Amazon Lex uses
 * `$LATEST` as a literal version token in request paths such as
 * `/bots/{name}/versions/$LATEST`.
 */
export function encodePathValue(value: string): string {
  return encodeURIComponent(value).replace(/%24/g, "$");
}

/**
 * Fills `{placeholder}` segments of a path template. The part of the template
 * after `#` documents query parameters (for example
 * `/exports/#name&version&resourceType&exportType`) and is not part of the
 * request target, so it is dropped here and supplied through the query string.
 */
export function requestPath(
  template: string,
  pathParams: Record<string, string | number> = {},
  query: QueryParams = {}
): string {
  const filled = template.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}"`);
    }
    return encodePathValue(String(value));
  });
  const hashAt = filled.indexOf("#");
  const route = hashAt < 0 ? filled : filled.slice(0, hashAt);
  return appendQuery(route, query);
}

/**
 * Client for the Amazon Lex Model Building Service (2017-04-19).
 *
 * Origin locking, timeouts, abort signals and retry with exponential backoff
 * live in {@link LexClient.call} so each operation method stays a thin, typed
 * wrapper.
 */
export class LexClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LexClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://models.lex.${region}.amazonaws.com`).replace(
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
    this.signal = config.signal;
  }

  /** Resolves an operation path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Looks up the endpoint descriptor of an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const spec = ENDPOINTS_BY_ID.get(operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return spec;
  }

  /** Invokes any operation by its operation id. */
  async call<T = JsonObject>(
    operationId: string,
    pathParams: Record<string, string | number> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const spec = this.endpoint(operationId);
    const url = this.buildUrl(requestPath(spec.path, pathParams, options.query));
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = {
          method: spec.method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new LexApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LexApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Creates a new version of the bot based on the `$LATEST` version. */
  createBotVersion(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("CreateBotVersion", { name }, options);
  }

  /** Creates a new version of the intent based on the `$LATEST` version. */
  createIntentVersion(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("CreateIntentVersion", { name }, options);
  }

  /** Creates a new version of the slot type based on the `$LATEST` version. */
  createSlotTypeVersion(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("CreateSlotTypeVersion", { name }, options);
  }

  /** Deletes all versions of the bot, including the `$LATEST` version. */
  deleteBot(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DeleteBot", { name }, options);
  }

  /** Deletes an alias for the specified bot. */
  deleteBotAlias(
    botName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DeleteBotAlias", { botName, name }, options);
  }

  /** Returns information about an Amazon Lex bot alias. */
  getBotAlias(botName: string, name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetBotAlias", { botName, name }, options);
  }

  /** Creates or replaces an alias for the specified version of the bot. */
  putBotAlias(
    botName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("PutBotAlias", { botName, name }, options);
  }

  /** Deletes the association between an Amazon Lex bot and a messaging platform. */
  deleteBotChannelAssociation(
    botName: string,
    aliasName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DeleteBotChannelAssociation", { botName, aliasName, name }, options);
  }

  /** Returns information about the association between a bot and a messaging platform. */
  getBotChannelAssociation(
    botName: string,
    aliasName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GetBotChannelAssociation", { botName, aliasName, name }, options);
  }

  /** Deletes a specific version of a bot. */
  deleteBotVersion(
    name: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DeleteBotVersion", { name, version }, options);
  }

  /** Deletes all versions of the intent, including the `$LATEST` version. */
  deleteIntent(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DeleteIntent", { name }, options);
  }

  /** Deletes a specific version of an intent. */
  deleteIntentVersion(
    name: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DeleteIntentVersion", { name, version }, options);
  }

  /** Returns information about an intent, including its version. */
  getIntent(name: string, version: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetIntent", { name, version }, options);
  }

  /** Deletes all versions of the slot type, including the `$LATEST` version. */
  deleteSlotType(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DeleteSlotType", { name }, options);
  }

  /** Deletes a specific version of a slot type. */
  deleteSlotTypeVersion(
    name: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DeleteSlotTypeVersion", { name, version }, options);
  }

  /** Deletes stored utterances for a specific user. */
  deleteUtterances(
    botName: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("DeleteUtterances", { botName, userId }, options);
  }

  /** Returns metadata information for a specific bot version or alias. */
  getBot(
    name: string,
    versionoralias: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GetBot", { name, versionoralias }, options);
  }

  /** Returns a list of aliases for a specified Amazon Lex bot. */
  getBotAliases(botName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetBotAliases", { botName }, options);
  }

  /** Returns a list of all of the channels associated with the specified bot. */
  getBotChannelAssociations(
    botName: string,
    aliasName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GetBotChannelAssociations", { botName, aliasName }, options);
  }

  /** Gets information about all of the versions of a bot. */
  getBotVersions(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetBotVersions", { name }, options);
  }

  /** Returns information about all of your bots. */
  getBots(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetBots", {}, options);
  }

  /** Returns information about a built-in intent. */
  getBuiltinIntent(signature: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetBuiltinIntent", { signature }, options);
  }

  /** Gets a list of built-in intents that meet the specified criteria. */
  getBuiltinIntents(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetBuiltinIntents", {}, options);
  }

  /** Gets a list of built-in slot types that meet the specified criteria. */
  getBuiltinSlotTypes(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetBuiltinSlotTypes", {}, options);
  }

  /** Exports the contents of an Amazon Lex resource in a specified format. */
  getExport(
    params: {
      name: string;
      version: string;
      resourceType: string;
      exportType: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GetExport", {}, {
      ...options,
      query: { ...options.query, ...params },
    });
  }

  /** Gets information about an import job started with StartImport. */
  getImport(importId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetImport", { importId }, options);
  }

  /** Gets information about all of the versions of an intent. */
  getIntentVersions(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetIntentVersions", { name }, options);
  }

  /** Returns intent information for all intents or those matching a substring. */
  getIntents(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetIntents", {}, options);
  }

  /** Provides details about an ongoing or complete migration to Lex V2. */
  getMigration(migrationId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetMigration", { migrationId }, options);
  }

  /** Gets a list of migrations between Amazon Lex V1 and Amazon Lex V2. */
  getMigrations(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetMigrations", {}, options);
  }

  /** Starts migrating a bot from Amazon Lex V1 to Amazon Lex V2. */
  startMigration(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("StartMigration", {}, options);
  }

  /** Returns information about a specific version of a slot type. */
  getSlotType(name: string, version: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetSlotType", { name, version }, options);
  }

  /** Gets information about all versions of a slot type. */
  getSlotTypeVersions(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetSlotTypeVersions", { name }, options);
  }

  /** Returns slot type information for all slot types or those matching a substring. */
  getSlotTypes(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GetSlotTypes", {}, options);
  }

  /** Gets information about the utterances that users have made to your bot. */
  getUtterancesView(
    botname: string,
    params: { bot_versions: Array<string | number>; status_type: string; view: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GetUtterancesView", { botname }, {
      ...options,
      query: { ...options.query, ...params },
    });
  }

  /** Gets a list of tags associated with the specified resource. */
  listTagsForResource(resourceArn: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("ListTagsForResource", { resourceArn }, options);
  }

  /** Adds the specified tags to the specified resource. */
  tagResource(resourceArn: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("TagResource", { resourceArn }, options);
  }

  /** Creates an Amazon Lex bot or replaces an existing bot. */
  putBot(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PutBot", { name }, options);
  }

  /** Creates an intent or replaces an existing intent. */
  putIntent(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PutIntent", { name }, options);
  }

  /** Creates a custom slot type or replaces an existing custom slot type. */
  putSlotType(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PutSlotType", { name }, options);
  }

  /** Starts a job to import a resource to Amazon Lex. */
  startImport(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("StartImport", {}, options);
  }

  /** Removes tags from a bot, bot alias or bot channel. */
  untagResource(
    resourceArn: string,
    tagKeys: Array<string | number>,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("UntagResource", { resourceArn }, {
      ...options,
      query: { ...options.query, tagKeys },
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: LexClientConfig = {}): LexClient {
  return new LexClient(config);
}
