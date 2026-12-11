/**
 * Zero-dependency TypeScript SDK for the WhatsApp Business API 1.0.
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`, `FormData`,
 * `Blob`. No runtime npm dependencies.
 *
 * The transport is hostile-input hardened: path parameters cannot escape the
 * configured origin, base URLs cannot smuggle credentials or a different host,
 * header names and values are validated, JSON bodies are stripped of
 * prototype-polluting keys, and errors never carry a bearer token.
 *
 * The operation surface is table driven: every OpenAPI `(METHOD, path)` pair is
 * one compact row in {@link TABLE}, and both the client methods and
 * {@link SDK_ENDPOINTS} are derived from it, so each path is stored exactly once.
 */
import type { WhatsAppOperations } from "./ops";
import { guardHeaderName, isUnsafeKey, redactSecrets, redactValue, sanitizeJsonBody, sanitizeUrlForLog } from "./sanitize";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link WhatsAppClient}. */
export interface WhatsAppClientOptions {
  /** API root, defaults to `http://whatsapp.local`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link WhatsAppClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, single-flighted so concurrent calls share one refresh. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** HTTP basic auth user, used when no bearer token is available. */
  username?: string;
  /** HTTP basic auth password. */
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Upper bound for any single backoff sleep, defaults to 5000. */
  maxRetryDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  /** How the response payload is decoded, defaults to `auto`. */
  responseType?: "auto" | "text" | "binary";
}

/** Error thrown for any non-2xx response or transport failure. */
export class WhatsAppApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "WhatsAppApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "http://whatsapp.local";
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const TEXTUAL_CONTENT = /^(?:text\/|application\/(?:json|xml|javascript|x-www-form-urlencoded)|[\w.-]+\/[\w.-]+\+(?:json|xml))/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const PATH_PARAM = /\{([^}]+)\}/g;

function guardHeader(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header value containing control characters");
  }
  return value;
}

/**
 * Parses a `Retry-After` header into milliseconds.
 * Accepts both the delta-seconds and the HTTP-date form; anything else is
 * ignored, and a date in the past yields a zero delay.
 */
export function parseRetryAfter(raw: string | null, now = Date.now()): number | undefined {
  if (raw === null) {
    return undefined;
  }
  const value = raw.trim();
  if (value.length === 0) {
    return undefined;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.round(seconds * 1000);
  }
  const when = Date.parse(value);
  if (Number.isNaN(when)) {
    return undefined;
  }
  return Math.max(0, when - now);
}

/**
 * Rejects any path parameter that could traverse, re-encode or inject into the
 * resolved URL. `%` is refused so `%2e%2e` / `%2f` double encodings cannot slip
 * through, and `..`, `/` and `\` are refused outright.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error("Unsafe path parameter: traversal and re-encoding sequences are not allowed");
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal / host override).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  if (/[\s\\]/.test(baseUrl)) {
    throw new Error("Base URL must not contain whitespace or backslashes");
  }
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.hostname === "") {
    throw new Error("Base URL must have a host");
  }
  const template = pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`;
  if (template.startsWith("//")) {
    throw new Error("Path template must not be protocol-relative");
  }
  const resolved = template.replace(PATH_PARAM, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved}`);
  if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        if (isUnsafeKey(key)) {
          throw new Error(`Refusing unsafe query parameter name: ${key}`);
        }
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseText(text: string): unknown {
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
  if (err instanceof WhatsAppApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fileForm(file: Blob): FormData {
  const form = new FormData();
  form.set("File", file);
  return form;
}

/** Marker meaning "the whole trailing argument is the query map". */
const QUERY_MAP = "*";

/**
 * Every operation as one compact row: `<sdkName> <METHOD> <path> [arguments]`.
 *
 * Arguments are optional words after the path:
 * - `body` a JSON body, `body()` a plain-text body, `file*` a multipart upload,
 * - a second word names a trailing optional argument (a MIME type),
 * - `?format` a named query parameter, `?*` the whole free-form query map,
 * - `@text` / `@binary` forces how the response is decoded.
 *
 * Path parameters are read straight from the `{...}` placeholders of the path,
 * and the operation id is derived from the SDK name, so nothing is repeated.
 */
