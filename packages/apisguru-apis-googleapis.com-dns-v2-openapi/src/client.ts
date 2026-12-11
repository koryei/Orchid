/**
 * Zero-dependency TypeScript SDK for the Google Cloud DNS API v2.
 *
 * One generic request function drives every operation: each endpoint is a
 * single compact row `"METHOD /path"` in {@link SDK_ENDPOINTS}, and the typed
 * client methods are generated from those rows, so the whole surface stays
 * table-driven, tree-shakeable and small.
 */
import {
  assertSafeInput,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathParam,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Free-form JSON object used for request/response payloads. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters accepted by every operation. */
export type QueryMap = Readonly<Record<string, QueryValue>>;

/** Values substituted into `{placeholders}` of an endpoint path. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  /** Query-string parameters. */
  query?: QueryMap;
  /** JSON request body for mutating operations. */
  body?: JsonObject;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link CloudDnsClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://dns.googleapis.com`. */
  baseUrl?: string;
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

/** OAuth / API-key credentials applied to every request. */
export interface AuthOptions {
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
}

/** A Cloud DNS project resource. */
export interface Project extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly number?: string;
}

/** A Cloud DNS managed zone. */
export interface ManagedZone extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly dnsName?: string;
  readonly visibility?: "PUBLIC" | "PRIVATE";
}

/** A set of record additions and deletions applied atomically. */
export interface Change extends JsonObject {
  readonly id?: string;
  readonly status?: "PENDING" | "DONE";
  readonly additions?: readonly ResourceRecordSet[];
  readonly deletions?: readonly ResourceRecordSet[];
}

/** A unit of data returned by the DNS servers. */
export interface ResourceRecordSet extends JsonObject {
  readonly name?: string;
  readonly type?: string;
  readonly ttl?: number;
  readonly rrdatas?: readonly string[];
}

/** A DNSSEC key pair. */
export interface DnsKey extends JsonObject {
  readonly id?: string;
  readonly algorithm?: string;
  readonly keyTag?: number;
  readonly type?: "KEY_SIGNING" | "ZONE_SIGNING";
}

/** An asynchronous mutation record. */
export interface Operation extends JsonObject {
  readonly id?: string;
  readonly status?: "PENDING" | "DONE";
  readonly type?: string;
}

/** A DNS policy applied to VPC networks. */
export interface Policy extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly enableLogging?: boolean;
}

/** A response policy applied to VPC networks. */
export interface ResponsePolicy extends JsonObject {
  readonly id?: string;
  readonly responsePolicyName?: string;
}

/** A selector applied to matching DNS queries. */
export interface ResponsePolicyRule extends JsonObject {
  readonly ruleName?: string;
  readonly dnsName?: string;
  readonly behavior?: "BEHAVIOR_UNSPECIFIED" | "BYPASS_RESPONSE_POLICY";
}

/** An IAM policy document. */
export interface GoogleIamV1Policy extends JsonObject {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonObject[];
}

/** Envelope shared by every paginated list response. */
export interface ListResponse extends JsonObject {
  readonly kind?: string;
  readonly nextPageToken?: string;
}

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

const DEFAULT_BASE_URL = "https://dns.googleapis.com";
const RETRYABLE = new Set([429, 502, 503, 504]);

/** Project/location root shared by most operations. */
const P = "/dns/v2/projects/{project}/locations/{location}";

