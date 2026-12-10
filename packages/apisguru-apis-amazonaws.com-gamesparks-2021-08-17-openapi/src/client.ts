/**
 * Zero-dependency TypeScript SDK for the AWS GameSparks API (2021-08-17).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every (method, path) pair of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-gamesparks-2021-08-17-openapi.json`
 * is covered by {@link SDK_ENDPOINTS} and one typed client method.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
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

/** Configuration for {@link GameSparksClient}. */
export interface GameSparksClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GameSparksApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GameSparksApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://gamesparks.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Path parameters shared by the game scoped operations. */
export interface GameScope {
  GameName: string;
}

/** Path parameters shared by the stage scoped operations. */
export interface StageScope extends GameScope {
  StageName: string;
}

/** Path parameters shared by the snapshot scoped operations. */
export interface SnapshotScope extends GameScope {
  SnapshotId: string;
}

/** Path parameters of the player runtime operations. */
export interface PlayerScope extends StageScope {
  PlayerId: string;
}

/** Pagination parameters supported by the list operations. */
export interface Page {
  MaxResults?: number;
  NextToken?: string;
}

/** Details about a game. */
export interface GameDetails {
  Arn?: string;
  Created?: string;
  Description?: string;
  EnableTerminationProtection?: boolean;
  LastUpdated?: string;
  Name?: string;
  State?: "ACTIVE" | "DELETING";
  Tags?: Record<string, string>;
}

/** Summary of the properties of a game. */
export interface GameSummary {
  Description?: string;
  Name?: string;
  State?: "ACTIVE" | "DELETING";
  Tags?: Record<string, string>;
}

/** Details about a stage. */
export interface StageDetails {
  Arn?: string;
  Created?: string;
  Description?: string;
  GameKey?: string;
  LastUpdated?: string;
  LogGroup?: string;
  Name?: string;
  Role?: string;
  State?: "ACTIVE" | "DELETING";
  Tags?: Record<string, string>;
}

/** Summary of the properties of a stage. */
export interface StageSummary {
  Description?: string;
  GameKey?: string;
  Name?: string;
  State?: "ACTIVE" | "DELETING";
  Tags?: Record<string, string>;
}

/** Properties that provide details of a snapshot. */
export interface SnapshotDetails {
  Created?: string;
  Description?: string;
  Id?: string;
  LastUpdated?: string;
  Sections?: Record<string, Section>;
}

/** Summary of the properties of a snapshot. */
export interface SnapshotSummary {
  Created?: string;
  Description?: string;
  Id?: string;
  LastUpdated?: string;
}

/** A configuration section of a game. */
export interface Section {
  Attributes?: Record<string, unknown>;
  Name?: string;
  Size?: number;
}

/** Details about the game configuration. */
export interface GameConfigurationDetails {
  Created?: string;
  LastUpdated?: string;
  Sections?: Record<string, Section>;
}

/** A single modification to a configuration section. */
export interface SectionModification {
  Operation: "ADD" | "REMOVE" | "REPLACE";
  Path: string;
  Section: string;
  Value?: Record<string, unknown>;
}

/** Details about an extension. */
export interface ExtensionDetails {
  Description?: string;
  Name?: string;
  Namespace?: string;
}

/** Details about an extension version. */
export interface ExtensionVersionDetails {
  Name?: string;
  Namespace?: string;
  Schema?: string;
  Version?: string;
}

/** Details about a generated code job. */
export interface GeneratedCodeJobDetails {
  Description?: string;
  ExpirationTime?: string;
  GeneratedCodeJobId?: string;
  S3Url?: string;
  Status?: "IN_PROGRESS" | "COMPLETED" | "FAILED" | "PENDING";
}

/** Properties that specify the code generator for a generated code job. */
export interface Generator {
  GameSdkVersion?: string;
  Language?: string;
  TargetPlatform?: string;
}

/** The result of a stage deployment. */
export interface DeploymentResult {
  Message?: string;
  ResultCode?: "SUCCESS" | "INVALID_ROLE_FAILURE" | "UNSPECIFIED_FAILURE";
}

/** Properties that provide details of a stage deployment. */
export interface StageDeploymentDetails {
  Created?: string;
  DeploymentAction?: "DEPLOY" | "UNDEPLOY";
  DeploymentId?: string;
  DeploymentResult?: DeploymentResult;
  DeploymentState?: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  LastUpdated?: string;
  SnapshotId?: string;
}

/** Details about a WebSocket connection. */
export interface Connection {
  Created?: string;
  Id?: string;
}

