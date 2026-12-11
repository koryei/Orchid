/**
 * Zero-dependency TypeScript SDK for the Amazon GameLift API (2015-10-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation mirrors a `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi.json`:
 * Amazon GameLift speaks AWS JSON 1.1, so each operation is a `POST` to
 * `/#X-Amz-Target=GameLift.<Operation>` carrying the operation name in the
 * `X-Amz-Target` header and the request payload as a JSON body.
 */
import {
  OPERATIONS,
  TARGET_PREFIX,
  type JsonValue,
  type OperationInput,
  type OperationName,
} from "./operations";

export { OPERATIONS, TARGET_PREFIX } from "./operations";
export type { JsonValue, OperationInput, OperationInputMap, OperationName } from "./operations";

/** Free-form JSON object returned by the service. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: Record<string, unknown>;
  signal?: AbortSignal;
}

/** Configuration for {@link GameLiftClient}. */
export interface GameLiftClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GameLiftApiError extends Error {
  readonly status: number;
  readonly body: JsonValue | undefined;

  constructor(message: string, status: number, body: JsonValue | undefined) {
    super(message);
    this.name = "GameLiftApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default base URL for the Amazon GameLift API. */
export const DEFAULT_BASE_URL = `https://gamelift.${DEFAULT_REGION}.amazonaws.com`;
/** Header that selects the GameLift operation. */
export const TARGET_HEADER = "X-Amz-Target";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Returns the OpenAPI path of an operation, e.g. `/#X-Amz-Target=GameLift.CreateFleet`. */
export function operationPath(operationId: string): string {
  return `/#${TARGET_HEADER}=${TARGET_PREFIX}${operationId}`;
}

/** Every `(method, path)` pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

function parseBody(text: string): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

function toObject(value: JsonValue | undefined): JsonObject {
  if (value === undefined) {
    return {};
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value;
  }
  return { value };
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
  return baseDelayMs * (attempt + 1);
}

/** Client for the Amazon GameLift API. */
export class GameLiftClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GameLiftClientConfig = {}) {
    this.region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://gamelift.${this.region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "application/json",
      "Content-Type": "application/x-amz-json-1.1",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves the URL of an operation against the configured base URL. */
  buildUrl(operationId: string, query?: Record<string, unknown>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(
      `${base.origin}${base.pathname.replace(/\/+$/, "")}${operationPath(operationId)}`
    );
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request(
    operation: string,
    body: unknown,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(operation, options?.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set(TARGET_HEADER, `${TARGET_PREFIX}${operation}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method: "POST", headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return toObject(parsed);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new GameLiftApiError(`HTTP ${response.status} for ${operation}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof GameLiftApiError) {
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

  /** Calls any GameLift operation with a body typed from the OpenAPI spec. */
  call<K extends OperationName>(
    operation: K,
    body: OperationInput<K>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(operation, body, options);
  }

  /** Calls any GameLift operation with a body that was validated elsewhere. */
  send(operation: OperationName, body: unknown, options?: RequestOptions): Promise<JsonObject> {
    return this.request(operation, body, options);
  }

  /** Registers a player's acceptance or rejection of a proposed FlexMatch match. */
  acceptMatch(
    body: OperationInput<"AcceptMatch">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("AcceptMatch", body, options);
  }

  /** Creates an alias for a fleet. */
  createAlias(body: OperationInput<"CreateAlias">, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAlias", body, options);
  }

  /** Creates a new build resource for your game server binary files. */
  createBuild(body: OperationInput<"CreateBuild">, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateBuild", body, options);
  }

  /** Creates a fleet of Amazon EC2 instances to host your game servers. */
  createFleet(body: OperationInput<"CreateFleet">, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateFleet", body, options);
  }

  /** Creates a multiplayer game session for players in a fleet location. */
  createGameSession(
    body: OperationInput<"CreateGameSession">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateGameSession", body, options);
  }

  /** Creates a placement queue that processes requests for new game sessions. */
  createGameSessionQueue(
    body: OperationInput<"CreateGameSessionQueue">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateGameSessionQueue", body, options);
  }

  /** Defines a new matchmaking configuration for use with FlexMatch. */
  createMatchmakingConfiguration(
    body: OperationInput<"CreateMatchmakingConfiguration">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateMatchmakingConfiguration", body, options);
  }

  /** Reserves an open player slot in a game session for a player. */
  createPlayerSession(
    body: OperationInput<"CreatePlayerSession">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreatePlayerSession", body, options);
  }

  /** Deletes all resources and information related to a fleet. */
  deleteFleet(body: OperationInput<"DeleteFleet">, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteFleet", body, options);
  }

  /** Retrieves core fleet-wide properties for one or more fleets. */
  describeFleetAttributes(
    body: OperationInput<"DescribeFleetAttributes">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeFleetAttributes", body, options);
  }

  /** Retrieves a set of game sessions in a fleet location. */
  describeGameSessions(
    body: OperationInput<"DescribeGameSessions">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeGameSessions", body, options);
  }

  /** Retrieves a collection of fleet resources in a Region. */
  listFleets(body: OperationInput<"ListFleets">, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListFleets", body, options);
  }

  /** Retrieves all tags assigned to a GameLift resource. */
  listTagsForResource(
    body: OperationInput<"ListTagsForResource">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListTagsForResource", body, options);
  }

  /** Assigns a tag to a GameLift resource. */
  tagResource(body: OperationInput<"TagResource">, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  /** Removes a tag assigned to a GameLift resource. */
  untagResource(
    body: OperationInput<"UntagResource">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UntagResource", body, options);
  }

  /** Uses FlexMatch to create a game match for a group of players. */
  startMatchmaking(
    body: OperationInput<"StartMatchmaking">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("StartMatchmaking", body, options);
  }

  /** Updates the runtime configuration of a fleet. */
  updateRuntimeConfiguration(
    body: OperationInput<"UpdateRuntimeConfiguration">,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateRuntimeConfiguration", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GameLiftClientConfig = {}): GameLiftClient {
  return new GameLiftClient(config);
}
