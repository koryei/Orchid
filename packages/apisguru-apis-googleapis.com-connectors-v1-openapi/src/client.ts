/**
 * Zero-dependency TypeScript SDK for the Google Connectors API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-connectors-v1-openapi.json`.
 */
import type {
  CancelOperationRequest,
  Connection,
  CustomConnector,
  CustomConnectorVersion,
  Empty,
  EndpointAttachment,
  EventSubscription,
  EventType,
  ListenEventRequest,
  ListenEventResponse,
  ListActionsResponse,
  ListConnectionsResponse,
  ListConnectorVersionsResponse,
  ListConnectorsResponse,
  ListCustomConnectorVersionsResponse,
  ListCustomConnectorsResponse,
  ListEndpointAttachmentsResponse,
  ListEntityTypesResponse,
  ListEventSubscriptionsResponse,
  ListEventTypesResponse,
  ListLocationsResponse,
  ListManagedZonesResponse,
  ListOperationsResponse,
  ListProvidersResponse,
  ListRuntimeActionSchemasResponse,
  ListRuntimeEntitySchemasResponse,
  ManagedZone,
  Operation,
  Policy,
  RefreshConnectionSchemaMetadataRequest,
  RepairEventingRequest,
  RetryEventSubscriptionRequest,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";
import {
  assertHeaderName,
  assertSafeBaseUrl,
  assertSafeJson,
  assertSafeQueryKey,
  encodePathValue,
  redactSecrets,
  redactUrl,
  rejectHeaderInjection,
} from "./security";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ConnectorsClient}. */
export interface ConnectorsClientOptions {
  /** API root, defaults to `https://connectors.googleapis.com/`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access-token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key sent as the `key` query parameter when no bearer token is set. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** A query value accepted by the transport. */
export type QueryValue = string | number | boolean | undefined;

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * Common Google API system query parameters accepted by every endpoint.
 * The index signature lets operation-specific parameters be intersected in.
 */
export interface SystemParameters {
  [param: string]: QueryValue;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ConnectorsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ConnectorsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://connectors.googleapis.com/";
const HTTP_METHOD = /^[A-Z]+$/;

/**
 * Resolves a templated path against the configured base URL. Path parameters
 * keep their resource-name slashes but every segment is percent-encoded and
 * traversal segments are rejected, so the resolved URL can never escape the
 * configured origin. Embedded credentials and non-http(s) schemes are refused.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      assertSafeQueryKey(key);
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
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
  if (err instanceof ConnectorsApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Connectors API v1. */
export class ConnectorsClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private refreshInFlight?: Promise<string | undefined>;