/** Request body of the game creation operation. */
export interface CreateGameRequest extends JsonObject {
  ClientToken?: string;
  Description?: string;
  GameName: string;
  Tags?: Record<string, string>;
}

/** Request body of the stage creation operation. */
export interface CreateStageRequest extends JsonObject {
  ClientToken?: string;
  Description?: string;
  Role: string;
  StageName: string;
  Tags?: Record<string, string>;
}

/** Request body of the snapshot creation operation. */
export interface CreateSnapshotRequest extends JsonObject {
  Description?: string;
}

/** Request body of the game update operation. */
export interface UpdateGameRequest extends JsonObject {
  Description?: string;
}

/** Request body of the stage update operation. */
export interface UpdateStageRequest extends JsonObject {
  Description?: string;
  Role?: string;
}

/** Request body of the snapshot update operation. */
export interface UpdateSnapshotRequest extends JsonObject {
  Description?: string;
}

/** Request body of the game configuration import operation. */
export interface ImportGameConfigurationRequest extends JsonObject {
  ImportSource: { File: string };
}

/** Request body of the game configuration update operation. */
export interface UpdateGameConfigurationRequest extends JsonObject {
  Modifications: SectionModification[];
}

/** Request body of the generated code job start operation. */
export interface StartGeneratedCodeJobRequest extends JsonObject {
  Generator: Generator;
}

/** Request body of the stage deployment start operation. */
export interface StartStageDeploymentRequest extends JsonObject {
  ClientToken?: string;
  SnapshotId: string;
}

/** Request body of the tag operation. */
export interface TagResourceRequest extends JsonObject {
  tags: Record<string, string>;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/game", operationId: "CreateGame" },
  { method: "GET", path: "/game", operationId: "ListGames" },
  { method: "POST", path: "/game/{GameName}/snapshot", operationId: "CreateSnapshot" },
  { method: "GET", path: "/game/{GameName}/snapshot", operationId: "ListSnapshots" },
  { method: "POST", path: "/game/{GameName}/stage", operationId: "CreateStage" },
  { method: "GET", path: "/game/{GameName}/stage", operationId: "ListStages" },
  { method: "DELETE", path: "/game/{GameName}", operationId: "DeleteGame" },
  { method: "GET", path: "/game/{GameName}", operationId: "GetGame" },
  { method: "PATCH", path: "/game/{GameName}", operationId: "UpdateGame" },
  { method: "DELETE", path: "/game/{GameName}/stage/{StageName}", operationId: "DeleteStage" },
  { method: "GET", path: "/game/{GameName}/stage/{StageName}", operationId: "GetStage" },
  { method: "PATCH", path: "/game/{GameName}/stage/{StageName}", operationId: "UpdateStage" },
  {
    method: "POST",
    path: "/runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/disconnect",
    operationId: "DisconnectPlayer",
  },
  {
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}/export",
    operationId: "ExportSnapshot",
  },
  { method: "GET", path: "/extension/{Namespace}/{Name}", operationId: "GetExtension" },
  {
    method: "GET",
    path: "/extension/{Namespace}/{Name}/version/{ExtensionVersion}",
    operationId: "GetExtensionVersion",
  },
  {
    method: "GET",
    path: "/game/{GameName}/configuration",
    operationId: "GetGameConfiguration",
  },
  {
    method: "PUT",
    path: "/game/{GameName}/configuration",
    operationId: "ImportGameConfiguration",
  },
  {
    method: "PATCH",
    path: "/game/{GameName}/configuration",
    operationId: "UpdateGameConfiguration",
  },
  {
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-job/{JobId}",
    operationId: "GetGeneratedCodeJob",
  },
  {
    method: "GET",
    path: "/runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/connection",
    operationId: "GetPlayerConnectionStatus",
  },
  {
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}",
    operationId: "GetSnapshot",
  },
  {
    method: "PATCH",
    path: "/game/{GameName}/snapshot/{SnapshotId}",
    operationId: "UpdateSnapshot",
  },
  {
    method: "GET",
    path: "/game/{GameName}/stage/{StageName}/deployment",
    operationId: "GetStageDeployment",
  },
  {
    method: "POST",
    path: "/game/{GameName}/stage/{StageName}/deployment",
    operationId: "StartStageDeployment",
  },
  {
    method: "GET",
    path: "/extension/{Namespace}/{Name}/version",
    operationId: "ListExtensionVersions",
  },
  { method: "GET", path: "/extension", operationId: "ListExtensions" },
  {
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-jobs",
    operationId: "ListGeneratedCodeJobs",
  },
  {
    method: "GET",
    path: "/game/{GameName}/stage/{StageName}/deployments",
    operationId: "ListStageDeployments",
  },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-job",
    operationId: "StartGeneratedCodeJob",
  },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