/**
 * 100% of the operations defined in the OpenAPI document, one row each:
 * `"METHOD /path operationId"`.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  [
    `GET ${P} dns.projects.get`,
    `GET ${P}/managedZones dns.managedZones.list`,
    `POST ${P}/managedZones dns.managedZones.create`,
    `DELETE ${P}/managedZones/{managedZone} dns.managedZones.delete`,
    `GET ${P}/managedZones/{managedZone} dns.managedZones.get`,
    `PATCH ${P}/managedZones/{managedZone} dns.managedZones.patch`,
    `PUT ${P}/managedZones/{managedZone} dns.managedZones.update`,
    `GET ${P}/managedZones/{managedZone}/changes dns.changes.list`,
    `POST ${P}/managedZones/{managedZone}/changes dns.changes.create`,
    `GET ${P}/managedZones/{managedZone}/changes/{changeId} dns.changes.get`,
    `GET ${P}/managedZones/{managedZone}/dnsKeys dns.dnsKeys.list`,
    `GET ${P}/managedZones/{managedZone}/dnsKeys/{dnsKeyId} dns.dnsKeys.get`,
    `GET ${P}/managedZones/{managedZone}/operations dns.managedZoneOperations.list`,
    `GET ${P}/managedZones/{managedZone}/operations/{operation} dns.managedZoneOperations.get`,
    `GET ${P}/managedZones/{managedZone}/rrsets dns.resourceRecordSets.list`,
    `POST ${P}/managedZones/{managedZone}/rrsets dns.resourceRecordSets.create`,
    `DELETE ${P}/managedZones/{managedZone}/rrsets/{name}/{type} dns.resourceRecordSets.delete`,
    `GET ${P}/managedZones/{managedZone}/rrsets/{name}/{type} dns.resourceRecordSets.get`,
    `PATCH ${P}/managedZones/{managedZone}/rrsets/{name}/{type} dns.resourceRecordSets.patch`,
    `GET ${P}/policies dns.policies.list`,
    `POST ${P}/policies dns.policies.create`,
    `DELETE ${P}/policies/{policy} dns.policies.delete`,
    `GET ${P}/policies/{policy} dns.policies.get`,
    `PATCH ${P}/policies/{policy} dns.policies.patch`,
    `PUT ${P}/policies/{policy} dns.policies.update`,
    `GET ${P}/responsePolicies dns.responsePolicies.list`,
    `POST ${P}/responsePolicies dns.responsePolicies.create`,
    `DELETE ${P}/responsePolicies/{responsePolicy} dns.responsePolicies.delete`,
    `GET ${P}/responsePolicies/{responsePolicy} dns.responsePolicies.get`,
    `PATCH ${P}/responsePolicies/{responsePolicy} dns.responsePolicies.patch`,
    `PUT ${P}/responsePolicies/{responsePolicy} dns.responsePolicies.update`,
    `GET ${P}/responsePolicies/{responsePolicy}/rules dns.responsePolicyRules.list`,
    `POST ${P}/responsePolicies/{responsePolicy}/rules dns.responsePolicyRules.create`,
    `DELETE ${P}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule} dns.responsePolicyRules.delete`,
    `GET ${P}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule} dns.responsePolicyRules.get`,
    `PATCH ${P}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule} dns.responsePolicyRules.patch`,
    `PUT ${P}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule} dns.responsePolicyRules.update`,
    `POST /dns/v2/{resource}:getIamPolicy dns.managedZones.getIamPolicy`,
    `POST /dns/v2/{resource}:setIamPolicy dns.managedZones.setIamPolicy`,
    `POST /dns/v2/{resource}:testIamPermissions dns.managedZones.testIamPermissions`,
  ] as const
).map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

/** Method names of every `{placeholder}` in an endpoint path. */
export function pathParamsOf(path: string): readonly string[] {
  return Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");
}

/** `dns.managedZones.list` → `managedZonesList` (camelCase method name). */
export function methodNameOf(operationId: string): string {
  const tail = operationId.split(".").slice(1).join("_");
  const words = tail.replace(/[^A-Za-z0-9]+/g, " ").split(" ").filter((word) => word.length > 0);
  return words
    .map((word, index) =>
      index === 0 ? word.charAt(0).toLowerCase() + word.slice(1) : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join("");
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
      throw new ApiError("Malformed JSON response", 200, text.length);
    }
    return text;
  }
}

/** Typed client for the Google Cloud DNS API v2. */
export class CloudDnsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly secrets: readonly (string | undefined)[];
  private readonly apiKey: string | undefined;

  constructor(options: ClientOptions & AuthOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.apiKey = options.apiKey;
    this.secrets = [options.apiKey, options.token];
    if (options.token) {
      headers["Authorization"] = `Bearer ${options.token}`;
    }
    this.headers = headers;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: PathParams = {}, query?: QueryMap): URL {
    const base = parseBaseUrl(this.baseUrl);
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    let url: URL;
    try {
      url = new URL(`${base.origin}${basePath}${relative}`);
    } catch {
      throw new Error("Malformed request URL");
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey) {
      url.searchParams.set("key", sanitizeQueryValue(this.apiKey));
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(value));
      }
    }
    return url;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** The single generic request function behind every endpoint. */
  async call<T = JsonObject>(
    method: string,
    path: string,
    pathParams: PathParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    let payload: string | undefined;
    if (options.body !== undefined) {
      assertSafeInput(options.body);
      payload = JSON.stringify(sanitizeJson(options.body));
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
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
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(message, this.secrets));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Typed surface generated from {@link SDK_ENDPOINTS}. */
export interface CloudDnsApi {
  [method: string]: (
    params: Record<string, string | number>,
    options?: RequestOptions
  ) => Promise<JsonObject>;
}

/** Attach one typed method per endpoint row to the client. */
export function createClient(options: ClientOptions & AuthOptions = {}): CloudDnsClient & CloudDnsApi {
  const client = new CloudDnsClient(options);
  const api = client as CloudDnsClient & CloudDnsApi;
  for (const { method, path, operationId } of SDK_ENDPOINTS) {
    const names = pathParamsOf(path);
    api[methodNameOf(operationId)] = (params, callOptions) => {
      const pathParams: Record<string, string | number> = {};
      for (const name of names) {
        const value = params[name];
        if (value === undefined) {
          throw new Error(`Missing required path parameter: ${name}`);
        }
        pathParams[name] = value;
      }
      return client.call<JsonObject>(method, path, pathParams, callOptions);
    };
  }
  return api;
}
