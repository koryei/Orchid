/**
 * Data-driven request engine: one compact route table drives every SDK method
 * and the whole transport (URL hardening, retries, redaction) lives in one class.
 */

import {
  MAX_BODY_CHARS,
  TokenSource,
  assertSafeBaseUrl,
  assertSafeQueryKey,
  fillPath,
  mergeHeaders,
  redactSecrets,
  sanitizeJson,
} from "./security";
import { ApiError } from "./models";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions, SkipTokenParams } from "./models";
import {
  CONNECTION,
  CONNECTIONS,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  GROUP_STORES,
  LINKS,
  OPS,
  PROVIDER,
  STORE,
  STORES,
} from "./paths";

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * One route: operation name, HTTP verb, index of the paging argument (`-1` when
 * the operation is not paged), index of the body argument (`-1` when the
 * operation has no body), path template and OpenAPI operation id.
 */
export type Route = readonly [string, string, number, number, string, string];

/**
 * Every operation of the OpenAPI document in document order. Path parameters
 * are always the leading arguments, so only paging and body slots are recorded.
 */
export const ROUTES: readonly Route[] = [
  ["listOperations", "GET", 0, -1, OPS, "Operations_List"],
  ["checkNameAvailability", "POST", -1, 1, `${PROVIDER}/checkNameAvailability`, "Operations_CheckNameAvailability"],
  ["listConfigurationStores", "GET", 1, -1, STORES, "ConfigurationStores_List"],
  ["listConfigurationStoresByResourceGroup", "GET", 2, -1, GROUP_STORES, "ConfigurationStores_ListByResourceGroup"],
  ["deleteConfigurationStore", "DELETE", -1, -1, STORE, "ConfigurationStores_Delete"],
  ["getConfigurationStore", "GET", -1, -1, STORE, "ConfigurationStores_Get"],
  ["updateConfigurationStore", "PATCH", -1, 3, STORE, "ConfigurationStores_Update"],
  ["createConfigurationStore", "PUT", -1, 3, STORE, "ConfigurationStores_Create"],
  ["listKeys", "POST", 3, -1, `${STORE}/ListKeys`, "ConfigurationStores_ListKeys"],
  ["regenerateKey", "POST", -1, 3, `${STORE}/RegenerateKey`, "ConfigurationStores_RegenerateKey"],
  ["listKeyValue", "POST", -1, 3, `${STORE}/listKeyValue`, "ConfigurationStores_ListKeyValue"],
  ["listPrivateEndpointConnections", "GET", -1, -1, CONNECTIONS, "PrivateEndpointConnections_ListByConfigurationStore"],
  ["deletePrivateEndpointConnection", "DELETE", -1, -1, CONNECTION, "PrivateEndpointConnections_Delete"],
  ["getPrivateEndpointConnection", "GET", -1, -1, CONNECTION, "PrivateEndpointConnections_Get"],
  ["createOrUpdatePrivateEndpointConnection", "PUT", -1, 4, CONNECTION, "PrivateEndpointConnections_CreateOrUpdate"],
  ["listPrivateLinkResources", "GET", -1, -1, LINKS, "PrivateLinkResources_ListByConfigurationStore"],
  ["getPrivateLinkResource", "GET", -1, -1, `${LINKS}/{groupName}`, "PrivateLinkResources_Get"],
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, secrets: readonly (string | undefined)[]): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_BODY_CHARS) {
    throw new ApiError("Response body too large", 0, undefined);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(redactSecrets("Malformed JSON response", secrets), 200, undefined);
    }
    return text;
  }
  try {
    return sanitizeJson(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON payload";
    throw new ApiError(redactSecrets(message, secrets), ok ? 200 : 0, undefined);
  }
}

/** Runtime engine behind the public client type. */
export class Engine {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly origin: string;
  private readonly tokens: TokenSource;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/$/, "");
    this.origin = new URL(this.baseUrl).origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokens = new TokenSource(options.token, options.tokenProvider);
    this.headers = options.headers === undefined ? {} : mergeHeaders(options.headers);
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\\\u0000-\u001f]/.test(path)) {
      throw new Error("Invalid characters in request path");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(query ?? {})) {
      assertSafeQueryKey(key);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one request through the hardened transport. */
  async send(method: string, path: string, options: SendOptions): Promise<unknown> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));
    const retries = this.maxRetries;

    for (let n = 0; ; n += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.tokens.get();
        const secrets = [...this.tokens.secrets(), token];
        const headers = new Headers(mergeHeaders(this.headers, { Accept: "application/json" }));
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, secrets);
        if (response.ok) {
          return parsed;
        }
        if (n < retries && (response.status === 429 || response.status >= 502)) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (n + 1));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (n < retries) {
          await sleep(this.baseDelayMs * (n + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(message, this.tokens.secrets()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

const proto = Engine.prototype as unknown as Record<string, unknown>;
for (const [name, method, paging, body, template] of ROUTES) {
  proto[name] = async function (this: Engine, ...args: readonly unknown[]): Promise<unknown> {
    const path: Record<string, string> = {};
    const names = (template.match(/\{(\w+)\}/g) ?? []).map((token) => token.slice(1, -1));
    names.forEach((key, i) => {
      path[key] = String(args[i]);
    });
    const options = args[paging < 0 ? (body < 0 ? names.length : body + 1) : paging] as RequestOptions | undefined;
    return this.send(method, fillPath(template, path), {
      query: paging < 0 ? undefined : { "$skipToken": (options as SkipTokenParams | undefined)?.skipToken },
      body: body < 0 ? undefined : args[body],
      signal: options?.signal,
    });
  };
}
