/**
 * Web-Standards-only HTTP transport shared by Azure resource-provider SDKs.
 *
 * Handles per-attempt `AbortController` timeouts, caller cancellation,
 * single-flight OAuth refresh on 401, retries for 429/502/503/504 and network
 * failures, a bounded `Retry-After` backoff and hardened response parsing.
 */
import {
  AscApiError,
  AscSingleFlight,
  ascAssertHeaderName,
  ascAssertJsonBudget,
  ascAssertQueryKey,
  ascFillPath,
  ascRedactDeep,
  ascRedactSecrets,
  ascSanitizeHeaderValue,
  ascSanitizeJsonValue,
  ASC_DEFAULT_JSON_LIMITS,
  type AscClientOptions,
  type AscFetchLike,
  type AscJsonLimits,
  type AscQueryValue,
  type AscSendOptions,
} from "./azure-security-center";

const ASC_DEFAULT_BASE_URL = "https://management.azure.com";
const ASC_DEFAULT_API_VERSION = "2015-06-01-preview";
const ASC_RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const ASC_MAX_QUERY_VALUE = 8_192;
const ASC_MAX_DELAY = 2_000;

/** True when the caller's signal has already been aborted. */
function ascIsAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function ascSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function ascMessageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed";
}

/**
 * Hardened transport for an Azure management API.
 *
 * Every untrusted input (path parameters, query keys, header values, bodies
 * and response payloads) passes through the shared security primitives.
 */
export class AscTransport {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly flight: AscSingleFlight<string> | null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly maxDelay: number;
  private readonly limits: AscJsonLimits;
  private readonly fetchFn: AscFetchLike;

