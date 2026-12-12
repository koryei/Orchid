import type { ChimeMethods, ClientOptions, FetchLike, QueryValue, RequestOptions } from "./types";

export * from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const I = "/app-instances";
const U = "/app-instance-users";
const B = "/app-instance-bots";
const A = "{appInstanceArn}";
const UA = "{appInstanceUserArn}";
const BA = "{appInstanceBotArn}";
const E = "{endpointId}";

/** Compact `[method, path, operationId]` route table backing {@link SDK_ENDPOINTS}. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", I, "CreateAppInstance"],
  ["GET", I, "ListAppInstances"],
  ["POST", `${I}/${A}/admins`, "CreateAppInstanceAdmin"],
  ["GET", `${I}/${A}/admins`, "ListAppInstanceAdmins"],
  ["POST", B, "CreateAppInstanceBot"],
  ["POST", U, "CreateAppInstanceUser"],
  ["DELETE", `${I}/${A}`, "DeleteAppInstance"],
  ["GET", `${I}/${A}`, "DescribeAppInstance"],
  ["PUT", `${I}/${A}`, "UpdateAppInstance"],
  ["DELETE", `${I}/${A}/admins/{appInstanceAdminArn}`, "DeleteAppInstanceAdmin"],
  ["GET", `${I}/${A}/admins/{appInstanceAdminArn}`, "DescribeAppInstanceAdmin"],
  ["DELETE", `${B}/${BA}`, "DeleteAppInstanceBot"],
  ["GET", `${B}/${BA}`, "DescribeAppInstanceBot"],
  ["PUT", `${B}/${BA}`, "UpdateAppInstanceBot"],
  ["DELETE", `${U}/${UA}`, "DeleteAppInstanceUser"],
  ["GET", `${U}/${UA}`, "DescribeAppInstanceUser"],
  ["PUT", `${U}/${UA}`, "UpdateAppInstanceUser"],
  ["DELETE", `${U}/${UA}/endpoints/${E}`, "DeregisterAppInstanceUserEndpoint"],
  ["GET", `${U}/${UA}/endpoints/${E}`, "DescribeAppInstanceUserEndpoint"],
  ["PUT", `${U}/${UA}/endpoints/${E}`, "UpdateAppInstanceUserEndpoint"],
  ["GET", `${I}/${A}/retention-settings`, "GetAppInstanceRetentionSettings"],
  ["PUT", `${I}/${A}/retention-settings`, "PutAppInstanceRetentionSettings"],
  ["GET", `${B}#app-instance-arn`, "ListAppInstanceBots"],
  ["GET", `${U}/${UA}/endpoints`, "ListAppInstanceUserEndpoints"],
  ["POST", `${U}/${UA}/endpoints`, "RegisterAppInstanceUserEndpoint"],
  ["GET", `${U}#app-instance-arn`, "ListAppInstanceUsers"],
  ["GET", "/tags#arn", "ListTagsForResource"],
  ["PUT", `${U}/${UA}/expiration-settings`, "PutAppInstanceUserExpirationSettings"],
  ["POST", "/tags#operation=tag-resource", "TagResource"],
  ["POST", "/tags#operation=untag-resource", "UntagResource"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Error thrown for non-2xx responses. */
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

