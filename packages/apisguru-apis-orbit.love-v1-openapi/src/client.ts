/**
 * Zero-dependency TypeScript SDK for the Orbit API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-orbit.love-v1-openapi.json`.
 */
import type {
  ActivityAndIdentityInput,
  ActivityInput,
  ActivityListQuery,
  CollectionResponse,
  DocumentResponse,
  IdentityInput,
  JsonObject,
  MemberAndIdentityInput,
  MemberInput,
  MemberListQuery,
  NoteInput,
  OrganizationInput,
  PostActivityInput,
  StatisticsAttributes,
  UserAttributes,
  WebhookAttributes,
  WebhookSubscriptionInput,
  WorkspaceAttributes,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link OrbitClient}. */
export interface OrbitClientOptions {
  /** API root, defaults to `https://app.orbit.love/api/v1`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link OrbitClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class OrbitApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OrbitApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://app.orbit.love/api/v1";

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function appendQuery(url: URL, query?: Record<string, string | number | boolean | undefined>): void {
  if (!query) {
    return;
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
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
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  appendQuery(url, query);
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
  if (err instanceof OrbitApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Orbit API v1. */
export class OrbitClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: OrbitClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof OrbitApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertSafeHeader(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertSafeHeader(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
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
      const error = new OrbitApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- users --------------------------------------------------------------

  /** `GET /user` - Get info about the current user. */
  getUser(): Promise<DocumentResponse<UserAttributes>> {
    return this.request<DocumentResponse<UserAttributes>>("GET", "/user");
  }

  // ---- workspaces ---------------------------------------------------------

  /** `GET /workspaces` - Get all workspaces for the current user. */
  listWorkspaces(): Promise<CollectionResponse<WorkspaceAttributes>> {
    return this.request<CollectionResponse<WorkspaceAttributes>>("GET", "/workspaces");
  }

  /** `GET /workspaces/{workspace_slug}` - Get a workspace. */
  getWorkspace(
    workspaceSlug: string,
    query?: { include_orbit_level_counts?: boolean }
  ): Promise<DocumentResponse<WorkspaceAttributes>> {
    return this.request<DocumentResponse<WorkspaceAttributes>>("GET", "/workspaces/{workspace_slug}", {
      pathParams: { workspace_slug: workspaceSlug },
      query,
    });
  }

  // ---- activities ---------------------------------------------------------

  /** `GET /{workspace_slug}/activities` - List activities for a workspace. */
  listActivities(workspaceSlug: string, query?: ActivityListQuery): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/activities", {
      pathParams: { workspace_slug: workspaceSlug },
      query: query as Record<string, string | number | boolean | undefined>,
    });
  }

  /** `POST /{workspace_slug}/activities` - Create a Custom or Content activity for a new or existing member. */
  createActivity(workspaceSlug: string, body: ActivityAndIdentityInput): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("POST", "/{workspace_slug}/activities", {
      pathParams: { workspace_slug: workspaceSlug },
      body,
    });
  }

  /** `GET /{workspace_slug}/activities/{id}` - Get an activity in the workspace. */
  getActivity(workspaceSlug: string, id: string): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("GET", "/{workspace_slug}/activities/{id}", {
      pathParams: { workspace_slug: workspaceSlug, id },
    });
  }

  /** `GET /{workspace_slug}/activity_types` - List all activity types for a workspace. */
  listActivityTypes(workspaceSlug: string): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/activity_types", {
      pathParams: { workspace_slug: workspaceSlug },
    });
  }

  // ---- members ------------------------------------------------------------

  /** `GET /{workspace_slug}/members` - List members in a workspace. */
  listMembers(workspaceSlug: string, query?: MemberListQuery): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/members", {
      pathParams: { workspace_slug: workspaceSlug },
      query: query as Record<string, string | number | boolean | undefined>,
    });
  }

  /** `POST /{workspace_slug}/members` - Create or update a member. */
  upsertMember(workspaceSlug: string, body: MemberAndIdentityInput): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("POST", "/{workspace_slug}/members", {
      pathParams: { workspace_slug: workspaceSlug },
      body,
    });
  }

  /** `GET /{workspace_slug}/members/find` - Find a member by an identity. */
  findMember(
    workspaceSlug: string,
    query?: { source?: string; source_host?: string; uid?: string; username?: string; email?: string; github?: string }
  ): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("GET", "/{workspace_slug}/members/find", {
      pathParams: { workspace_slug: workspaceSlug },
      query,
    });
  }

  /** `GET /{workspace_slug}/members/{member_slug}` - Get a member. */
  getMember(workspaceSlug: string, memberSlug: string): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("GET", "/{workspace_slug}/members/{member_slug}", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
    });
  }

  /** `PUT /{workspace_slug}/members/{member_slug}` - Update a member. */
  async updateMember(workspaceSlug: string, memberSlug: string, body: MemberInput): Promise<void> {
    await this.request<void>("PUT", "/{workspace_slug}/members/{member_slug}", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
      body,
    });
  }

  /** `DELETE /{workspace_slug}/members/{member_slug}` - Delete a member. */
  async deleteMember(workspaceSlug: string, memberSlug: string): Promise<void> {
    await this.request<void>("DELETE", "/{workspace_slug}/members/{member_slug}", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
    });
  }

  // ---- member activities --------------------------------------------------

  /** `GET /{workspace_slug}/members/{member_slug}/activities` - List activities for a member. */
  listMemberActivities(
    workspaceSlug: string,
    memberSlug: string,
    query?: {
      page?: string;
      direction?: "ASC" | "DESC";
      items?: "10" | "50" | "100";
      sort?: "occurred_at" | "member";
      activity_type?: string;
      type?: string;
    }
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/members/{member_slug}/activities", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
      query,
    });
  }

  /** `POST /{workspace_slug}/members/{member_slug}/activities` - Create a Custom or Content activity for a member. */
  createMemberActivity(
    workspaceSlug: string,
    memberSlug: string,
    body: ActivityInput | PostActivityInput
  ): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("POST", "/{workspace_slug}/members/{member_slug}/activities", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
      body,
    });
  }

  /** `PUT /{workspace_slug}/members/{member_slug}/activities/{id}` - Update a custom activity for a member. */
  async updateMemberActivity(
    workspaceSlug: string,
    memberSlug: string,
    id: string,
    body: ActivityInput
  ): Promise<void> {
    await this.request<void>("PUT", "/{workspace_slug}/members/{member_slug}/activities/{id}", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug, id },
      body,
    });
  }

  /** `DELETE /{workspace_slug}/members/{member_slug}/activities/{id}` - Delete a post activity. */
  async deleteMemberActivity(workspaceSlug: string, memberSlug: string, id: string): Promise<void> {
    await this.request<void>("DELETE", "/{workspace_slug}/members/{member_slug}/activities/{id}", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug, id },
    });
  }

  // ---- identities ---------------------------------------------------------

  /** `POST /{workspace_slug}/members/{member_slug}/identities` - Add identity to a member. */
  addIdentity(workspaceSlug: string, memberSlug: string, body: IdentityInput): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("POST", "/{workspace_slug}/members/{member_slug}/identities", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
      body,
    });
  }

  /** `DELETE /{workspace_slug}/members/{member_slug}/identities` - Remove identity from a member. */
  async removeIdentity(workspaceSlug: string, memberSlug: string, body: IdentityInput): Promise<void> {
    await this.request<void>("DELETE", "/{workspace_slug}/members/{member_slug}/identities", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
      body,
    });
  }

  // ---- notes --------------------------------------------------------------

  /** `GET /{workspace_slug}/members/{member_slug}/notes` - Get the member's notes. */
  listNotes(
    workspaceSlug: string,
    memberSlug: string,
    query?: { page?: string }
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/members/{member_slug}/notes", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
      query,
    });
  }

  /** `POST /{workspace_slug}/members/{member_slug}/notes` - Create a note. */
  createNote(workspaceSlug: string, memberSlug: string, body: NoteInput): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("POST", "/{workspace_slug}/members/{member_slug}/notes", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug },
      body,
    });
  }

  /** `PUT /{workspace_slug}/members/{member_slug}/notes/{id}` - Update a note. */
  async updateNote(workspaceSlug: string, memberSlug: string, id: string, body: NoteInput): Promise<void> {
    await this.request<void>("PUT", "/{workspace_slug}/members/{member_slug}/notes/{id}", {
      pathParams: { workspace_slug: workspaceSlug, member_slug: memberSlug, id },
      body,
    });
  }

  // ---- organizations ------------------------------------------------------

  /** `GET /{workspace_slug}/organizations` - List organizations in a workspace. */
  listOrganizations(
    workspaceSlug: string,
    query?: {
      query?: string;
      page?: string;
      direction?: "ASC" | "DESC";
      items?: "10" | "50" | "100";
      sort?: "name" | "website" | "members_count" | "employees_count";
    }
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/organizations", {
      pathParams: { workspace_slug: workspaceSlug },
      query,
    });
  }

  /** `GET /{workspace_slug}/organizations/{organization_id}` - Get an organization. */
  getOrganization(workspaceSlug: string, organizationId: string): Promise<DocumentResponse> {
    return this.request<DocumentResponse>("GET", "/{workspace_slug}/organizations/{organization_id}", {
      pathParams: { workspace_slug: workspaceSlug, organization_id: organizationId },
    });
  }

  /** `PUT /{workspace_slug}/organizations/{organization_id}` - Update an organization. */
  async updateOrganization(
    workspaceSlug: string,
    organizationId: string,
    body: OrganizationInput
  ): Promise<void> {
    await this.request<void>("PUT", "/{workspace_slug}/organizations/{organization_id}", {
      pathParams: { workspace_slug: workspaceSlug, organization_id: organizationId },
      body,
    });
  }

  /** `GET /{workspace_slug}/organizations/{organization_id}/activities` - List member activities in an organization. */
  listOrganizationActivities(
    workspaceSlug: string,
    organizationId: string,
    query?: {
      page?: string;
      direction?: "ASC" | "DESC";
      items?: "10" | "50" | "100";
      sort?: "occurred_at" | "member";
      activity_type?: "content" | "custom" | "discord" | "discourse" | "github" | "slack" | "twitter";
    }
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/organizations/{organization_id}/activities", {
      pathParams: { workspace_slug: workspaceSlug, organization_id: organizationId },
      query,
    });
  }

  /** `GET /{workspace_slug}/organizations/{organization_id}/members` - List members in an organization. */
  listOrganizationMembers(
    workspaceSlug: string,
    organizationId: string,
    query?: { page?: string; items?: "10" | "50" | "100" }
  ): Promise<CollectionResponse> {
    return this.request<CollectionResponse>("GET", "/{workspace_slug}/organizations/{organization_id}/members", {
      pathParams: { workspace_slug: workspaceSlug, organization_id: organizationId },
      query,
    });
  }

  // ---- reports ------------------------------------------------------------

  /** `GET /{workspace_slug}/reports` - Get a workspace stats. */
  getReports(
    workspaceSlug: string,
    query?: {
      start_date?: string;
      end_date?: string;
      relative?: string;
      properties?: string;
      activity_type?: string;
      type?: string;
    }
  ): Promise<DocumentResponse<StatisticsAttributes>> {
    return this.request<DocumentResponse<StatisticsAttributes>>("GET", "/{workspace_slug}/reports", {
      pathParams: { workspace_slug: workspaceSlug },
      query,
    });
  }

  // ---- webhooks -----------------------------------------------------------

  /** `GET /{workspace_slug}/webhooks` - List webhooks in a workspace. */
  listWebhooks(workspaceSlug: string): Promise<CollectionResponse<WebhookAttributes>> {
    return this.request<CollectionResponse<WebhookAttributes>>("GET", "/{workspace_slug}/webhooks", {
      pathParams: { workspace_slug: workspaceSlug },
    });
  }

  /** `POST /{workspace_slug}/webhooks` - Create a webhook. */
  async createWebhook(workspaceSlug: string, body: WebhookSubscriptionInput): Promise<void> {
    await this.request<void>("POST", "/{workspace_slug}/webhooks", {
      pathParams: { workspace_slug: workspaceSlug },
      body,
    });
  }

  /** `GET /{workspace_slug}/webhooks/{id}` - Get a webhook. */
  getWebhook(workspaceSlug: string, id: string): Promise<DocumentResponse<WebhookAttributes>> {
    return this.request<DocumentResponse<WebhookAttributes>>("GET", "/{workspace_slug}/webhooks/{id}", {
      pathParams: { workspace_slug: workspaceSlug, id },
    });
  }

  /** `PUT /{workspace_slug}/webhooks/{id}` - Update a webhook. */
  async updateWebhook(workspaceSlug: string, id: string, body: WebhookSubscriptionInput): Promise<void> {
    await this.request<void>("PUT", "/{workspace_slug}/webhooks/{id}", {
      pathParams: { workspace_slug: workspaceSlug, id },
      body,
    });
  }

  /** `DELETE /{workspace_slug}/webhooks/{id}` - Delete a webhook. */
  async deleteWebhook(workspaceSlug: string, id: string): Promise<void> {
    await this.request<void>("DELETE", "/{workspace_slug}/webhooks/{id}", {
      pathParams: { workspace_slug: workspaceSlug, id },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/user", operationId: "getUser" },
  { method: "GET", path: "/workspaces", operationId: "listWorkspaces" },
  { method: "GET", path: "/workspaces/{workspace_slug}", operationId: "getWorkspace" },
  { method: "GET", path: "/{workspace_slug}/activities", operationId: "listActivities" },
  { method: "POST", path: "/{workspace_slug}/activities", operationId: "createActivity" },
  { method: "GET", path: "/{workspace_slug}/activities/{id}", operationId: "getActivity" },
  { method: "GET", path: "/{workspace_slug}/activity_types", operationId: "listActivityTypes" },
  { method: "GET", path: "/{workspace_slug}/members", operationId: "listMembers" },
  { method: "POST", path: "/{workspace_slug}/members", operationId: "upsertMember" },
  { method: "GET", path: "/{workspace_slug}/members/find", operationId: "findMember" },
  { method: "GET", path: "/{workspace_slug}/members/{member_slug}", operationId: "getMember" },
  { method: "PUT", path: "/{workspace_slug}/members/{member_slug}", operationId: "updateMember" },
  { method: "DELETE", path: "/{workspace_slug}/members/{member_slug}", operationId: "deleteMember" },
  { method: "GET", path: "/{workspace_slug}/members/{member_slug}/activities", operationId: "listMemberActivities" },
  { method: "POST", path: "/{workspace_slug}/members/{member_slug}/activities", operationId: "createMemberActivity" },
  { method: "PUT", path: "/{workspace_slug}/members/{member_slug}/activities/{id}", operationId: "updateMemberActivity" },
  { method: "DELETE", path: "/{workspace_slug}/members/{member_slug}/activities/{id}", operationId: "deleteMemberActivity" },
  { method: "POST", path: "/{workspace_slug}/members/{member_slug}/identities", operationId: "addIdentity" },
  { method: "DELETE", path: "/{workspace_slug}/members/{member_slug}/identities", operationId: "removeIdentity" },
  { method: "GET", path: "/{workspace_slug}/members/{member_slug}/notes", operationId: "listNotes" },
  { method: "POST", path: "/{workspace_slug}/members/{member_slug}/notes", operationId: "createNote" },
  { method: "PUT", path: "/{workspace_slug}/members/{member_slug}/notes/{id}", operationId: "updateNote" },
  { method: "GET", path: "/{workspace_slug}/organizations", operationId: "listOrganizations" },
  { method: "GET", path: "/{workspace_slug}/organizations/{organization_id}", operationId: "getOrganization" },
  { method: "PUT", path: "/{workspace_slug}/organizations/{organization_id}", operationId: "updateOrganization" },
  { method: "GET", path: "/{workspace_slug}/organizations/{organization_id}/activities", operationId: "listOrganizationActivities" },
  { method: "GET", path: "/{workspace_slug}/organizations/{organization_id}/members", operationId: "listOrganizationMembers" },
  { method: "GET", path: "/{workspace_slug}/reports", operationId: "getReports" },
  { method: "GET", path: "/{workspace_slug}/webhooks", operationId: "listWebhooks" },
  { method: "POST", path: "/{workspace_slug}/webhooks", operationId: "createWebhook" },
  { method: "GET", path: "/{workspace_slug}/webhooks/{id}", operationId: "getWebhook" },
  { method: "PUT", path: "/{workspace_slug}/webhooks/{id}", operationId: "updateWebhook" },
  { method: "DELETE", path: "/{workspace_slug}/webhooks/{id}", operationId: "deleteWebhook" },
];

/** Convenience map of `METHOD path` to endpoint metadata. */
export const SDK_ENDPOINTS_BY_KEY: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

/** Free-form JSON helper re-exported for consumers building custom payloads. */
export type { JsonObject };