  constructor(options: ConnectorsClientOptions = {}) {
    assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * Resolves the bearer token. Concurrent callers share one in-flight
   * refresh so a rotated token is fetched exactly once (no refresh race).
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return undefined;
    }
    if (!this.refreshInFlight) {
      this.refreshInFlight = Promise.resolve()
        .then(() => this.getToken?.())
        .finally(() => {
          this.refreshInFlight = undefined;
        });
    }
    return this.refreshInFlight;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    if (!HTTP_METHOD.test(method)) {
      throw new Error(`Invalid HTTP method: ${method}`);
    }
    if (opts.body !== undefined) {
      assertSafeJson(opts.body);
    }
    const bearer = await this.resolveToken();
    const query: Record<string, QueryValue> = { ...opts.query };
    if (!bearer && this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts, bearer);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ConnectorsApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions, bearer: string | undefined): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertHeaderName(key), rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(assertHeaderName(key), rejectHeaderInjection(value));
      }
    }
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const safeUrl = redactUrl(url);
      const message = redactSecrets(`HTTP ${response.status} for ${method} ${safeUrl}`, [
        bearer,
        this.apiKey,
        this.token,
      ]);
      const error = new ConnectorsApiError(message, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- generic operations -------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a long-running operation. */
  deleteOperation(name: string, query: { force?: boolean } & SystemParameters = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}` - Gets a single event type. */
  getEventType(name: string, query: { view?: string } & SystemParameters = {}): Promise<EventType> {
    return this.request<EventType>("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v1/{name}` - Updates the parameters of a single managed zone. */
  patchManagedZone(
    name: string,
    body: ManagedZone,
    query: { updateMask?: string } & SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { pathParams: { name }, query, body });
  }

  /** `GET /v1/{name}/locations` - Lists supported locations. */
  listLocations(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", { pathParams: { name }, query });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest, query: SystemParameters = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, query, body });
  }

  /** `GET /v1/{name}:getAction` - Gets a runtime action schema. */
  getAction(name: string, query: { actionId?: string } & SystemParameters = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}:getAction", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}:getEntityType` - Gets a runtime entity type schema. */
  getEntityType(name: string, query: { entityId?: string } & SystemParameters = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}:getEntityType", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}:listActions` - Lists runtime action schemas. */
  listActions(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string; view?: string } & SystemParameters = {}
  ): Promise<ListActionsResponse> {
    return this.request<ListActionsResponse>("GET", "/v1/{name}:listActions", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}:listEntityTypes` - Lists runtime entity type schemas. */
  listEntityTypes(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string; view?: string } & SystemParameters = {}
  ): Promise<ListEntityTypesResponse> {
    return this.request<ListEntityTypesResponse>("GET", "/v1/{name}:listEntityTypes", { pathParams: { name }, query });
  }

  /** `POST /v1/{name}:refresh` - Refreshes the runtime schema of a connection. */
  refreshConnectionSchemaMetadata(
    name: string,
    body: RefreshConnectionSchemaMetadataRequest,
    query: SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:refresh", { pathParams: { name }, query, body });
  }

  /** `POST /v1/{name}:repairEventing` - Repairs eventing-related event subscriptions. */
  repairEventing(name: string, body: RepairEventingRequest, query: SystemParameters = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:repairEventing", { pathParams: { name }, query, body });
  }

  /** `POST /v1/{name}:retry` - Retries the registration of a subscription. */
  retryEventSubscription(
    name: string,
    body: RetryEventSubscriptionRequest,
    query: SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:retry", { pathParams: { name }, query, body });
  }

  // ---- connections --------------------------------------------------------

  /** `GET /v1/{parent}/connections` - Lists connections. */
  listConnections(
    parent: string,
    query: {
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    } & SystemParameters = {}
  ): Promise<ListConnectionsResponse> {
    return this.request<ListConnectionsResponse>("GET", "/v1/{parent}/connections", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/connections` - Creates a connection. */
  createConnection(
    parent: string,
    body: Connection,
    query: { connectionId?: string } & SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/connections", { pathParams: { parent }, query, body });
  }

  // ---- connectors ---------------------------------------------------------

  /** `GET /v1/{parent}/connectors` - Lists connectors. */
  listConnectors(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListConnectorsResponse> {
    return this.request<ListConnectorsResponse>("GET", "/v1/{parent}/connectors", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/versions` - Lists connector versions. */
  listConnectorVersions(
    parent: string,
    query: { pageSize?: number; pageToken?: string; view?: string } & SystemParameters = {}
  ): Promise<ListConnectorVersionsResponse> {
    return this.request<ListConnectorVersionsResponse>("GET", "/v1/{parent}/versions", {
      pathParams: { parent },
      query,
    });
  }

  /** `GET /v1/{parent}/providers` - Lists providers. */
  listProviders(
    parent: string,
    query: { pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListProvidersResponse> {
    return this.request<ListProvidersResponse>("GET", "/v1/{parent}/providers", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/eventtypes` - Lists event types of a connector version. */
  listEventTypes(
    parent: string,
    query: { pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListEventTypesResponse> {
    return this.request<ListEventTypesResponse>("GET", "/v1/{parent}/eventtypes", { pathParams: { parent }, query });
  }

  // ---- event subscriptions ------------------------------------------------

  /** `GET /v1/{parent}/eventSubscriptions` - Lists event subscriptions. */
  listEventSubscriptions(
    parent: string,
    query: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListEventSubscriptionsResponse> {
    return this.request<ListEventSubscriptionsResponse>("GET", "/v1/{parent}/eventSubscriptions", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/eventSubscriptions` - Creates an event subscription. */
  createEventSubscription(
    parent: string,
    body: EventSubscription,
    query: { eventSubscriptionId?: string } & SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/eventSubscriptions", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- managed zones ------------------------------------------------------

  /** `GET /v1/{parent}/managedZones` - Lists managed zones. */
  listManagedZones(
    parent: string,
    query: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListManagedZonesResponse> {
    return this.request<ListManagedZonesResponse>("GET", "/v1/{parent}/managedZones", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/managedZones` - Creates a managed zone. */
  createManagedZone(
    parent: string,
    body: ManagedZone,
    query: { managedZoneId?: string } & SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/managedZones", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- custom connectors --------------------------------------------------

  /** `GET /v1/{parent}/customConnectors` - Lists custom connectors. */
  listCustomConnectors(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListCustomConnectorsResponse> {
    return this.request<ListCustomConnectorsResponse>("GET", "/v1/{parent}/customConnectors", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/customConnectors` - Creates a custom connector. */
  createCustomConnector(
    parent: string,
    body: CustomConnector,
    query: { customConnectorId?: string } & SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/customConnectors", {
      pathParams: { parent },
      query,
      body,
    });
  }

  /** `GET /v1/{parent}/customConnectorVersions` - Lists custom connector versions. */
  listCustomConnectorVersions(
    parent: string,
    query: { pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListCustomConnectorVersionsResponse> {
    return this.request<ListCustomConnectorVersionsResponse>("GET", "/v1/{parent}/customConnectorVersions", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/customConnectorVersions` - Creates a custom connector version. */
  createCustomConnectorVersion(
    parent: string,
    body: CustomConnectorVersion,
    query: { customConnectorVersionId?: string } & SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/customConnectorVersions", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- endpoint attachments ----------------------------------------------

  /** `GET /v1/{parent}/endpointAttachments` - Lists endpoint attachments. */
  listEndpointAttachments(
    parent: string,
    query: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListEndpointAttachmentsResponse> {
    return this.request<ListEndpointAttachmentsResponse>("GET", "/v1/{parent}/endpointAttachments", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/endpointAttachments` - Creates an endpoint attachment. */
  createEndpointAttachment(
    parent: string,
    body: EndpointAttachment,
    query: { endpointAttachmentId?: string } & SystemParameters = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/endpointAttachments", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- runtime schemas ----------------------------------------------------

  /** `GET /v1/{parent}/runtimeActionSchemas` - Lists runtime action schemas. */
  listRuntimeActionSchemas(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListRuntimeActionSchemasResponse> {
    return this.request<ListRuntimeActionSchemasResponse>("GET", "/v1/{parent}/runtimeActionSchemas", {
      pathParams: { parent },
      query,
    });
  }

  /** `GET /v1/{parent}/runtimeEntitySchemas` - Lists runtime entity schemas. */
  listRuntimeEntitySchemas(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & SystemParameters = {}
  ): Promise<ListRuntimeEntitySchemasResponse> {
    return this.request<ListRuntimeEntitySchemasResponse>("GET", "/v1/{parent}/runtimeEntitySchemas", {
      pathParams: { parent },
      query,
    });
  }

  // ---- events -------------------------------------------------------------

  /** `POST /v1/{resourcePath}:listenEvent` - Listens to an event. */
  listenEvent(
    resourcePath: string,
    body: ListenEventRequest,
    query: SystemParameters = {}
  ): Promise<ListenEventResponse> {
    return this.request<ListenEventResponse>("POST", "/v1/{resourcePath}:listenEvent", {
      pathParams: { resourcePath },
      query,
      body,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the IAM policy for a resource. */
  getIamPolicy(
    resource: string,
    query: { "options.requestedPolicyVersion"?: number } & SystemParameters = {}
  ): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", { pathParams: { resource }, query });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the IAM policy for a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, query: SystemParameters = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { pathParams: { resource }, query, body });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    query: SystemParameters = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query,
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "connectors.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "connectors.projects.locations.providers.connectors.versions.eventtypes.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "connectors.projects.locations.global.managedZones.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "connectors.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "connectors.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "connectors.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{name}:getAction", operationId: "connectors.projects.locations.connections.connectionSchemaMetadata.getAction" },
  { method: "GET", path: "/v1/{name}:getEntityType", operationId: "connectors.projects.locations.connections.connectionSchemaMetadata.getEntityType" },
  { method: "GET", path: "/v1/{name}:listActions", operationId: "connectors.projects.locations.connections.connectionSchemaMetadata.listActions" },
  { method: "GET", path: "/v1/{name}:listEntityTypes", operationId: "connectors.projects.locations.connections.connectionSchemaMetadata.listEntityTypes" },
  { method: "POST", path: "/v1/{name}:refresh", operationId: "connectors.projects.locations.connections.connectionSchemaMetadata.refresh" },
  { method: "POST", path: "/v1/{name}:repairEventing", operationId: "connectors.projects.locations.connections.repairEventing" },
  { method: "POST", path: "/v1/{name}:retry", operationId: "connectors.projects.locations.connections.eventSubscriptions.retry" },
  { method: "GET", path: "/v1/{parent}/connections", operationId: "connectors.projects.locations.connections.list" },
  { method: "POST", path: "/v1/{parent}/connections", operationId: "connectors.projects.locations.connections.create" },
  { method: "GET", path: "/v1/{parent}/connectors", operationId: "connectors.projects.locations.providers.connectors.list" },
  { method: "GET", path: "/v1/{parent}/customConnectorVersions", operationId: "connectors.projects.locations.global.customConnectors.customConnectorVersions.list" },
  { method: "POST", path: "/v1/{parent}/customConnectorVersions", operationId: "connectors.projects.locations.global.customConnectors.customConnectorVersions.create" },
  { method: "GET", path: "/v1/{parent}/customConnectors", operationId: "connectors.projects.locations.global.customConnectors.list" },
  { method: "POST", path: "/v1/{parent}/customConnectors", operationId: "connectors.projects.locations.global.customConnectors.create" },
  { method: "GET", path: "/v1/{parent}/endpointAttachments", operationId: "connectors.projects.locations.endpointAttachments.list" },
  { method: "POST", path: "/v1/{parent}/endpointAttachments", operationId: "connectors.projects.locations.endpointAttachments.create" },
  { method: "GET", path: "/v1/{parent}/eventSubscriptions", operationId: "connectors.projects.locations.connections.eventSubscriptions.list" },
  { method: "POST", path: "/v1/{parent}/eventSubscriptions", operationId: "connectors.projects.locations.connections.eventSubscriptions.create" },
  { method: "GET", path: "/v1/{parent}/eventtypes", operationId: "connectors.projects.locations.providers.connectors.versions.eventtypes.list" },
  { method: "GET", path: "/v1/{parent}/managedZones", operationId: "connectors.projects.locations.global.managedZones.list" },
  { method: "POST", path: "/v1/{parent}/managedZones", operationId: "connectors.projects.locations.global.managedZones.create" },
  { method: "GET", path: "/v1/{parent}/providers", operationId: "connectors.projects.locations.providers.list" },
  { method: "GET", path: "/v1/{parent}/runtimeActionSchemas", operationId: "connectors.projects.locations.connections.runtimeActionSchemas.list" },
  { method: "GET", path: "/v1/{parent}/runtimeEntitySchemas", operationId: "connectors.projects.locations.connections.runtimeEntitySchemas.list" },
  { method: "GET", path: "/v1/{parent}/versions", operationId: "connectors.projects.locations.providers.connectors.versions.list" },
  { method: "POST", path: "/v1/{resourcePath}:listenEvent", operationId: "connectors.projects.locations.connections.listenEvent" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "connectors.projects.locations.providers.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "connectors.projects.locations.providers.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "connectors.projects.locations.providers.testIamPermissions" },
];