const RETRY = [429, 500, 502, 503, 504];
const UNSAFE = /[%\\?#\u0000-\u001f\u007f]/;
const DOTS = /^\.+$/;
const CRLF = /[\r\n\u0000]/;
const TAG = "/tags#operation=";

/** True for keys that could pollute a prototype. */
function unsafe(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

/** Fill `{placeholder}` slots of a path template with encoded, validated values. */
function fill(template: string, params: Readonly<Record<string, unknown>>): string {
  return template.replace(/\{([^}]+)\}/g, (_m: string, k: string) => {
    const v = Object.prototype.hasOwnProperty.call(params, k) ? params[k] : undefined;
    if (v === undefined || v === "") {
      throw new Error(`Missing path parameter: ${k}`);
    }
    const s = String(v);
    if (UNSAFE.test(s) || DOTS.test(s)) {
      throw new Error(`Invalid path parameter: ${k}`);
    }
    return encodeURIComponent(s);
  });
}

/** Wire names of query parameters that differ from the input field names. */
const QUERY: Readonly<Record<string, string>> = {
  maxResults: "max-results",
  nextToken: "next-token",
  appInstanceArn: "app-instance-arn",
};

function parse(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

type Method = (this: ChimeIdentityClient, input: unknown, options?: RequestOptions) => Promise<unknown>;

/**
 * Typed client for the Amazon Chime SDK Identity API.
 *
 * @example
 * const client = new ChimeIdentityClient({ region: "eu-west-1" });
 * const { AppInstanceArn } = await client.createAppInstance({
 *   Name: "my-app-instance",
 *   ClientRequestToken: "token-1",
 * });
 */
export class ChimeIdentityClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? "us-east-1";
    this.baseUrl = options.baseUrl ?? `https://identity-chime.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths may carry a `#parameter` URI-template marker; it is dropped
   * from the request target because the parameter travels in the query string.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    if (path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) {
      throw new Error("Invalid path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const raw = path.split("#")[0] ?? path;
    const url = new URL(`${base}${raw.startsWith("/") ? raw : `/${raw}`}`);
    if (url.origin !== origin.origin) {
      throw new Error("SSRF blocked");
    }
    const record: Readonly<Record<string, QueryValue>> = query ?? {};
    for (const k of Object.keys(record)) {
      if (!Object.prototype.hasOwnProperty.call(record, k)) {
        continue;
      }
      if (unsafe(k)) {
        throw new Error("Blocked unsafe parameter name");
      }
      const v = record[k];
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(QUERY[k] ?? k, String(v));
      }
    }
    return url;
  }

  /** Render a path template such as `/app-instances/{appInstanceArn}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return fill(template, params);
  }

  /** Dispatch one route-table row: path params, optional query or JSON body, retries. */
  async x(
    index: number,
    input: Readonly<Record<string, unknown>> = {},
    options?: RequestOptions
  ): Promise<unknown> {
    const route = ROUTES[index] ?? ["GET", "/", ""];
    const method = route[0];
    const template = route[1];
    const path = fill(template, input);
    const fields: Record<string, unknown> = {};
    for (const k of Object.keys(input)) {
      if (!template.includes(`{${k}}`)) {
        fields[k] = input[k];
      }
    }
    let query: Record<string, QueryValue> | undefined;
    if (method === "GET") {
      query = {};
      for (const k of Object.keys(fields)) {
        query[QUERY[k] ?? k] = fields[k] as QueryValue;
      }
    } else if (template.startsWith(TAG)) {
      query = { operation: template.slice(TAG.length) };
    }
    const url = this.buildUrl(path, query);
    const payload = method === "GET" ? undefined : JSON.stringify(fields);

    const merged: Record<string, string> = {};
    for (const source of [this.headers, options?.headers ?? {}]) {
      for (const k of Object.keys(source)) {
        if (!Object.prototype.hasOwnProperty.call(source, k)) {
          continue;
        }
        if (unsafe(k)) {
          throw new Error("Blocked unsafe header name");
        }
        if (CRLF.test(k)) {
          throw new Error("Invalid CRLF sequence in header name");
        }
        const v = source[k] as string;
        if (CRLF.test(v)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        merged[k] = v;
      }
    }

    const caller = options?.signal;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (caller?.aborted) {
        throw caller.reason instanceof Error ? caller.reason : new Error("aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      caller?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers(merged);
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parse(await response.text());
        if (response.ok) {
          return parsed;
        }
        if (RETRY.includes(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await wait(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`${response.status} ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || caller?.aborted) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await wait(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forward);
      }
    }

    throw new Error(`${method} ${path}`);
  }
}

/** The client also exposes one typed method per route-table row. */
export interface ChimeIdentityClient extends ChimeMethods {}

const methods = ChimeIdentityClient.prototype as unknown as Record<string, Method>;
for (const [index, route] of ROUTES.entries()) {
  const id = route[2];
  methods[id.charAt(0).toLowerCase() + id.slice(1)] = function (input, options) {
    return this.x(index, (input ?? {}) as Record<string, unknown>, options);
  };
}

/** Convenience factory mirroring `new ChimeIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): ChimeIdentityClient {
  return new ChimeIdentityClient(options);
}
