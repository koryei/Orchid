/**
 * Zero-dependency TypeScript SDK for the Svix API
 * (`apisguru-apis-svix.com-1.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Where an operation parameter lives. */
export type ParamLocation = "path" | "query" | "header";

/** Declarative description of one operation parameter. */
export interface ParamSpec {
  readonly name: string;
  readonly location: ParamLocation;
  readonly required: boolean;
}

/** Declarative description of one operation (drives the SDK, MCP server and tests). */
export interface OperationSpec extends EndpointSpec {
  readonly params: readonly ParamSpec[];
  readonly hasBody: boolean;
}

const APP_ID: ParamSpec = { name: "app_id", location: "path", required: true };

const P = (name: string, location: ParamLocation, required = false): ParamSpec => ({
  name,
  location,
  required,
});

/**
 * 100% of the operations defined in the OpenAPI document, with their
 * parameters and request-body usage.
 */
export const OPERATIONS: readonly OperationSpec[] = [
  {
    method: "GET",
    path: "/api/v1/app/",
    operationId: "list_applications_api_v1_app__get",
    params: [P("iterator", "query"), P("limit", "query"), P("order", "query"), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/",
    operationId: "create_application_api_v1_app__post",
    params: [P("get_if_exists", "query"), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "DELETE",
    path: "/api/v1/app/{app_id}/",
    operationId: "delete_application_api_v1_app__app_id___delete",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/",
    operationId: "get_application_api_v1_app__app_id___get",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "PUT",
    path: "/api/v1/app/{app_id}/",
    operationId: "update_application_api_v1_app__app_id___put",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/attempt/endpoint/{endpoint_id}/",
    operationId: "list_attempts_by_endpoint_api_v1_app__app_id__attempt_endpoint__endpoint_id___get",
    params: [
      APP_ID,
      P("endpoint_id", "path", true),
      P("iterator", "query"),
      P("limit", "query"),
      P("status", "query"),
      P("status_code_class", "query"),
      P("event_types", "query"),
      P("channel", "query"),
      P("before", "query"),
      P("after", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/attempt/msg/{msg_id}/",
    operationId: "list_attempts_by_msg_api_v1_app__app_id__attempt_msg__msg_id___get",
    params: [
      APP_ID,
      P("msg_id", "path", true),
      P("endpoint_id", "query"),
      P("iterator", "query"),
      P("limit", "query"),
      P("status", "query"),
      P("status_code_class", "query"),
      P("event_types", "query"),
      P("channel", "query"),
      P("before", "query"),
      P("after", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/endpoint/",
    operationId: "list_endpoints_api_v1_app__app_id__endpoint__get",
    params: [APP_ID, P("iterator", "query"), P("limit", "query"), P("order", "query"), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/endpoint/",
    operationId: "create_endpoint_api_v1_app__app_id__endpoint__post",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "DELETE",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/",
    operationId: "delete_endpoint_api_v1_app__app_id__endpoint__endpoint_id___delete",
    params: [P("endpoint_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/",
    operationId: "get_endpoint_api_v1_app__app_id__endpoint__endpoint_id___get",
    params: [P("endpoint_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "PUT",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/",
    operationId: "update_endpoint_api_v1_app__app_id__endpoint__endpoint_id___put",
    params: [P("endpoint_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/headers/",
    operationId: "get_endpoint_headers_api_v1_app__app_id__endpoint__endpoint_id__headers__get",
    params: [P("endpoint_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "PATCH",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/headers/",
    operationId: "patch_endpoint_headers_api_v1_app__app_id__endpoint__endpoint_id__headers__patch",
    params: [APP_ID, P("endpoint_id", "path", true), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "PUT",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/headers/",
    operationId: "update_endpoint_headers_api_v1_app__app_id__endpoint__endpoint_id__headers__put",
    params: [APP_ID, P("endpoint_id", "path", true), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/msg/",
    operationId: "list_attempted_messages_api_v1_app__app_id__endpoint__endpoint_id__msg__get",
    params: [
      P("endpoint_id", "path", true),
      APP_ID,
      P("iterator", "query"),
      P("limit", "query"),
      P("channel", "query"),
      P("status", "query"),
      P("before", "query"),
      P("after", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/recover/",
    operationId: "recover_failed_webhooks_api_v1_app__app_id__endpoint__endpoint_id__recover__post",
    params: [APP_ID, P("endpoint_id", "path", true), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/replay-missing/",
    operationId: "replay_missing_webhooks_api_v1_app__app_id__endpoint__endpoint_id__replay_missing__post",
    params: [APP_ID, P("endpoint_id", "path", true), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/secret/",
    operationId: "get_endpoint_secret_api_v1_app__app_id__endpoint__endpoint_id__secret__get",
    params: [P("endpoint_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/secret/rotate/",
    operationId: "rotate_endpoint_secret_api_v1_app__app_id__endpoint__endpoint_id__secret_rotate__post",
    params: [P("endpoint_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/send-example/",
    operationId: "send_event_type_example_message_api_v1_app__app_id__endpoint__endpoint_id__send_example__post",
    params: [APP_ID, P("endpoint_id", "path", true), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/stats/",
    operationId: "get_endpoint_stats_api_v1_app__app_id__endpoint__endpoint_id__stats__get",
    params: [
      P("endpoint_id", "path", true),
      APP_ID,
      P("since", "query"),
      P("until", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/transformation/",
    operationId: "get_endpoint_transformation_api_v1_app__app_id__endpoint__endpoint_id__transformation__get",
    params: [P("endpoint_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "PATCH",
    path: "/api/v1/app/{app_id}/endpoint/{endpoint_id}/transformation/",
    operationId: "set_endpoint_transformation_api_v1_app__app_id__endpoint__endpoint_id__transformation__patch",
    params: [APP_ID, P("endpoint_id", "path", true), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/integration/",
    operationId: "list_integrations_api_v1_app__app_id__integration__get",
    params: [APP_ID, P("iterator", "query"), P("limit", "query"), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/integration/",
    operationId: "create_integration_api_v1_app__app_id__integration__post",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "DELETE",
    path: "/api/v1/app/{app_id}/integration/{integ_id}/",
    operationId: "delete_integration_api_v1_app__app_id__integration__integ_id___delete",
    params: [P("integ_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/integration/{integ_id}/",
    operationId: "get_integration_api_v1_app__app_id__integration__integ_id___get",
    params: [P("integ_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "PUT",
    path: "/api/v1/app/{app_id}/integration/{integ_id}/",
    operationId: "update_integration_api_v1_app__app_id__integration__integ_id___put",
    params: [P("integ_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/integration/{integ_id}/key/",
    operationId: "get_integration_key_api_v1_app__app_id__integration__integ_id__key__get",
    params: [P("integ_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/integration/{integ_id}/key/rotate/",
    operationId: "rotate_integration_key_api_v1_app__app_id__integration__integ_id__key_rotate__post",
    params: [P("integ_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/msg/",
    operationId: "list_messages_api_v1_app__app_id__msg__get",
    params: [
      APP_ID,
      P("iterator", "query"),
      P("limit", "query"),
      P("event_types", "query"),
      P("channel", "query"),
      P("before", "query"),
      P("after", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/msg/",
    operationId: "create_message_api_v1_app__app_id__msg__post",
    params: [APP_ID, P("with_content", "query"), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/",
    operationId: "get_message_api_v1_app__app_id__msg__msg_id___get",
    params: [P("msg_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/attempt/",
    operationId: "list_attempts_api_v1_app__app_id__msg__msg_id__attempt__get",
    params: [
      APP_ID,
      P("msg_id", "path", true),
      P("iterator", "query"),
      P("limit", "query"),
      P("endpoint_id", "query"),
      P("event_types", "query"),
      P("channel", "query"),
      P("status", "query"),
      P("before", "query"),
      P("after", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/attempt/{attempt_id}/",
    operationId: "get_attempt_api_v1_app__app_id__msg__msg_id__attempt__attempt_id___get",
    params: [P("attempt_id", "path", true), P("msg_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "DELETE",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/attempt/{attempt_id}/content/",
    operationId: "expunge_attempt_content_api_v1_app__app_id__msg__msg_id__attempt__attempt_id__content__delete",
    params: [P("attempt_id", "path", true), P("msg_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "DELETE",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/content/",
    operationId: "expunge_message_payload_api_v1_app__app_id__msg__msg_id__content__delete",
    params: [P("msg_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/endpoint/",
    operationId: "list_attempted_destinations_api_v1_app__app_id__msg__msg_id__endpoint__get",
    params: [P("msg_id", "path", true), APP_ID, P("iterator", "query"), P("limit", "query"), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/endpoint/{endpoint_id}/attempt/",
    operationId: "list_attempts_for_endpoint_api_v1_app__app_id__msg__msg_id__endpoint__endpoint_id__attempt__get",
    params: [
      P("msg_id", "path", true),
      APP_ID,
      P("endpoint_id", "path", true),
      P("iterator", "query"),
      P("limit", "query"),
      P("event_types", "query"),
      P("channel", "query"),
      P("status", "query"),
      P("before", "query"),
      P("after", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/app/{app_id}/msg/{msg_id}/endpoint/{endpoint_id}/resend/",
    operationId: "resend_webhook_api_v1_app__app_id__msg__msg_id__endpoint__endpoint_id__resend__post",
    params: [P("endpoint_id", "path", true), P("msg_id", "path", true), APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/auth/app-portal-access/{app_id}/",
    operationId: "get_app_portal_access_api_v1_auth_app_portal_access__app_id___post",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/api/v1/auth/app/{app_id}/expire-all/",
    operationId: "expire_all_api_v1_auth_app__app_id__expire_all__post",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/api/v1/auth/dashboard-access/{app_id}/",
    operationId: "get_dashboard_access_api_v1_auth_dashboard_access__app_id___post",
    params: [APP_ID, P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/auth/logout/",
    operationId: "logout_api_v1_auth_logout__post",
    params: [P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/background-task/",
    operationId: "list_background_tasks_api_v1_background_task__get",
    params: [P("iterator", "query"), P("limit", "query"), P("order", "query"), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/background-task/{task_id}/",
    operationId: "get_background_task_api_v1_background_task__task_id___get",
    params: [P("task_id", "path", true), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/event-type/",
    operationId: "list_event_types_api_v1_event_type__get",
    params: [
      P("iterator", "query"),
      P("limit", "query"),
      P("with_content", "query"),
      P("include_archived", "query"),
      P("idempotency-key", "header"),
    ],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/api/v1/event-type/",
    operationId: "create_event_type_api_v1_event_type__post",
    params: [P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "DELETE",
    path: "/api/v1/event-type/{event_type_name}/",
    operationId: "delete_event_type_api_v1_event_type__event_type_name___delete",
    params: [P("event_type_name", "path", true), P("expunge", "query"), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/api/v1/event-type/{event_type_name}/",
    operationId: "get_event_type_api_v1_event_type__event_type_name___get",
    params: [P("event_type_name", "path", true), P("idempotency-key", "header")],
    hasBody: false,
  },
  {
    method: "PUT",
    path: "/api/v1/event-type/{event_type_name}/",
    operationId: "update_event_type_api_v1_event_type__event_type_name___put",
    params: [P("event_type_name", "path", true), P("idempotency-key", "header")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/api/v1/health/",
    operationId: "health_api_v1_health__get",
    params: [P("idempotency-key", "header")],
    hasBody: false,
  },
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as an extra request header. */
export type HeaderValue = string | number | boolean | null | undefined;

/** Per-operation call arguments. */
export interface CallArgs {
  /** Path parameters (`app_id`, `msg_id`, ...). */
  path?: Record<string, PathValue>;
  /** Query parameters. Arrays are repeated as multiple entries. */
  query?: Record<string, QueryValue>;
  /** Extra headers (`idempotency-key`, ...). */
  headers?: Record<string, HeaderValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link SvixClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.svix.com`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Paginated Svix list envelope. */
export interface ListResponse<T> {
  readonly data: readonly T[];
  readonly done: boolean;
  readonly iterator?: string | null;
  readonly prevIterator?: string | null;
}

/** Generic JSON object returned by Svix resources. */
export type SvixObject = Record<string, unknown>;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.svix.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Look up a declared operation by HTTP method and OpenAPI path. */
export function findOperation(method: string, path: string): OperationSpec | undefined {
  const upper = method.toUpperCase();
  return OPERATIONS.find((op) => op.method === upper && op.path === path);
}

/**
 * Typed client for the Svix API.
 *
 * @example
 * const client = new SvixClient({ token: process.env.SVIX_TOKEN });
 * const apps = await client.call("GET", "/api/v1/app/");
 */
export class SvixClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute any operation from the OpenAPI document.
   *
   * The operation must exist in {@link OPERATIONS}; undeclared path/query
   * parameters are rejected before any network call is made.
   */
  async call<T = unknown>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const op = findOperation(method, path);
    if (!op) {
      throw new Error(`Unknown operation: ${method.toUpperCase()} ${path}`);
    }
    for (const param of op.params) {
      const provided = this.lookupParam(param, args);
      if (param.required && (provided === undefined || provided === null)) {
        throw new Error(`Missing required ${param.location} parameter: ${param.name}`);
      }
    }
    if (op.hasBody && args.body === undefined) {
      throw new Error(`Request body required for ${op.method} ${op.path}`);
    }
    const url = this.buildUrl(path, args.path ?? {}, args.query ?? {});
    return this.send<T>(op.method, path, url, args);
  }

  private lookupParam(param: ParamSpec, args: CallArgs): unknown {
    if (param.location === "path") return args.path?.[param.name];
    if (param.location === "query") return args.query?.[param.name];
    return args.headers?.[param.name];
  }

  private async send<T>(method: string, path: string, url: URL, args: CallArgs): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(args.headers ?? {})) {
          if (value !== undefined && value !== null) {
            headers.set(key, sanitizeHeaderValue(String(value)));
          }
        }
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (args.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(args.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SvixClient(options)`. */
export function createClient(options: ClientOptions = {}): SvixClient {
  return new SvixClient(options);
}
