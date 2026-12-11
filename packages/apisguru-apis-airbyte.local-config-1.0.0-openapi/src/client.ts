/**
 * Zero-dependency TypeScript SDK for the Airbyte Configuration API (1.0.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`, `btoa`.
 * No runtime npm dependencies.
 *
 * The API surface is table driven: every operation is one row in
 * `./endpoints/part-1` / `./endpoints/part-2` (`"<M> <path>|<operationId>"`),
 * and the typed client methods are installed on the prototype from that table.
 * That keeps 100% `(METHOD, path)` parity with
 * `specs/valid/apisguru-apis-airbyte.local-config-1.0.0-openapi.json` while
 * storing each path exactly once.
 *
 * Hardened against hostile input: origin escapes (SSRF), path traversal,
 * header injection, prototype-polluting or oversized bodies, credential
 * leakage in error messages, and concurrent auth-refresh stampedes.
 */
import { PART1 } from "./endpoints/part-1";
import { PART2 } from "./endpoints/part-2";
import type {
  ActorCatalogWithUpdatedAt,
  AttemptNormalizationStatusReadList,
  CheckConnectionRead,
  CheckOperationRead,
  CompleteOAuthResponse,
  ConnectionRead,
  ConnectionReadList,
  ConnectionState,
  DestinationDefinitionRead,
  DestinationDefinitionReadList,
  DestinationDefinitionSpecificationRead,
  DestinationRead,
  DestinationReadList,
  DiscoverCatalogResult,
  HealthCheckRead,
  InternalOperationResult,
  JobDebugInfoRead,
  JobInfoLightRead,
  JobInfoRead,
  JobOptionalRead,
  JobReadList,
  JsonObject,
  NotificationRead,
  OAuthConsentRead,
  OperationRead,
  OperationReadList,
  PrivateDestinationDefinitionRead,
  PrivateDestinationDefinitionReadList,
  PrivateSourceDefinitionRead,
  PrivateSourceDefinitionReadList,
  SourceDefinitionRead,
  SourceDefinitionReadList,
  SourceDefinitionSpecificationRead,
  SourceRead,
  SourceReadList,
  WebBackendCheckUpdatesRead,
  WebBackendConnectionRead,
  WebBackendConnectionReadList,
  WebBackendGeographiesListResult,
  WebBackendWorkspaceStateResult,
  WorkspaceRead,
  WorkspaceReadList,
} from "./types";
import {
  SecurityError,
  assertSafeHeader,
  assertSafePath,
  assertSafePayload,
  createSingleFlight,
  redactSecrets,
  redactUrl,
} from "./security";

export { SecurityError } from "./security";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link AirbyteClient}. */
export interface AirbyteClientOptions {
  /** API root, defaults to `http://localhost:8000/api`. */
  baseUrl?: string;
  /** Basic-auth username (Airbyte OSS defaults to `airbyte`). */
  username?: string;
  /** Basic-auth password (Airbyte OSS defaults to `password`). */
  password?: string;
  /** Static bearer token, used when no basic credentials are supplied. */
  token?: string;
  /**
   * Auth refresh hook, invoked at most once per request after a `401`.
   * Concurrent refreshes are collapsed into a single call. Return the new
   * `Authorization` header value, or `undefined` to keep the current one.
   */
  onUnauthorized?: () => Promise<string | undefined>;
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

/** Error thrown for any non-2xx response or transport failure. */
export class AirbyteApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AirbyteApiError";
    this.status = status;
    this.body = body;
  }
}

/** Upper bound applied to any server-provided `Retry-After` hint. */
const MAX_RETRY_AFTER_MS = 5000;
const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://localhost:8000/api";

/**
 * Joins the configured base URL with an API path, rejecting anything that
 * could escape the configured origin (SSRF / protocol smuggling) or walk up
 * the path with traversal segments.
 */
