/**
 * Request engine of the IoE² SDK: one generic, hardened `request` used by every
 * operation of the endpoint table, plus the prototype install loop that turns
 * each table row into a typed convenience method.
 */
import { headerValue, isDangerousKey, parseRetryAfter, pathValue, sanitizePayload, serializeBody, sleep } from "./guards";
import { pathKeysOf, ROWS } from "./rows";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions, RequestParams } from "./types";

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

/** Default API root (the server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://ioe2api.ijenko.net";

const RETRYABLE = [429, 502, 503, 504];
const PATH_PARAM = /\{([^}]+)\}/g;
const ALLOWED_PROTOCOL = /^https?:$/;

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  return sanitizePayload(parsed);
}

function queryValue(value: string | number | boolean | readonly string[]): string {
  return Array.isArray(value) ? value.map(String).join(",") : String(value);
}

/**
 * Typed client for the IoE² IoT API.
 *
 * Every operation is reachable through `request(method, path, params)` and
 * through the typed convenience methods installed from the endpoint table.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenInQuery: boolean;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenInQuery = options.tokenInQuery ?? false;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const parsedBase = new URL(base);
    if (!ALLOWED_PROTOCOL.test(parsedBase.protocol)) {
      throw new Error(`Unsupported protocol: ${parsedBase.protocol}`);
    }
    const filled = path.replace(PATH_PARAM, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return pathValue(key, value);
    });
    if (filled.includes("?") || filled.includes("#")) {
      throw new Error("Invalid characters in endpoint path");
    }
    if (filled.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(filled)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(base + (filled.startsWith("/") ? filled : `/${filled}`));
    if (url.origin !== parsedBase.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname.split("/").some((segment) => segment === "." || segment === "..")) {
      throw new Error("Path traversal detected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isDangerousKey(key)) {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, queryValue(value));
      }
    }
    if (this.tokenInQuery && this.accessToken !== undefined) {
      url.searchParams.set("token", this.accessToken);
    }
    return url;
  }

  /** Perform any operation of the API, resolving path/query/body parameters. */
  async request<T>(method: string, path: string, params: RequestParams = {}): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const { body, signal } = params;
    const payload = body === undefined ? undefined : serializeBody(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (isDangerousKey(key)) {
            continue;
          }
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !this.tokenInQuery) {
          headers.set("Access-Token", headerValue(this.accessToken));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const requested = parseRetryAfter(response.headers.get("Retry-After"));
    const delay = requested !== null && requested > 0 ? requested : this.baseDelayMs * (attempt + 1);
    return Math.min(delay, 2_000);
  }
}

const proto = OrchidClient.prototype as unknown as Record<string, unknown>;

for (const [, method, path, name, ...tail] of ROWS) {
  const keys = pathKeysOf(path);
  proto[name] = function dispatch(this: OrchidClient, ...args: readonly unknown[]): Promise<unknown> {
    const pathParams: Record<string, string> = {};
    keys.forEach((key, index) => {
      pathParams[key] = String(args[index]);
    });
    const query: Record<string, QueryValue> = {};
    const queryNames = tail.filter((entry) => entry !== "body");
    if (queryNames.length > 0) {
      const at = keys.length + tail.indexOf(queryNames[0] ?? "");
      const source = (args[at] ?? {}) as Record<string, QueryValue>;
      for (const argName of queryNames) {
        query[argName === "embedMetadata" ? "embed-metadata" : argName] = source[argName];
      }
    }
    let body: unknown;
    const bodyAt = tail.indexOf("body");
    if (bodyAt >= 0) {
      body = args[keys.length + bodyAt];
    }
    const options = (args[keys.length + tail.length] ?? {}) as RequestOptions;
    return this.request(method, path, { path: pathParams, query, body, signal: options.signal });
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Operation method names installed on the client, one per table row. */
export const OPERATION_METHODS: readonly string[] = ROWS.map((row) => row[3]);

/** Names of the convenience methods installed from the endpoint table. */
export const METHOD_NAMES = [
  "changePassword", "accountPlaces", "accountNewPlace", "accountTokens", "revokeToken",
  "accountUsers", "accountNewUser", "deleteUser", "getUser", "patchUser",
  "userMetadata", "patchUserMetadata", "login", "refresh", "resetPassword", "revoke",
  "device", "patchDevice", "addFunctionality", "deviceMetadata", "patchDeviceMetadata",
  "runDeviceAction", "deviceTags", "patchDeviceTags", "functionality", "patchFunctionality",
  "attributeValues", "attributeValue", "setAttribute", "functionalityMetadata",
  "patchFunctionalityMetadata", "runFunctionalityAction", "functionalityTags",
  "patchFunctionalityTags", "me", "patchMe", "deleteNotification", "notification",
  "patchNotification", "notificationMetadata", "patchNotificationMetadata", "places",
  "place", "patchPlace", "buses", "pairing", "openPairing", "placeDevices",
  "electricityAutonomy", "electricityFlows", "electricityFlowsSetup",
  "electricitySelfConsumption", "placeFunctionalities", "placeMetadata",
  "patchPlaceMetadata", "placeNotifications", "placeNewNotification", "placePrograms",
  "placeNewProgram", "runPlaceAction", "deleteProgram", "program", "patchProgram",
  "programLog", "programMetadata", "patchProgramMetadata", "runProgram",
] as const;

/** Name of one installed convenience method. */
export type OperationName = (typeof METHOD_NAMES)[number];

/** Typed convenience methods, one per OpenAPI operation, installed from `ROWS`. */
export interface OrchidClient
  extends Record<OperationName, (...args: readonly unknown[]) => Promise<unknown>> {}

/** Typed convenience methods, one per OpenAPI operation, installed from `ROWS`. */
export interface OrchidClient
  extends Record<OperationName, (...args: readonly unknown[]) => Promise<unknown>> {}