/** Union of the entries of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Operation ids known to this SDK. */
export type OperationId = SdkEndpoint["operationId"];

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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** The single request shape understood by the client transport. */
interface CallInit {
  method: string;
  path: string;
  pathParams?: object;
  query?: object;
  body?: JsonObject;
}

/**
 * Client for the AWS GameSparks API.
 *
 * Transport concerns (timeouts, abort signals, retries with exponential
 * backoff) live in one place so each endpoint method stays a thin typed
 * wrapper around {@link CallInit}.
 */
export class GameSparksClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GameSparksClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://gamesparks.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Expands path placeholders, appends query values and sends the request. */
  private async call<T>(operationId: string, init: CallInit, options?: RequestOptions): Promise<T> {
    const filled =
      init.pathParams === undefined ? init.path : fillPath(init.path, init.pathParams);
    const withQuery = appendQuery(filled, init.query ?? {});
    const url = this.buildUrl(withQuery);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: init.method,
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
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new GameSparksApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof GameSparksApiError) {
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

  /** Creates a new game with an empty configuration. */
  createGame(body: CreateGameRequest, options?: RequestOptions): Promise<{ Game?: GameDetails }> {
    return this.call("CreateGame", { method: "POST", path: "/game", body }, options);
  }

  /** Gets a paginated list of games. */
  listGames(
    query: Page = {},
    options?: RequestOptions
  ): Promise<{ Games?: GameSummary[]; NextToken?: string }> {
    return this.call("ListGames", { method: "GET", path: "/game", query }, options);
  }

  /** Creates a snapshot of the game configuration. */
  createSnapshot(
    params: GameScope,
    body: CreateSnapshotRequest = {},
    options?: RequestOptions
  ): Promise<{ Snapshot?: SnapshotDetails }> {
    return this.call(
      "CreateSnapshot",
      { method: "POST", path: "/game/{GameName}/snapshot", pathParams: params, body },
      options
    );
  }

  /** Gets a paginated list of snapshot summaries from the game. */
  listSnapshots(
    params: GameScope,
    query: Page = {},
    options?: RequestOptions
  ): Promise<{ NextToken?: string; Snapshots?: SnapshotSummary[] }> {
    return this.call(
      "ListSnapshots",
      { method: "GET", path: "/game/{GameName}/snapshot", pathParams: params, query },
      options
    );
  }

  /** Creates a new stage for stage-by-stage game development and deployment. */
  createStage(
    params: GameScope,
    body: CreateStageRequest,
    options?: RequestOptions
  ): Promise<{ Stage?: StageDetails }> {
    return this.call(
      "CreateStage",
      { method: "POST", path: "/game/{GameName}/stage", pathParams: params, body },
      options
    );
  }

  /** Gets a paginated list of stage summaries from the game. */
  listStages(
    params: GameScope,
    query: Page = {},
    options?: RequestOptions
  ): Promise<{ NextToken?: string; Stages?: StageSummary[] }> {
    return this.call(
      "ListStages",
      { method: "GET", path: "/game/{GameName}/stage", pathParams: params, query },
      options
    );
  }

  /** Deletes a game. */
  deleteGame(params: GameScope, options?: RequestOptions): Promise<JsonObject> {
    return this.call(
      "DeleteGame",
      { method: "DELETE", path: "/game/{GameName}", pathParams: params },
      options
    );
  }

  /** Gets details about a game. */
  getGame(params: GameScope, options?: RequestOptions): Promise<{ Game?: GameDetails }> {
    return this.call(
      "GetGame",
      { method: "GET", path: "/game/{GameName}", pathParams: params },
      options
    );
  }

  /** Updates details of the game. */
  updateGame(
    params: GameScope,
    body: UpdateGameRequest = {},
    options?: RequestOptions
  ): Promise<{ Game?: GameDetails }> {
    return this.call(
      "UpdateGame",
      { method: "PATCH", path: "/game/{GameName}", pathParams: params, body },
      options
    );
  }

  /** Deletes a stage from a game, along with the associated game runtime. */
  deleteStage(params: StageScope, options?: RequestOptions): Promise<JsonObject> {
    return this.call(
      "DeleteStage",
      { method: "DELETE", path: "/game/{GameName}/stage/{StageName}", pathParams: params },
      options
    );
  }

  /** Gets information about a stage. */
  getStage(params: StageScope, options?: RequestOptions): Promise<{ Stage?: StageDetails }> {
    return this.call(
      "GetStage",
      { method: "GET", path: "/game/{GameName}/stage/{StageName}", pathParams: params },
      options
    );
  }

  /** Updates the metadata of a stage. */
  updateStage(
    params: StageScope,
    body: UpdateStageRequest = {},
    options?: RequestOptions
  ): Promise<{ Stage?: StageDetails }> {
    return this.call(
      "UpdateStage",
      { method: "PATCH", path: "/game/{GameName}/stage/{StageName}", pathParams: params, body },
      options
    );
  }

  /** Disconnects a player from the game runtime. */
  disconnectPlayer(
    params: PlayerScope,
    options?: RequestOptions
  ): Promise<{ DisconnectFailures?: string[]; DisconnectSuccesses?: string[] }> {
    return this.call(
      "DisconnectPlayer",
      {
        method: "POST",
        path: "/runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/disconnect",
        pathParams: params,
      },
      options
    );
  }

  /** Exports a game configuration snapshot. */
  exportSnapshot(params: SnapshotScope, options?: RequestOptions): Promise<{ S3Url?: string }> {
    return this.call(
      "ExportSnapshot",
      { method: "GET", path: "/game/{GameName}/snapshot/{SnapshotId}/export", pathParams: params },
      options
    );
  }

  /** Gets details about a specified extension. */
  getExtension(
    params: { Namespace: string; Name: string },
    options?: RequestOptions
  ): Promise<{ Extension?: ExtensionDetails }> {
    return this.call(
      "GetExtension",
      { method: "GET", path: "/extension/{Namespace}/{Name}", pathParams: params },
      options
    );
  }

  /** Gets details about a specified extension version. */
  getExtensionVersion(
    params: { Namespace: string; Name: string; ExtensionVersion: string },
    options?: RequestOptions
  ): Promise<{ ExtensionVersion?: ExtensionVersionDetails }> {
    return this.call(
      "GetExtensionVersion",
      {
        method: "GET",
        path: "/extension/{Namespace}/{Name}/version/{ExtensionVersion}",
        pathParams: params,
      },
      options
    );
  }

  /** Gets the configuration of the game. */
  getGameConfiguration(
    params: GameScope,
    query: { Sections?: string[] } = {},
    options?: RequestOptions
  ): Promise<{ GameConfiguration?: GameConfigurationDetails }> {
    return this.call(
      "GetGameConfiguration",
      { method: "GET", path: "/game/{GameName}/configuration", pathParams: params, query },
      options
    );
  }

  /** Imports (replaces) the game configuration. */
  importGameConfiguration(
    params: GameScope,
    body: ImportGameConfigurationRequest,
    options?: RequestOptions
  ): Promise<{ GameConfiguration?: GameConfigurationDetails }> {
    return this.call(
      "ImportGameConfiguration",
      { method: "PUT", path: "/game/{GameName}/configuration", pathParams: params, body },
      options
    );
  }

  /** Updates one or more sections of the game configuration. */
  updateGameConfiguration(
    params: GameScope,
    body: UpdateGameConfigurationRequest,
    options?: RequestOptions
  ): Promise<{ GameConfiguration?: GameConfigurationDetails }> {
    return this.call(
      "UpdateGameConfiguration",
      { method: "PATCH", path: "/game/{GameName}/configuration", pathParams: params, body },
      options
    );
  }

  /** Gets details about a job that is generating code for a snapshot. */
  getGeneratedCodeJob(
    params: SnapshotScope & { JobId: string },
    options?: RequestOptions
  ): Promise<{ GeneratedCodeJob?: GeneratedCodeJobDetails }> {
    return this.call(
      "GetGeneratedCodeJob",
      {
        method: "GET",
        path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-job/{JobId}",
        pathParams: params,
      },
      options
    );
  }

  /** Gets the status of a player's connection to the game runtime. */
  getPlayerConnectionStatus(
    params: PlayerScope,
    options?: RequestOptions
  ): Promise<{ Connections?: Connection[] }> {
    return this.call(
      "GetPlayerConnectionStatus",
      {
        method: "GET",
        path: "/runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/connection",
        pathParams: params,
      },
      options
    );
  }

  /** Gets a copy of the game configuration in a snapshot. */
  getSnapshot(
    params: SnapshotScope,
    query: { Sections?: string[] } = {},
    options?: RequestOptions
  ): Promise<{ Snapshot?: SnapshotDetails }> {
    return this.call(
      "GetSnapshot",
      { method: "GET", path: "/game/{GameName}/snapshot/{SnapshotId}", pathParams: params, query },
      options
    );
  }

  /** Updates the metadata of a snapshot. */
  updateSnapshot(
    params: SnapshotScope,
    body: UpdateSnapshotRequest = {},
    options?: RequestOptions
  ): Promise<{ Snapshot?: SnapshotDetails }> {
    return this.call(
      "UpdateSnapshot",
      {
        method: "PATCH",
        path: "/game/{GameName}/snapshot/{SnapshotId}",
        pathParams: params,
        body,
      },
      options
    );
  }

  /** Gets information about a stage deployment. */
  getStageDeployment(
    params: StageScope,
    query: { DeploymentId?: string } = {},
    options?: RequestOptions
  ): Promise<{ StageDeployment?: StageDeploymentDetails }> {
    return this.call(
      "GetStageDeployment",
      {
        method: "GET",
        path: "/game/{GameName}/stage/{StageName}/deployment",
        pathParams: params,
        query,
      },
      options
    );
  }

  /** Deploys a snapshot to the stage and creates a new game runtime. */
  startStageDeployment(
    params: StageScope,
    body: StartStageDeploymentRequest,
    options?: RequestOptions
  ): Promise<{ StageDeployment?: StageDeploymentDetails }> {
    return this.call(
      "StartStageDeployment",
      {
        method: "POST",
        path: "/game/{GameName}/stage/{StageName}/deployment",
        pathParams: params,
        body,
      },
      options
    );
  }

  /** Gets a paginated list of available versions for the extension. */
  listExtensionVersions(
    params: { Namespace: string; Name: string },
    query: Page = {},
    options?: RequestOptions
  ): Promise<{ ExtensionVersions?: ExtensionVersionDetails[]; NextToken?: string }> {
    return this.call(
      "ListExtensionVersions",
      {
        method: "GET",
        path: "/extension/{Namespace}/{Name}/version",
        pathParams: params,
        query,
      },
      options
    );
  }

  /** Gets a paginated list of available extensions. */
  listExtensions(
    query: Page = {},
    options?: RequestOptions
  ): Promise<{ Extensions?: ExtensionDetails[]; NextToken?: string }> {
    return this.call("ListExtensions", { method: "GET", path: "/extension", query }, options);
  }

  /** Gets a paginated list of code generation jobs for a snapshot. */
  listGeneratedCodeJobs(
    params: SnapshotScope,
    query: Page = {},
    options?: RequestOptions
  ): Promise<{ GeneratedCodeJobs?: GeneratedCodeJobDetails[]; NextToken?: string }> {
    return this.call(
      "ListGeneratedCodeJobs",
      {
        method: "GET",
        path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-jobs",
        pathParams: params,
        query,
      },
      options
    );
  }

  /** Gets a paginated list of stage deployment summaries from the game. */
  listStageDeployments(
    params: StageScope,
    query: Page = {},
    options?: RequestOptions
  ): Promise<{ NextToken?: string; StageDeployments?: StageDeploymentDetails[] }> {
    return this.call(
      "ListStageDeployments",
      {
        method: "GET",
        path: "/game/{GameName}/stage/{StageName}/deployments",
        pathParams: params,
        query,
      },
      options
    );
  }

  /** Lists the tags associated with a GameSparks resource. */
  listTagsForResource(
    params: { ResourceArn: string },
    options?: RequestOptions
  ): Promise<{ tags?: Record<string, string> }> {
    return this.call(
      "ListTagsForResource",
      { method: "GET", path: "/tags/{ResourceArn}", pathParams: params },
      options
    );
  }

  /** Adds tags to a GameSparks resource. */
  tagResource(
    params: { ResourceArn: string },
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "TagResource",
      { method: "POST", path: "/tags/{ResourceArn}", pathParams: params, body },
      options
    );
  }

  /** Starts an asynchronous process that generates client code for a snapshot. */
  startGeneratedCodeJob(
    params: SnapshotScope,
    body: StartGeneratedCodeJobRequest,
    options?: RequestOptions
  ): Promise<{ GeneratedCodeJobId?: string }> {
    return this.call(
      "StartGeneratedCodeJob",
      {
        method: "POST",
        path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-job",
        pathParams: params,
        body,
      },
      options
    );
  }

  /** Removes tags from a GameSparks resource. */
  untagResource(
    params: { ResourceArn: string },
    query: { tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "UntagResource",
      {
        method: "DELETE",
        path: "/tags/{ResourceArn}",
        pathParams: params,
        query: { tagKeys: query.tagKeys },
      },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GameSparksClientConfig = {}): GameSparksClient {
  return new GameSparksClient(config);
}