const TABLE = [
  "requestCode POST /account body",
  "setShards POST /account/shards body",
  "registerAccount POST /account/verify body",
  "uploadCertificate POST /certificates/external certificate()",
  "downloadCaCertificate GET /certificates/external/ca @text",
  "deleteWebhookCaCertificate DELETE /certificates/webhooks/ca",
  "downloadWebhookCaCertificate GET /certificates/webhooks/ca @text",
  "uploadWebhookCaCertificate POST /certificates/webhooks/ca certificate()",
  "checkContact POST /contacts body",
  "getAllGroups GET /groups",
  "createGroup POST /groups body",
  "getGroupInfo GET /groups/{GroupId}",
  "updateGroupInfo PUT /groups/{GroupId} body",
  "demoteGroupAdmin DELETE /groups/{GroupId}/admins body",
  "promoteToGroupAdmin PATCH /groups/{GroupId}/admins body",
  "deleteGroupIcon DELETE /groups/{GroupId}/icon file*",
  "getGroupIconBinary GET /groups/{GroupId}/icon @binary",
  "setGroupIcon POST /groups/{GroupId}/icon file*",
  "deleteGroupInvite DELETE /groups/{GroupId}/invite",
  "getGroupInvite GET /groups/{GroupId}/invite",
  "leaveGroup POST /groups/{GroupId}/leave",
  "removeGroupParticipant DELETE /groups/{GroupId}/participants body",
  "checkHealth GET /health ?*",
  "getMetrics GET /metrics ?format",
  "getAppStats GET /stats/app ?format",
  "getDbStats GET /stats/db ?format",
  "getSupportInfo GET /support ?*",
  "uploadMedia POST /media file() contentType",
  "deleteMedia DELETE /media/{MediaId}",
  "downloadMedia GET /media/{MediaId}",
  "sendMessage POST /messages body",
  "markMessageAsRead PUT /messages/{MessageID} body",
  "disableTwoStep DELETE /settings/account/two-step",
  "enableTwoStep POST /settings/account/two-step body",
  "resetApplicationSettings DELETE /settings/application",
  "getApplicationSettings GET /settings/application",
  "updateApplicationSettings PATCH /settings/application body",
  "getMediaProviders GET /settings/application/media/providers",
  "updateMediaProviders POST /settings/application/media/providers body",
  "deleteMediaProviders DELETE /settings/application/media/providers/{ProviderName}",
  "backupSettings POST /settings/backup body",
  "getBusinessProfile GET /settings/business/profile",
  "updateBusinessProfile POST /settings/business/profile body",
  "getProfileAbout GET /settings/profile/about",
  "updateProfileAbout PATCH /settings/profile/about body",
  "deleteProfilePhoto DELETE /settings/profile/photo",
  "getProfilePhoto GET /settings/profile/photo ?format",
  "updateProfilePhoto POST /settings/profile/photo file*",
  "restoreSettings POST /settings/restore body",
  "createUser POST /users body",
  "loginUser POST /users/login body",
  "logoutUser POST /users/logout",
  "deleteUser DELETE /users/{UserUsername}",
  "getUser GET /users/{UserUsername}",
  "updateUser PUT /users/{UserUsername} body",
] as const;

/** One parsed operation row. */
interface Op {
  /** SDK method name. */
  name: string;
  method: string;
  path: string;
  /** Path parameter names, in template order. */
  params: string[];
  /** Request body argument name, when the operation takes one. */
  body?: string;
  /** Body encoding: JSON by default, `()` plain text, `*` multipart. */
  kind: "" | "()" | "*";
  /** Trailing optional argument name (the media MIME type). */
  extra?: string;
  /** Query parameter name, {@link QUERY_MAP} for a free-form map. */
  query?: string;
  /** Forced response decoding. */
  accept?: "text" | "binary";
}

function parseRow(row: string): Op {
  const [name = "", method = "", path = "", ...rest] = row.split(" ");
  const words = rest.filter(Boolean);
  const queryWord = words.find((word) => word.startsWith("?"));
  const acceptWord = words.find((word) => word.startsWith("@"));
  const args = words.filter((word) => !word.startsWith("?") && !word.startsWith("@"));
  const bodyWord = args[0];
  return {
    name,
    method,
    path,
    params: [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? ""),
    body: bodyWord?.replace(/\W+$/, ""),
    kind: bodyWord?.endsWith("()") ? "()" : bodyWord?.endsWith("*") ? "*" : "",
    extra: args[1],
    query: queryWord?.slice(1),
    accept: acceptWord === "@text" ? "text" : acceptWord === "@binary" ? "binary" : undefined,
  };
}

const OPS: readonly Op[] = TABLE.map(parseRow);

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPS.map(({ method, path, name }) => ({
  method,
  path,
  operationId: name.charAt(0).toUpperCase() + name.slice(1),
}));

