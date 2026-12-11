import {
  SingleFlight,
  SecurityError,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  redactSecret,
} from "./security";
import type {
  CallParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  PathParams,
  QueryParams,
  RequestOptions,
} from "./models";
import { BODYLESS, CUSTOM, ROUTES, type GeneratedOperationId } from "./routes";
import type { RuleGroupRunInput, RuleResults } from "./resources";

/**
 * Zero-dependency TypeScript SDK for the Ritc API ("Rules in the Cloud").
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `setTimeout`.
 */

export type {
  CallParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  JsonPrimitive,
  JsonValue,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
} from "./models";

export type { RuleGroupRunInput } from "./resources";

/** 100% of the operations defined by the Ritc OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Signature shared by the generated operation methods. */
export type OperationMethod = (...args: unknown[]) => Promise<unknown>;

/** One generated operation method per generated operation id of the table. */
export type RitcOperations = { readonly [K in GeneratedOperationId]: OperationMethod };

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

const DEFAULT_BASE_URL = "https://api.ritc.io";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const MAX_RETRY_AFTER_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, ok: boolean): unknown {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name} (${match})`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
  });
}

/** `Retry-After` is either delta-seconds or an HTTP date; both are bounded. */
function retryAfterMs(header: string | null): number {
  if (header === null || header.length === 0) {
    return 0;
  }
  const seconds = Number(header);
  const wait = Number.isFinite(seconds) ? seconds * 1e3 : Date.parse(header) - Date.now();
  if (!Number.isFinite(wait) || wait <= 0) {
    return 0;
  }
  return Math.min(wait, MAX_RETRY_AFTER_MS);
}

/**
 * Typed client for the Ritc API.
 *
 * @example
 * const client = new RitcClient({ apiKey: process.env.RITC_API_KEY });
 * const channels = await client.listChannels();
 */
export class RitcClient {
  readonly baseUrl: string;
  private apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshAuth: (() => Promise<string>) | undefined;
  private readonly refreshFlight = new SingleFlight<string>();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshAuth = options.refreshAuth;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== "") {
        const key = assertSafeQueryKey(k);
        url.searchParams.set(key, assertSafeQueryValue(key, String(v)));
      }
    }
    return url;
  }

  /** Mask any credential the client currently holds. */
  private redact(input: string): string {
    return redactSecret(input, this.apiKey ? [this.apiKey] : []);
  }

  /**
   * Refresh the credential at most once for a burst of concurrent callers.
   *
   * The single-flight guard means N parallel 401s trigger exactly one refresh
   * call; every caller receives the same fresh token.
   */
  private refreshCredential(refresh: () => Promise<string>): Promise<string> {
    return this.refreshFlight.run(async () => {
      const next = await refresh();
      assertSafeHeader("Authorization", next);
      this.apiKey = next;
      return next;
    });
  }

  /** Execute any operation described by {@link SDK_ENDPOINTS}. */
  async request<T>(
    method: string,
    pathTemplate: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, params.path);
    const url = this.buildUrl(path, params.query);
    const body = params.body;
    const refresh = this.refreshAuth;
    const callerSignal = options.signal;
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = JSON.stringify(body);
    }
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new Error(`Request aborted by caller: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          assertSafeHeader("Authorization", this.apiKey);
          headers.set("Authorization", this.apiKey);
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
        if (response.status === 401 && !refreshed && refresh) {
          refreshed = true;
          try {
            await this.refreshCredential(refresh);
          } catch (error) {
            throw new ApiError(
              this.redact(error instanceof Error ? error.message : String(error)),
              401,
              undefined
            );
          }
          continue;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError || callerSignal?.aborted) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        callerSignal?.removeEventListener("abort", onAbort);
        clearTimeout(timer);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = retryAfterMs(response.headers.get("Retry-After"));
    return header > 0 ? header : this.baseDelayMs * (attempt + 1);
  }

  /** `POST /apps/rulegroup/run/{rule_id_list}` — run a rule group. */
  runRuleGroup(
    ruleIdList: string,
    params: { breakWhenRuleFires?: boolean; body?: RuleGroupRunInput } = {},
    o: RequestOptions = {}
  ): Promise<RuleResults[]> {
    return this.request(
      "POST",
      "/apps/rulegroup/run/{rule_id_list}",
      {
        path: { rule_id_list: ruleIdList },
        query: { break_when_rule_fires: params.breakWhenRuleFires },
        body: params.body,
      },
      o
    );
  }

  /** `POST /apps/rules/run` — run active app rules. */
  runApp(
    params: { breakWhenRuleFires?: boolean; body?: RuleGroupRunInput } = {},
    o: RequestOptions = {}
  ): Promise<RuleResults[]> {
    return this.request(
      "POST",
      "/apps/rules/run",
      { query: { break_when_rule_fires: params.breakWhenRuleFires }, body: params.body },
      o
    );
  }
}

/** The client carries the generated {@link RitcOperations} methods. */
export interface RitcClient extends RitcOperations {}

/** Prototype slot that holds a generated operation method. */
type GeneratedSlot = { [key: string]: OperationMethod };

/* One prototype method per table row that is not hand written. */
for (const [method, path, operationId] of ROUTES) {
  if (CUSTOM.includes(` ${operationId} `)) {
    continue;
  }
  const names = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  const withBody = (method === "POST" || method === "PATCH") && !BODYLESS.includes(` ${operationId} `);
  (RitcClient.prototype as unknown as GeneratedSlot)[operationId] = function (
    this: RitcClient,
    ...args: unknown[]
  ): Promise<unknown> {
    const pathParams: Record<string, string | number> = {};
    names.forEach((name, index) => {
      pathParams[name] = args[index] as string | number;
    });
    const body = withBody ? args[names.length] : undefined;
    const options = args[names.length + (withBody ? 1 : 0)] as RequestOptions | undefined;
    return this.request(method, path, { path: pathParams, body }, options ?? {});
  };
}

/** Convenience factory mirroring `new RitcClient(options)`. */
export function createClient(options: ClientOptions = {}): RitcClient {
  return new RitcClient(options);
}
