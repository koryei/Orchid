/**
 * Zero-dependency TypeScript SDK for the Airbyte Configuration API (1.0.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`, `btoa`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-airbyte.local-config-1.0.0-openapi.json`.
 *
 * Hardened against hostile input: origin escapes (SSRF), path traversal,
 * header injection, prototype-polluting or oversized bodies, credential
 * leakage in error messages, and concurrent auth-refresh stampedes.
 */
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

  private post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  // ---- attempt (internal worker API) --------------------------------------

  saveStats(body: JsonObject): Promise<InternalOperationResult> {
    return this.post("/v1/attempt/save_stats", body);
  }

  saveSyncConfig(body: JsonObject): Promise<InternalOperationResult> {
    return this.post("/v1/attempt/save_sync_config", body);
  }

  setWorkflowInAttempt(body: JsonObject): Promise<InternalOperationResult> {
    return this.post("/v1/attempt/set_workflow_in_attempt", body);
  }

  // ---- connections -------------------------------------------------------

  createConnection(body: JsonObject): Promise<ConnectionRead> {
    return this.post("/v1/connections/create", body);
  }

  deleteConnection(body: JsonObject): Promise<void> {
    return this.post("/v1/connections/delete", body);
  }

  getConnection(body: JsonObject): Promise<ConnectionRead> {
    return this.post("/v1/connections/get", body);
  }

  listConnectionsForWorkspace(body: JsonObject): Promise<ConnectionReadList> {
    return this.post("/v1/connections/list", body);
  }

  listAllConnectionsForWorkspace(body: JsonObject): Promise<ConnectionReadList> {
    return this.post("/v1/connections/list_all", body);
  }

  resetConnection(body: JsonObject): Promise<JobInfoRead> {
    return this.post("/v1/connections/reset", body);
  }

  searchConnections(body: JsonObject): Promise<ConnectionReadList> {
    return this.post("/v1/connections/search", body);
  }

  syncConnection(body: JsonObject): Promise<JobInfoRead> {
    return this.post("/v1/connections/sync", body);
  }

  updateConnection(body: JsonObject): Promise<ConnectionRead> {
    return this.post("/v1/connections/update", body);
  }

  // ---- destination definitions ------------------------------------------

  getDestinationDefinitionSpecification(body: JsonObject): Promise<DestinationDefinitionSpecificationRead> {
    return this.post("/v1/destination_definition_specifications/get", body);
  }

  createCustomDestinationDefinition(body: JsonObject = {}): Promise<DestinationDefinitionRead> {
    return this.post("/v1/destination_definitions/create_custom", body);
  }

  deleteDestinationDefinition(body: JsonObject): Promise<void> {
    return this.post("/v1/destination_definitions/delete", body);
  }

  getDestinationDefinition(body: JsonObject): Promise<DestinationDefinitionRead> {
    return this.post("/v1/destination_definitions/get", body);
  }

  getDestinationDefinitionForWorkspace(body: JsonObject): Promise<DestinationDefinitionRead> {
    return this.post("/v1/destination_definitions/get_for_workspace", body);
  }

  grantDestinationDefinitionToWorkspace(body: JsonObject): Promise<PrivateDestinationDefinitionRead> {
    return this.post("/v1/destination_definitions/grant_definition", body);
  }

  listDestinationDefinitions(): Promise<DestinationDefinitionReadList> {
    return this.post("/v1/destination_definitions/list");
  }

  listDestinationDefinitionsForWorkspace(body: JsonObject = {}): Promise<DestinationDefinitionReadList> {
    return this.post("/v1/destination_definitions/list_for_workspace", body);
  }

  listLatestDestinationDefinitions(): Promise<DestinationDefinitionReadList> {
    return this.post("/v1/destination_definitions/list_latest");
  }

  listPrivateDestinationDefinitions(body: JsonObject = {}): Promise<PrivateDestinationDefinitionReadList> {
    return this.post("/v1/destination_definitions/list_private", body);
  }

  revokeDestinationDefinitionFromWorkspace(body: JsonObject): Promise<void> {
    return this.post("/v1/destination_definitions/revoke_definition", body);
  }

  updateDestinationDefinition(body: JsonObject): Promise<DestinationDefinitionRead> {
    return this.post("/v1/destination_definitions/update", body);
  }

  // ---- destination OAuth -------------------------------------------------

  completeDestinationOAuth(body: JsonObject): Promise<CompleteOAuthResponse> {
    return this.post("/v1/destination_oauths/complete_oauth", body);
  }

  getDestinationOAuthConsent(body: JsonObject): Promise<OAuthConsentRead> {
    return this.post("/v1/destination_oauths/get_consent_url", body);
  }

  setInstancewideDestinationOauthParams(body: JsonObject): Promise<void> {
    return this.post("/v1/destination_oauths/oauth_params/create", body);
  }

  // ---- destinations ------------------------------------------------------

  checkConnectionToDestination(body: JsonObject): Promise<CheckConnectionRead> {
    return this.post("/v1/destinations/check_connection", body);
  }

  checkConnectionToDestinationForUpdate(body: JsonObject): Promise<CheckConnectionRead> {
    return this.post("/v1/destinations/check_connection_for_update", body);
  }

  cloneDestination(body: JsonObject): Promise<DestinationRead> {
    return this.post("/v1/destinations/clone", body);
  }

  createDestination(body: JsonObject): Promise<DestinationRead> {
    return this.post("/v1/destinations/create", body);
  }

  deleteDestination(body: JsonObject): Promise<void> {
    return this.post("/v1/destinations/delete", body);
  }

  getDestination(body: JsonObject): Promise<DestinationRead> {
    return this.post("/v1/destinations/get", body);
  }

  listDestinationsForWorkspace(body: JsonObject): Promise<DestinationReadList> {
    return this.post("/v1/destinations/list", body);
  }

  searchDestinations(body: JsonObject): Promise<DestinationReadList> {
    return this.post("/v1/destinations/search", body);
  }

  updateDestination(body: JsonObject): Promise<DestinationRead> {
    return this.post("/v1/destinations/update", body);
  }

  // ---- health ------------------------------------------------------------

  getHealthCheck(): Promise<HealthCheckRead> {
    return this.request("GET", "/v1/health");
  }

  // ---- jobs --------------------------------------------------------------

  cancelJob(body: JsonObject): Promise<JobInfoRead> {
    return this.post("/v1/jobs/cancel", body);
  }

  getJobInfo(body: JsonObject): Promise<JobInfoRead> {
    return this.post("/v1/jobs/get", body);
  }

  getJobDebugInfo(body: JsonObject): Promise<JobDebugInfoRead> {
    return this.post("/v1/jobs/get_debug_info", body);
  }

  getLastReplicationJob(body: JsonObject): Promise<JobOptionalRead> {
    return this.post("/v1/jobs/get_last_replication_job", body);
  }

  getJobInfoLight(body: JsonObject): Promise<JobInfoLightRead> {
    return this.post("/v1/jobs/get_light", body);
  }

  getAttemptNormalizationStatusesForJob(body: JsonObject = {}): Promise<AttemptNormalizationStatusReadList> {
    return this.post("/v1/jobs/get_normalization_status", body);
  }

  listJobsFor(body: JsonObject): Promise<JobReadList> {
    return this.post("/v1/jobs/list", body);
  }

  // ---- logs --------------------------------------------------------------

  getLogs(body: JsonObject): Promise<string> {
    return this.post("/v1/logs/get", body);
  }

  // ---- notifications -----------------------------------------------------

  tryNotificationConfig(body: JsonObject): Promise<NotificationRead> {
    return this.post("/v1/notifications/try", body);
  }

  // ---- openapi -----------------------------------------------------------

  getOpenApiSpec(): Promise<string> {
    return this.request("GET", "/v1/openapi");
  }

  // ---- operations --------------------------------------------------------

  checkOperation(body: JsonObject): Promise<CheckOperationRead> {
    return this.post("/v1/operations/check", body);
  }

  createOperation(body: JsonObject): Promise<OperationRead> {
    return this.post("/v1/operations/create", body);
  }

  deleteOperation(body: JsonObject): Promise<void> {
    return this.post("/v1/operations/delete", body);
  }

  getOperation(body: JsonObject): Promise<OperationRead> {
    return this.post("/v1/operations/get", body);
  }

  listOperationsForConnection(body: JsonObject): Promise<OperationReadList> {
    return this.post("/v1/operations/list", body);
  }

  updateOperation(body: JsonObject): Promise<OperationRead> {
    return this.post("/v1/operations/update", body);
  }

  // ---- scheduler ---------------------------------------------------------

  executeDestinationCheckConnection(body: JsonObject): Promise<CheckConnectionRead> {
    return this.post("/v1/scheduler/destinations/check_connection", body);
  }

  executeSourceCheckConnection(body: JsonObject): Promise<CheckConnectionRead> {
    return this.post("/v1/scheduler/sources/check_connection", body);
  }

  executeSourceDiscoverSchema(body: JsonObject): Promise<JsonObject> {
    return this.post("/v1/scheduler/sources/discover_schema", body);
  }

  // ---- source definitions ------------------------------------------------

  getSourceDefinitionSpecification(body: JsonObject): Promise<SourceDefinitionSpecificationRead> {
    return this.post("/v1/source_definition_specifications/get", body);
  }

  createCustomSourceDefinition(body: JsonObject = {}): Promise<SourceDefinitionRead> {
    return this.post("/v1/source_definitions/create_custom", body);
  }

  deleteSourceDefinition(body: JsonObject): Promise<void> {
    return this.post("/v1/source_definitions/delete", body);
  }

  getSourceDefinition(body: JsonObject): Promise<SourceDefinitionRead> {
    return this.post("/v1/source_definitions/get", body);
  }

  getSourceDefinitionForWorkspace(body: JsonObject): Promise<SourceDefinitionRead> {
    return this.post("/v1/source_definitions/get_for_workspace", body);
  }

  grantSourceDefinitionToWorkspace(body: JsonObject): Promise<PrivateSourceDefinitionRead> {
    return this.post("/v1/source_definitions/grant_definition", body);
  }

  listSourceDefinitions(): Promise<SourceDefinitionReadList> {
    return this.post("/v1/source_definitions/list");
  }

  listSourceDefinitionsForWorkspace(body: JsonObject = {}): Promise<SourceDefinitionReadList> {
    return this.post("/v1/source_definitions/list_for_workspace", body);
  }

  listLatestSourceDefinitions(): Promise<SourceDefinitionReadList> {
    return this.post("/v1/source_definitions/list_latest");
  }

  listPrivateSourceDefinitions(body: JsonObject = {}): Promise<PrivateSourceDefinitionReadList> {
    return this.post("/v1/source_definitions/list_private", body);
  }

  revokeSourceDefinitionFromWorkspace(body: JsonObject): Promise<void> {
    return this.post("/v1/source_definitions/revoke_definition", body);
  }

  updateSourceDefinition(body: JsonObject = {}): Promise<SourceDefinitionRead> {
    return this.post("/v1/source_definitions/update", body);
  }

  // ---- source OAuth ------------------------------------------------------

  completeSourceOAuth(body: JsonObject): Promise<CompleteOAuthResponse> {
    return this.post("/v1/source_oauths/complete_oauth", body);
  }

  getSourceOAuthConsent(body: JsonObject): Promise<OAuthConsentRead> {
    return this.post("/v1/source_oauths/get_consent_url", body);
  }

  setInstancewideSourceOauthParams(body: JsonObject): Promise<void> {
    return this.post("/v1/source_oauths/oauth_params/create", body);
  }

  // ---- sources -----------------------------------------------------------

  checkConnectionToSource(body: JsonObject): Promise<CheckConnectionRead> {
    return this.post("/v1/sources/check_connection", body);
  }

  checkConnectionToSourceForUpdate(body: JsonObject): Promise<CheckConnectionRead> {
    return this.post("/v1/sources/check_connection_for_update", body);
  }

  cloneSource(body: JsonObject): Promise<SourceRead> {
    return this.post("/v1/sources/clone", body);
  }

  createSource(body: JsonObject): Promise<SourceRead> {
    return this.post("/v1/sources/create", body);
  }

  deleteSource(body: JsonObject): Promise<void> {
    return this.post("/v1/sources/delete", body);
  }

  discoverSchemaForSource(body: JsonObject): Promise<JsonObject> {
    return this.post("/v1/sources/discover_schema", body);
  }

  getSource(body: JsonObject): Promise<SourceRead> {
    return this.post("/v1/sources/get", body);
  }

  listSourcesForWorkspace(body: JsonObject): Promise<SourceReadList> {
    return this.post("/v1/sources/list", body);
  }

  getMostRecentSourceActorCatalog(body: JsonObject): Promise<ActorCatalogWithUpdatedAt> {
    return this.post("/v1/sources/most_recent_source_actor_catalog", body);
  }

  searchSources(body: JsonObject): Promise<SourceReadList> {
    return this.post("/v1/sources/search", body);
  }

  updateSource(body: JsonObject): Promise<SourceRead> {
    return this.post("/v1/sources/update", body);
  }

  writeDiscoverCatalogResult(body: JsonObject): Promise<DiscoverCatalogResult> {
    return this.post("/v1/sources/write_discover_catalog_result", body);
  }

  // ---- state -------------------------------------------------------------

  createOrUpdateState(body: JsonObject): Promise<ConnectionState> {
    return this.post("/v1/state/create_or_update", body);
  }

  getState(body: JsonObject): Promise<ConnectionState> {
    return this.post("/v1/state/get", body);
  }

  // ---- web backend -------------------------------------------------------

  webBackendCheckUpdates(): Promise<WebBackendCheckUpdatesRead> {
    return this.post("/v1/web_backend/check_updates");
  }

  webBackendCreateConnection(body: JsonObject): Promise<WebBackendConnectionRead> {
    return this.post("/v1/web_backend/connections/create", body);
  }

  webBackendGetConnection(body: JsonObject): Promise<WebBackendConnectionRead> {
    return this.post("/v1/web_backend/connections/get", body);
  }

  webBackendListConnectionsForWorkspace(body: JsonObject): Promise<WebBackendConnectionReadList> {
    return this.post("/v1/web_backend/connections/list", body);
  }

  webBackendUpdateConnection(body: JsonObject): Promise<WebBackendConnectionRead> {
    return this.post("/v1/web_backend/connections/update", body);
  }

  webBackendListGeographies(): Promise<WebBackendGeographiesListResult> {
    return this.post("/v1/web_backend/geographies/list");
  }

  getStateType(body: JsonObject): Promise<string> {
    return this.post("/v1/web_backend/state/get_type", body);
  }

  webBackendGetWorkspaceState(body: JsonObject = {}): Promise<WebBackendWorkspaceStateResult> {
    return this.post("/v1/web_backend/workspace/state", body);
  }

  // ---- workspaces --------------------------------------------------------

  createWorkspace(body: JsonObject): Promise<WorkspaceRead> {
    return this.post("/v1/workspaces/create", body);
  }

  deleteWorkspace(body: JsonObject): Promise<void> {
    return this.post("/v1/workspaces/delete", body);
  }

  getWorkspace(body: JsonObject): Promise<WorkspaceRead> {
    return this.post("/v1/workspaces/get", body);
  }

  getWorkspaceByConnectionId(body: JsonObject): Promise<WorkspaceRead> {
    return this.post("/v1/workspaces/get_by_connection_id", body);
  }

  getWorkspaceBySlug(body: JsonObject): Promise<WorkspaceRead> {
    return this.post("/v1/workspaces/get_by_slug", body);
  }

  listWorkspaces(): Promise<WorkspaceReadList> {
    return this.post("/v1/workspaces/list");
  }

  updateWorkspaceFeedback(body: JsonObject): Promise<void> {
    return this.post("/v1/workspaces/tag_feedback_status_as_done", body);
  }

  updateWorkspace(body: JsonObject): Promise<WorkspaceRead> {
    return this.post("/v1/workspaces/update", body);
  }

  updateWorkspaceName(body: JsonObject): Promise<WorkspaceRead> {
    return this.post("/v1/workspaces/update_name", body);
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1/attempt/save_stats", operationId: "saveStats" },
  { method: "POST", path: "/v1/attempt/save_sync_config", operationId: "saveSyncConfig" },
  { method: "POST", path: "/v1/attempt/set_workflow_in_attempt", operationId: "setWorkflowInAttempt" },
  { method: "POST", path: "/v1/connections/create", operationId: "createConnection" },
  { method: "POST", path: "/v1/connections/delete", operationId: "deleteConnection" },
  { method: "POST", path: "/v1/connections/get", operationId: "getConnection" },
  { method: "POST", path: "/v1/connections/list", operationId: "listConnectionsForWorkspace" },
  { method: "POST", path: "/v1/connections/list_all", operationId: "listAllConnectionsForWorkspace" },
  { method: "POST", path: "/v1/connections/reset", operationId: "resetConnection" },
  { method: "POST", path: "/v1/connections/search", operationId: "searchConnections" },
  { method: "POST", path: "/v1/connections/sync", operationId: "syncConnection" },
  { method: "POST", path: "/v1/connections/update", operationId: "updateConnection" },
  {
    method: "POST",
    path: "/v1/destination_definition_specifications/get",
    operationId: "getDestinationDefinitionSpecification",
  },
  {
    method: "POST",
    path: "/v1/destination_definitions/create_custom",
    operationId: "createCustomDestinationDefinition",
  },
  { method: "POST", path: "/v1/destination_definitions/delete", operationId: "deleteDestinationDefinition" },
  { method: "POST", path: "/v1/destination_definitions/get", operationId: "getDestinationDefinition" },
  {
    method: "POST",
    path: "/v1/destination_definitions/get_for_workspace",
    operationId: "getDestinationDefinitionForWorkspace",
  },
  {
    method: "POST",
    path: "/v1/destination_definitions/grant_definition",
    operationId: "grantDestinationDefinitionToWorkspace",
  },
  { method: "POST", path: "/v1/destination_definitions/list", operationId: "listDestinationDefinitions" },
  {
    method: "POST",
    path: "/v1/destination_definitions/list_for_workspace",
    operationId: "listDestinationDefinitionsForWorkspace",
  },
  { method: "POST", path: "/v1/destination_definitions/list_latest", operationId: "listLatestDestinationDefinitions" },
  {
    method: "POST",
    path: "/v1/destination_definitions/list_private",
    operationId: "listPrivateDestinationDefinitions",
  },
  {
    method: "POST",
    path: "/v1/destination_definitions/revoke_definition",
    operationId: "revokeDestinationDefinitionFromWorkspace",
  },
  { method: "POST", path: "/v1/destination_definitions/update", operationId: "updateDestinationDefinition" },
  { method: "POST", path: "/v1/destination_oauths/complete_oauth", operationId: "completeDestinationOAuth" },
  { method: "POST", path: "/v1/destination_oauths/get_consent_url", operationId: "getDestinationOAuthConsent" },
  {
    method: "POST",
    path: "/v1/destination_oauths/oauth_params/create",
    operationId: "setInstancewideDestinationOauthParams",
  },
  { method: "POST", path: "/v1/destinations/check_connection", operationId: "checkConnectionToDestination" },
  {
    method: "POST",
    path: "/v1/destinations/check_connection_for_update",
    operationId: "checkConnectionToDestinationForUpdate",
  },
  { method: "POST", path: "/v1/destinations/clone", operationId: "cloneDestination" },
  { method: "POST", path: "/v1/destinations/create", operationId: "createDestination" },
  { method: "POST", path: "/v1/destinations/delete", operationId: "deleteDestination" },
  { method: "POST", path: "/v1/destinations/get", operationId: "getDestination" },
  { method: "POST", path: "/v1/destinations/list", operationId: "listDestinationsForWorkspace" },
  { method: "POST", path: "/v1/destinations/search", operationId: "searchDestinations" },
  { method: "POST", path: "/v1/destinations/update", operationId: "updateDestination" },
  { method: "GET", path: "/v1/health", operationId: "getHealthCheck" },
  { method: "POST", path: "/v1/jobs/cancel", operationId: "cancelJob" },
  { method: "POST", path: "/v1/jobs/get", operationId: "getJobInfo" },
  { method: "POST", path: "/v1/jobs/get_debug_info", operationId: "getJobDebugInfo" },
  { method: "POST", path: "/v1/jobs/get_last_replication_job", operationId: "getLastReplicationJob" },
  { method: "POST", path: "/v1/jobs/get_light", operationId: "getJobInfoLight" },
  {
    method: "POST",
    path: "/v1/jobs/get_normalization_status",
    operationId: "getAttemptNormalizationStatusesForJob",
  },
  { method: "POST", path: "/v1/jobs/list", operationId: "listJobsFor" },
  { method: "POST", path: "/v1/logs/get", operationId: "getLogs" },
  { method: "POST", path: "/v1/notifications/try", operationId: "tryNotificationConfig" },
  { method: "GET", path: "/v1/openapi", operationId: "getOpenApiSpec" },
  { method: "POST", path: "/v1/operations/check", operationId: "checkOperation" },
  { method: "POST", path: "/v1/operations/create", operationId: "createOperation" },
  { method: "POST", path: "/v1/operations/delete", operationId: "deleteOperation" },
  { method: "POST", path: "/v1/operations/get", operationId: "getOperation" },
  { method: "POST", path: "/v1/operations/list", operationId: "listOperationsForConnection" },
  { method: "POST", path: "/v1/operations/update", operationId: "updateOperation" },
  {
    method: "POST",
    path: "/v1/scheduler/destinations/check_connection",
    operationId: "executeDestinationCheckConnection",
  },
  { method: "POST", path: "/v1/scheduler/sources/check_connection", operationId: "executeSourceCheckConnection" },
  { method: "POST", path: "/v1/scheduler/sources/discover_schema", operationId: "executeSourceDiscoverSchema" },
  {
    method: "POST",
    path: "/v1/source_definition_specifications/get",
    operationId: "getSourceDefinitionSpecification",
  },
  { method: "POST", path: "/v1/source_definitions/create_custom", operationId: "createCustomSourceDefinition" },
  { method: "POST", path: "/v1/source_definitions/delete", operationId: "deleteSourceDefinition" },
  { method: "POST", path: "/v1/source_definitions/get", operationId: "getSourceDefinition" },
  { method: "POST", path: "/v1/source_definitions/get_for_workspace", operationId: "getSourceDefinitionForWorkspace" },
  { method: "POST", path: "/v1/source_definitions/grant_definition", operationId: "grantSourceDefinitionToWorkspace" },
  { method: "POST", path: "/v1/source_definitions/list", operationId: "listSourceDefinitions" },
  {
    method: "POST",
    path: "/v1/source_definitions/list_for_workspace",
    operationId: "listSourceDefinitionsForWorkspace",
  },
  { method: "POST", path: "/v1/source_definitions/list_latest", operationId: "listLatestSourceDefinitions" },
  { method: "POST", path: "/v1/source_definitions/list_private", operationId: "listPrivateSourceDefinitions" },
  {
    method: "POST",
    path: "/v1/source_definitions/revoke_definition",
    operationId: "revokeSourceDefinitionFromWorkspace",
  },
  { method: "POST", path: "/v1/source_definitions/update", operationId: "updateSourceDefinition" },
  { method: "POST", path: "/v1/source_oauths/complete_oauth", operationId: "completeSourceOAuth" },
  { method: "POST", path: "/v1/source_oauths/get_consent_url", operationId: "getSourceOAuthConsent" },
  { method: "POST", path: "/v1/source_oauths/oauth_params/create", operationId: "setInstancewideSourceOauthParams" },
  { method: "POST", path: "/v1/sources/check_connection", operationId: "checkConnectionToSource" },
  { method: "POST", path: "/v1/sources/check_connection_for_update", operationId: "checkConnectionToSourceForUpdate" },
  { method: "POST", path: "/v1/sources/clone", operationId: "cloneSource" },
  { method: "POST", path: "/v1/sources/create", operationId: "createSource" },
  { method: "POST", path: "/v1/sources/delete", operationId: "deleteSource" },
  { method: "POST", path: "/v1/sources/discover_schema", operationId: "discoverSchemaForSource" },
  { method: "POST", path: "/v1/sources/get", operationId: "getSource" },
  { method: "POST", path: "/v1/sources/list", operationId: "listSourcesForWorkspace" },
  {
    method: "POST",
    path: "/v1/sources/most_recent_source_actor_catalog",
    operationId: "getMostRecentSourceActorCatalog",
  },
  { method: "POST", path: "/v1/sources/search", operationId: "searchSources" },
  { method: "POST", path: "/v1/sources/update", operationId: "updateSource" },
  { method: "POST", path: "/v1/sources/write_discover_catalog_result", operationId: "writeDiscoverCatalogResult" },
  { method: "POST", path: "/v1/state/create_or_update", operationId: "createOrUpdateState" },
  { method: "POST", path: "/v1/state/get", operationId: "getState" },
  { method: "POST", path: "/v1/web_backend/check_updates", operationId: "webBackendCheckUpdates" },
  { method: "POST", path: "/v1/web_backend/connections/create", operationId: "webBackendCreateConnection" },
  { method: "POST", path: "/v1/web_backend/connections/get", operationId: "webBackendGetConnection" },
  { method: "POST", path: "/v1/web_backend/connections/list", operationId: "webBackendListConnectionsForWorkspace" },
  { method: "POST", path: "/v1/web_backend/connections/update", operationId: "webBackendUpdateConnection" },
  { method: "POST", path: "/v1/web_backend/geographies/list", operationId: "webBackendListGeographies" },
  { method: "POST", path: "/v1/web_backend/state/get_type", operationId: "getStateType" },
  { method: "POST", path: "/v1/web_backend/workspace/state", operationId: "webBackendGetWorkspaceState" },
  { method: "POST", path: "/v1/workspaces/create", operationId: "createWorkspace" },
  { method: "POST", path: "/v1/workspaces/delete", operationId: "deleteWorkspace" },
  { method: "POST", path: "/v1/workspaces/get", operationId: "getWorkspace" },
  { method: "POST", path: "/v1/workspaces/get_by_connection_id", operationId: "getWorkspaceByConnectionId" },
  { method: "POST", path: "/v1/workspaces/get_by_slug", operationId: "getWorkspaceBySlug" },
  { method: "POST", path: "/v1/workspaces/list", operationId: "listWorkspaces" },
  { method: "POST", path: "/v1/workspaces/tag_feedback_status_as_done", operationId: "updateWorkspaceFeedback" },
  { method: "POST", path: "/v1/workspaces/update", operationId: "updateWorkspace" },
  { method: "POST", path: "/v1/workspaces/update_name", operationId: "updateWorkspaceName" },
];