export function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  assertSafePath(path);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (!url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("Resolved URL escaped the configured base path");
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
  if (err instanceof AirbyteApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses a `Retry-After` header, which is either a delta in seconds or an
 * HTTP date, into a bounded millisecond delay. Returns `undefined` when the
 * header is absent or unparseable.
 */
function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    if (seconds < 0) {
      return undefined;
    }
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  const delta = date - Date.now();
  return delta > 0 ? Math.min(delta, MAX_RETRY_AFTER_MS) : 0;
}

/** Typed client for the Airbyte Configuration API. */
export class AirbyteClient {
  readonly baseUrl: string;
  private authorization?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly refreshAuthFn?: () => Promise<string | undefined>;
  private readonly refreshFlight: (task: () => Promise<string | undefined>) => Promise<string | undefined>;

  constructor(options: AirbyteClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.username !== undefined) {
      this.authorization = `Basic ${btoa(`${options.username}:${options.password ?? ""}`)}`;
    } else if (options.token !== undefined) {
      this.authorization = `Bearer ${options.token}`;
    }
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.refreshAuthFn = options.onUnauthorized;
    this.refreshFlight = createSingleFlight<string | undefined>();
  }

  /** Low-level transport with retries, timeouts, auth refresh and abort support. */
  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const url = buildUrl(this.baseUrl, path);
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      try {
        return await this.attempt<T>(method, url, body);
      } catch (err) {
        if (!refreshed && err instanceof AirbyteApiError && err.status === 401 && this.refreshAuthFn !== undefined) {
          refreshed = true;
          const next = await this.refreshFlight(this.refreshAuthFn);
          if (next !== undefined) {
            this.authorization = next;
          }
          continue;
        }
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AirbyteApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        attempt += 1;
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, body: unknown): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeader(key, value));
    }
    if (this.authorization !== undefined) {
      headers.set("Authorization", assertSafeHeader("Authorization", this.authorization));
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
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
      const error = new AirbyteApiError(
        redactSecrets(`HTTP ${response.status} for ${method} ${redactUrl(url)}`),
        response.status,
        parsed
      );
      if (RETRYABLE_STATUS.has(response.status)) {
        const hinted = parseRetryAfter(response.headers.get("Retry-After"));
        if (hinted !== undefined) {
          error.retryAfterMs = hinted;
        }
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Return type of every operation, keyed by `operationId`. Used to derive the
 * typed client surface; it is erased at runtime.
 */
interface Returns {
  saveStats: InternalOperationResult;
  saveSyncConfig: InternalOperationResult;
  setWorkflowInAttempt: InternalOperationResult;
  createConnection: ConnectionRead;
  deleteConnection: void;
  getConnection: ConnectionRead;
  listConnectionsForWorkspace: ConnectionReadList;
  listAllConnectionsForWorkspace: ConnectionReadList;
  resetConnection: JobInfoRead;
  searchConnections: ConnectionReadList;
  syncConnection: JobInfoRead;
  updateConnection: ConnectionRead;
  getDestinationDefinitionSpecification: DestinationDefinitionSpecificationRead;
  createCustomDestinationDefinition: DestinationDefinitionRead;
  deleteDestinationDefinition: void;
  getDestinationDefinition: DestinationDefinitionRead;
  getDestinationDefinitionForWorkspace: DestinationDefinitionRead;
  grantDestinationDefinitionToWorkspace: PrivateDestinationDefinitionRead;
  listDestinationDefinitions: DestinationDefinitionReadList;
  listDestinationDefinitionsForWorkspace: DestinationDefinitionReadList;
  listLatestDestinationDefinitions: DestinationDefinitionReadList;
  listPrivateDestinationDefinitions: PrivateDestinationDefinitionReadList;
  revokeDestinationDefinitionFromWorkspace: void;
  updateDestinationDefinition: DestinationDefinitionRead;
  completeDestinationOAuth: CompleteOAuthResponse;
  getDestinationOAuthConsent: OAuthConsentRead;
  setInstancewideDestinationOauthParams: void;
  checkConnectionToDestination: CheckConnectionRead;
  checkConnectionToDestinationForUpdate: CheckConnectionRead;
  cloneDestination: DestinationRead;
  createDestination: DestinationRead;
  deleteDestination: void;
  getDestination: DestinationRead;
  listDestinationsForWorkspace: DestinationReadList;
  searchDestinations: DestinationReadList;
  updateDestination: DestinationRead;
  getHealthCheck: HealthCheckRead;
  cancelJob: JobInfoRead;
  getJobInfo: JobInfoRead;
  getJobDebugInfo: JobDebugInfoRead;
  getLastReplicationJob: JobOptionalRead;
  getJobInfoLight: JobInfoLightRead;
  getAttemptNormalizationStatusesForJob: AttemptNormalizationStatusReadList;
  listJobsFor: JobReadList;
  getLogs: string;
  tryNotificationConfig: NotificationRead;
  getOpenApiSpec: string;
  checkOperation: CheckOperationRead;
  createOperation: OperationRead;
  deleteOperation: void;
  getOperation: OperationRead;
  listOperationsForConnection: OperationReadList;
  updateOperation: OperationRead;
  executeDestinationCheckConnection: CheckConnectionRead;
  executeSourceCheckConnection: CheckConnectionRead;
  executeSourceDiscoverSchema: JsonObject;
  getSourceDefinitionSpecification: SourceDefinitionSpecificationRead;
  createCustomSourceDefinition: SourceDefinitionRead;
  deleteSourceDefinition: void;
  getSourceDefinition: SourceDefinitionRead;
  getSourceDefinitionForWorkspace: SourceDefinitionRead;
  grantSourceDefinitionToWorkspace: PrivateSourceDefinitionRead;
  listSourceDefinitions: SourceDefinitionReadList;
  listSourceDefinitionsForWorkspace: SourceDefinitionReadList;
  listLatestSourceDefinitions: SourceDefinitionReadList;
  listPrivateSourceDefinitions: PrivateSourceDefinitionReadList;
  revokeSourceDefinitionFromWorkspace: void;
  updateSourceDefinition: SourceDefinitionRead;
  completeSourceOAuth: CompleteOAuthResponse;
  getSourceOAuthConsent: OAuthConsentRead;
  setInstancewideSourceOauthParams: void;
  checkConnectionToSource: CheckConnectionRead;
  checkConnectionToSourceForUpdate: CheckConnectionRead;
  cloneSource: SourceRead;
  createSource: SourceRead;
  deleteSource: void;
  discoverSchemaForSource: JsonObject;
  getSource: SourceRead;
  listSourcesForWorkspace: SourceReadList;
  getMostRecentSourceActorCatalog: ActorCatalogWithUpdatedAt;
  searchSources: SourceReadList;
  updateSource: SourceRead;
  writeDiscoverCatalogResult: DiscoverCatalogResult;
  createOrUpdateState: ConnectionState;
  getState: ConnectionState;
  webBackendCheckUpdates: WebBackendCheckUpdatesRead;
  webBackendCreateConnection: WebBackendConnectionRead;
  webBackendGetConnection: WebBackendConnectionRead;
  webBackendListConnectionsForWorkspace: WebBackendConnectionReadList;
  webBackendUpdateConnection: WebBackendConnectionRead;
  webBackendListGeographies: WebBackendGeographiesListResult;
  getStateType: string;
  webBackendGetWorkspaceState: WebBackendWorkspaceStateResult;
  createWorkspace: WorkspaceRead;
  deleteWorkspace: void;
  getWorkspace: WorkspaceRead;
  getWorkspaceByConnectionId: WorkspaceRead;
  getWorkspaceBySlug: WorkspaceRead;
  listWorkspaces: WorkspaceReadList;
  updateWorkspaceFeedback: void;
  updateWorkspace: WorkspaceRead;
  updateWorkspaceName: WorkspaceRead;
}

/**
 * One typed method per operation: the optional argument is the JSON request
 * body (`{ workspaceId }`, `{ id }`, ... as documented per endpoint).
 */
type ClientMethods = { [K in keyof Returns]: (body?: JsonObject) => Promise<Returns[K]> };

// The generated prototype methods are declared here so consumers keep full
// IntelliSense and strict typing even though they are installed at runtime.
export interface AirbyteClient extends ClientMethods {}

/** The endpoint table, one row per OpenAPI operation. */
const TABLE: readonly string[] = [...PART1, ...PART2];

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = TABLE.map((row) => {
  const sep = row.indexOf("|");
  return {
    method: row.charAt(0) === "P" ? "POST" : "GET",
    path: row.slice(2, sep),
    operationId: row.slice(sep + 1),
  };
});

for (const endpoint of SDK_ENDPOINTS) {
  Object.defineProperty(AirbyteClient.prototype, endpoint.operationId, {
    value: function (this: AirbyteClient, body?: unknown): Promise<unknown> {
      return this.request(endpoint.method, endpoint.path, body);
    },
    writable: true,
    configurable: true,
  });
}