/** Builds the transport options of one call from its positional arguments. */
function callOptions(op: Op, args: readonly unknown[]): RequestOptions {
  const opts: RequestOptions = {};
  if (op.params.length > 0) {
    const pathParams: Record<string, string> = {};
    op.params.forEach((param, index) => {
      pathParams[param] = String(args[index]);
    });
    opts.pathParams = pathParams;
  }
  const at = op.params.length;
  if (op.body !== undefined) {
    const value = args[at];
    if (op.kind === "*") {
      opts.body = value === undefined ? undefined : fileForm(value as Blob);
    } else {
      opts.body = value;
      if (op.kind === "()") {
        opts.headers = { "Content-Type": "text/plain" };
      }
    }
  }
  if (op.extra !== undefined) {
    opts.headers = { "Content-Type": (args[at + 1] as string | undefined) ?? "image/jpeg" };
  }
  const last = args.at(-1);
  if (op.query === QUERY_MAP) {
    opts.query = last as RequestOptions["query"];
  } else if (op.query !== undefined) {
    opts.query = { [op.query]: last as string | undefined };
  }
  if (op.accept !== undefined) {
    opts.responseType = op.accept;
  }
  return opts;
}

/**
 * Installs the whole operation surface on a client instance with one loop, so
 * the 56 operations cost a table instead of 56 hand written methods.
 */
function applyOps(target: object): void {
  const self = target as WhatsAppClient;
  const methods = target as Record<string, (...args: unknown[]) => Promise<unknown>>;
  for (const op of OPS) {
    methods[op.name] = (...args: unknown[]): Promise<unknown> =>
      self.request(op.method, op.path, callOptions(op, args));
  }
}

/** Typed client for the WhatsApp Business API, implementing {@link WhatsAppOperations}. */
export interface WhatsAppClient extends WhatsAppOperations {}
export class WhatsAppClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly username?: string;
  private readonly password?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly timeoutMs: number;
  private pendingToken?: Promise<string | undefined>;

  constructor(options: WhatsAppClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 5000;
    this.timeoutMs = options.timeoutMs ?? 15000;
    applyOps(this);
  }

  /** Every secret that must never reach a log or an error message. */
  private secrets(extra?: string): string[] {
    return [this.token, this.password, extra].filter((s): s is string => typeof s === "string" && s.length > 0);
  }

  /**
   * Resolves the bearer token, collapsing concurrent refreshes into one call.
   * Rejected refreshes are never cached and tokens are header-safe validated.
   */
  private async bearerToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return guardHeader(this.token);
    }
    const supplier = this.getToken;
    if (!supplier) {
      return undefined;
    }
    const pending = this.pendingToken;
    if (pending) {
      return pending;
    }
    const refresh = Promise.resolve()
      .then(() => supplier())
      .then((value) => (value === undefined ? undefined : guardHeader(value)));
    this.pendingToken = refresh;
    refresh
      .catch(() => undefined)
      .finally(() => {
        if (this.pendingToken === refresh) {
          this.pendingToken = undefined;
        }
      });
    return refresh;
  }

  /** Low-level transport with retries, timeouts and abort support. */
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
          err instanceof WhatsAppApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(Math.min(Math.max(hinted, 0), this.maxRetryDelayMs));
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(guardHeaderName(key), guardHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(guardHeaderName(key), guardHeader(value));
      }
    }
    const hasBasic = this.username !== undefined && this.password !== undefined;
    const bearer = hasBasic ? undefined : await this.bearerToken();
    if (bearer) {
      headers.set("Authorization", guardHeader(`Bearer ${bearer}`));
    } else if (hasBasic) {
      headers.set("Authorization", guardHeader(`Basic ${btoa(`${this.username}:${this.password}`)}`));
    }
    let payload: BodyInit | undefined;
    const raw = opts.body;
    if (raw !== undefined) {
      if (typeof raw === "string") {
        payload = raw;
      } else if (
        raw instanceof FormData ||
        raw instanceof Blob ||
        raw instanceof ArrayBuffer ||
        raw instanceof URLSearchParams
      ) {
        payload = raw;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(sanitizeJsonBody(raw));
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      if (!response.ok) {
        const text = await response.text();
        const secrets = this.secrets(bearer);
        const safeUrl = sanitizeUrlForLog(url);
        const message = redactSecrets(`HTTP ${response.status} for ${method} ${safeUrl}`, secrets);
        const error = new WhatsAppApiError(message, response.status, redactValue(parseText(text), secrets));
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        if (retryAfterMs !== undefined) {
          error.retryAfterMs = retryAfterMs;
        }
        throw error;
      }
      const contentType = response.headers.get("Content-Type") ?? "";
      const wanted = opts.responseType ?? "auto";
      const binary = wanted === "binary" || (wanted === "auto" && contentType !== "" && !TEXTUAL_CONTENT.test(contentType));
      if (binary) {
        return (await response.arrayBuffer()) as T;
      }
      const text = await response.text();
      return (wanted === "text" ? text : parseText(text)) as T;
    } finally {
      clearTimeout(timer);
    }
  }
}