  constructor(options: AscClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? ASC_DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? ASC_DEFAULT_API_VERSION;
    this.token = options.token;
    this.flight = options.refreshToken ? new AscSingleFlight(options.refreshToken) : null;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = Math.max(0, options.maxRetries ?? 2);
    this.delay = Math.max(0, options.baseDelayMs ?? 50);
    this.maxDelay = Math.max(this.delay, options.maxDelayMs ?? ASC_MAX_DELAY);
    this.limits = {
      maxBytes: options.maxResponseBytes ?? ASC_DEFAULT_JSON_LIMITS.maxBytes,
      maxDepth: options.maxResponseDepth ?? ASC_DEFAULT_JSON_LIMITS.maxDepth,
    };
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Refuses non-HTTP(S) schemes, embedded credentials and any path that would
   * move the request to a different origin (SSRF / origin override).
   */
  buildUrl(path: string, query?: Record<string, AscQueryValue>): URL {
    const base = new URL(this.baseUrl.replace(/\/$/, ""));
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    const url = new URL(`${base.origin}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [rawKey, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const key = ascAssertQueryKey(rawKey);
      const text = String(value);
      if (text.length > ASC_MAX_QUERY_VALUE) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Bearer token currently used by the client (never logged). */
  private secrets(): readonly (string | undefined)[] {
    return [this.token];
  }

  /** Parse an untrusted response body under a size/depth budget. */
  private parse(text: string, ok: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      ascAssertJsonBudget(text, this.limits);
    } catch (error) {
      throw new AscApiError(ascRedactSecrets(ascMessageOf(error), this.secrets()), ok ? 200 : 0, undefined);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      if (ok) {
        throw new AscApiError("Malformed JSON response", 200, undefined);
      }
      return ascRedactSecrets(text, this.secrets());
    }
    try {
      return ascSanitizeJsonValue(parsed, this.limits.maxDepth);
    } catch (error) {
      throw new AscApiError(ascRedactSecrets(ascMessageOf(error), this.secrets()), ok ? 200 : 0, undefined);
    }
  }

  /**
   * Backoff for one attempt.
   *
   * A numeric `Retry-After` (delta seconds) wins, capped by `maxDelayMs`;
   * otherwise the exponential base delay `baseDelayMs * 2^attempt` is used.
   */
  private retryDelay(response: Response | undefined, attempt: number): number {
    const header = response?.headers.get("Retry-After") ?? null;
    const seconds = header === null ? Number.NaN : Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, this.maxDelay);
    }
    return Math.min(this.delay * 2 ** attempt, this.maxDelay);
  }

  /**
   * Transport entry point used by every generated operation method.
   *
   * @internal
   */
  async sendRequest<T>(method: string, path: string, options: AscSendOptions, isEmpty: boolean): Promise<T> {
    const abortError = (): Error =>
      new Error(ascRedactSecrets(`Request aborted (${method} ${path})`, this.secrets()));
    if (ascIsAborted(options.signal)) {
      throw abortError();
    }
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const body = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let response: Response | undefined;
      try {
        const headers = new Headers();
        for (const [rawName, value] of Object.entries(this.headers)) {
          headers.set(ascAssertHeaderName(rawName), ascSanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${ascSanitizeHeaderValue(this.token)}`);
        }

        response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();

        if (response.status === 401 && this.flight !== null && attempt < this.retries) {
          this.token = ascSanitizeHeaderValue(await this.flight.run());
          continue;
        }

        const data = this.parse(text, response.ok);

        if (response.ok) {
          return (isEmpty ? undefined : data) as T;
        }
        if (ASC_RETRYABLE_STATUS.has(response.status) && attempt < this.retries) {
          await ascSleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new AscApiError(
          ascRedactSecrets(`HTTP ${response.status} for ${method} ${path}`, this.secrets()),
          response.status,
          ascRedactDeep(data, this.secrets())
        );
      } catch (error) {
        if (error instanceof AscApiError) {
          throw error;
        }
        if (ascIsAborted(options.signal)) {
          throw abortError();
        }
        if (attempt < this.retries) {
          await ascSleep(this.retryDelay(response, attempt));
          continue;
        }
        const reason = timedOut ? `Request timed out after ${this.timeout}ms` : ascMessageOf(error);
        throw new Error(ascRedactSecrets(`${reason} (${method} ${path})`, this.secrets()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(ascRedactSecrets(`Request failed: ${method} ${path}`, this.secrets()));
  }
}

/**
 * Install one table-driven operation method per row on a client prototype.
 *
 * `flags` letters: `o` OData (`$filter`/`$select`/`$expand`), `f` `$filter`
 * only, `b` JSON request body, `v` void response.
 */
export function ascInstallOperations<T extends { sendRequest: AscTransport["sendRequest"] }>(
  prototype: Record<string, unknown>,
  rows: readonly (readonly [string, string, string])[]
): void {
  for (const [spec, operationId, flags] of rows) {
    const cut = spec.indexOf(" ");
    const method = spec.slice(0, cut);
    const template = spec.slice(cut + 1);
    const keys = [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
    const hasOData = flags.includes("o");
    const hasFilter = hasOData || flags.includes("f");
    const hasBody = flags.includes("b");
    const isEmpty = flags.includes("v");

    prototype[operationIdToMethod(operationId)] = async function generated(
      this: T,
      ...args: unknown[]
    ): Promise<unknown> {
      let at = keys.length;
      const values: Record<string, string | undefined> = {};
      keys.forEach((key, index) => {
        values[key] = args[index] === undefined ? undefined : String(args[index]);
      });
      const query: Record<string, AscQueryValue> = {};
      if (hasFilter) {
        const params = (args[at] ?? {}) as { filter?: string; select?: string; expand?: string };
        at += 1;
        query["$filter"] = params.filter;
        if (hasOData) {
          query["$select"] = params.select;
          query["$expand"] = params.expand;
        }
      }
      const body = hasBody ? args[at] : undefined;
      if (hasBody) {
        at += 1;
      }
      const options = (args[at] ?? {}) as { signal?: AbortSignal };
      return this.sendRequest(method, ascFillPath(template, values), { query, body, signal: options.signal }, isEmpty);
    };
  }
}

/** `Alerts_List` -> `alertsList`, used by the table installer. */
function operationIdToMethod(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}
