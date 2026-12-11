/**
 * Zero-dependency TypeScript SDK for the Google Cloud DNS API (v1) generated
 * from `specs/valid/apisguru-apis-googleapis.com-dns-v1-openapi.json`.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route row: `[method, path suffix, operation id, hasRequestBody]`. */
type OpRow = readonly [method: string, suffix: string, op: string, body?: true];

const PROJECT_ROOT = "/dns/v1/projects/{project}";
const RESOURCE_ROOT = "/dns/v1/{resource}";

/** Expand a compressed path suffix: `:x` hangs off the IAM resource root. */
function expandPath(suffix: string): string {
  return suffix.charAt(0) === ":" ? RESOURCE_ROOT + suffix : PROJECT_ROOT + suffix;
}

/** Every operation of the OpenAPI document, stored once in a compact table. */
const OPS: readonly OpRow[] = [
  ["GET", "", "projects.get"],
  ["GET", "/managedZones", "managedZones.list"],
  ["POST", "/managedZones", "managedZones.create", true],
  ["DELETE", "/managedZones/{managedZone}", "managedZones.delete"],
  ["GET", "/managedZones/{managedZone}", "managedZones.get"],
  ["PATCH", "/managedZones/{managedZone}", "managedZones.patch", true],
  ["PUT", "/managedZones/{managedZone}", "managedZones.update", true],
  ["GET", "/managedZones/{managedZone}/changes", "changes.list"],
  ["POST", "/managedZones/{managedZone}/changes", "changes.create", true],
  ["GET", "/managedZones/{managedZone}/changes/{changeId}", "changes.get"],
  ["GET", "/managedZones/{managedZone}/dnsKeys", "dnsKeys.list"],
  ["GET", "/managedZones/{managedZone}/dnsKeys/{dnsKeyId}", "dnsKeys.get"],
  ["GET", "/managedZones/{managedZone}/operations", "managedZoneOperations.list"],
  ["GET", "/managedZones/{managedZone}/operations/{operation}", "managedZoneOperations.get"],
  ["GET", "/managedZones/{managedZone}/rrsets", "resourceRecordSets.list"],
  ["POST", "/managedZones/{managedZone}/rrsets", "resourceRecordSets.create", true],
  ["DELETE", "/managedZones/{managedZone}/rrsets/{name}/{type}", "resourceRecordSets.delete"],
  ["GET", "/managedZones/{managedZone}/rrsets/{name}/{type}", "resourceRecordSets.get"],
  ["PATCH", "/managedZones/{managedZone}/rrsets/{name}/{type}", "resourceRecordSets.patch", true],
  ["GET", "/policies", "policies.list"],
  ["POST", "/policies", "policies.create", true],
  ["DELETE", "/policies/{policy}", "policies.delete"],
  ["GET", "/policies/{policy}", "policies.get"],
  ["PATCH", "/policies/{policy}", "policies.patch", true],
  ["PUT", "/policies/{policy}", "policies.update", true],
  ["GET", "/responsePolicies", "responsePolicies.list"],
  ["POST", "/responsePolicies", "responsePolicies.create", true],
  ["DELETE", "/responsePolicies/{responsePolicy}", "responsePolicies.delete"],
  ["GET", "/responsePolicies/{responsePolicy}", "responsePolicies.get"],
  ["PATCH", "/responsePolicies/{responsePolicy}", "responsePolicies.patch", true],
  ["PUT", "/responsePolicies/{responsePolicy}", "responsePolicies.update", true],
  ["GET", "/responsePolicies/{responsePolicy}/rules", "responsePolicyRules.list"],
  ["POST", "/responsePolicies/{responsePolicy}/rules", "responsePolicyRules.create", true],
  ["DELETE", "/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", "responsePolicyRules.delete"],
  ["GET", "/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", "responsePolicyRules.get"],
  ["PATCH", "/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", "responsePolicyRules.patch", true],
  ["PUT", "/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", "responsePolicyRules.update", true],
  ["POST", ":getIamPolicy", "managedZones.getIamPolicy", true],
  ["POST", ":setIamPolicy", "managedZones.setIamPolicy", true],
  ["POST", ":testIamPermissions", "managedZones.testIamPermissions", true],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, suffix, op]) => ({
  method,
  path: expandPath(suffix),
  operationId: `dns.${op}`,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/**
 * A loosely typed JSON object as returned by (or sent to) the Cloud DNS API.
 * Every model below narrows this base with the documented OpenAPI fields.
 */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A JSON value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Quotas assigned to a project (`Quota`). */
export interface Quota extends JsonObject {
  readonly managedZones?: number;
  readonly rrsetsPerManagedZone?: number;
  readonly dnsKeysPerManagedZone?: number;
  readonly policies?: number;
  readonly responsePolicies?: number;
}

/** A project resource (`Project`). */
export interface Project extends JsonObject {
  readonly id?: string;
  readonly number?: string;
  readonly kind?: string;
  readonly quota?: Quota;
}

/** A DNS zone hosted by Cloud DNS (`ManagedZone`). */
export interface ManagedZone extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly dnsName?: string;
  readonly description?: string;
  readonly creationTime?: string;
  readonly nameServerSet?: string;
  readonly nameServers?: readonly string[];
  readonly visibility?: "public" | "private";
  readonly kind?: string;
  readonly labels?: Record<string, string>;
  readonly dnssecConfig?: JsonObject;
  readonly forwardingConfig?: JsonObject;
  readonly peeringConfig?: JsonObject;
  readonly privateVisibilityConfig?: JsonObject;
  readonly cloudLoggingConfig?: JsonObject;
  readonly reverseLookupConfig?: JsonObject;
  readonly serviceDirectoryConfig?: JsonObject;
}

/** A unit of data returned by the DNS servers (`ResourceRecordSet`). */
export interface ResourceRecordSet extends JsonObject {
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly ttl?: number;
  readonly rrdatas?: readonly string[];
  readonly signatureRrdatas?: readonly string[];
  readonly routingPolicy?: JsonObject;
}

/** A set of record additions and deletions applied atomically (`Change`). */
export interface Change extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly status?: "pending" | "done";
  readonly isServing?: boolean;
  readonly startTime?: string;
  readonly additions?: readonly ResourceRecordSet[];
  readonly deletions?: readonly ResourceRecordSet[];
}

/** A DNSSEC key pair (`DnsKey`). */
export interface DnsKey extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly algorithm?: string;
  readonly type?: "keySigning" | "zoneSigning";
  readonly keyLength?: number;
  readonly keyTag?: number;
  readonly publicKey?: string;
  readonly isActive?: boolean;
  readonly creationTime?: string;
  readonly description?: string;
  readonly digests?: readonly JsonObject[];
}

/** A successful mutation performed on a Cloud DNS resource (`Operation`). */
export interface Operation extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly type?: string;
  readonly status?: "pending" | "done";
  readonly user?: string;
  readonly startTime?: string;
  readonly zoneContext?: JsonObject;
  readonly dnsKeyContext?: JsonObject;
}

/** A collection of DNS rules applied to VPC resources (`Policy`). */
export interface Policy extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly kind?: string;
  readonly enableInboundForwarding?: boolean;
  readonly enableLogging?: boolean;
  readonly networks?: readonly JsonObject[];
  readonly alternativeNameServerConfig?: JsonObject;
}

/** A response policy applied to queries from VPC networks (`ResponsePolicy`). */
export interface ResponsePolicy extends JsonObject {
  readonly id?: string;
  readonly responsePolicyName?: string;
  readonly description?: string;
  readonly kind?: string;
  readonly labels?: Record<string, string>;
  readonly networks?: readonly JsonObject[];
  readonly gkeClusters?: readonly JsonObject[];
}

/** A selector applying its behaviour to matching queries (`ResponsePolicyRule`). */
export interface ResponsePolicyRule extends JsonObject {
  readonly ruleName?: string;
  readonly dnsName?: string;
  readonly kind?: string;
  readonly behavior?: "behaviorUnspecified" | "bypassResponsePolicy";
  readonly localData?: JsonObject;
}

/** An IAM policy (`GoogleIamV1Policy`). */
export interface IamPolicy extends JsonObject {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonObject[];
  readonly auditConfigs?: readonly JsonObject[];
}

/** Permissions a caller holds on a resource (`GoogleIamV1TestIamPermissionsResponse`). */
export interface TestIamPermissionsResponse extends JsonObject {
  readonly permissions?: readonly string[];
}

/** Paginated list envelope shared by the collection endpoints. */
export interface ListResponse<T> extends JsonObject {
  readonly kind?: string;
  readonly header?: JsonObject;
  readonly nextPageToken?: string;
  readonly [key: string]: unknown | T;
}

/** Constructor options for {@link DnsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Per-call options: optional query parameters and an abort signal. */
export interface CallOptions {
  /** Extra query-string parameters (e.g. `maxResults`, `pageToken`, `alt`). */
  readonly query?: Record<string, QueryValue>;
  /** Caller owned abort signal forwarded to the request. */
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://dns.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(raw: PathValue, allowSlashes: boolean): string {
  const value = String(raw);
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  const segments = allowSlashes ? value.split("/") : [value];
  return segments
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === ".." || segment.includes("\\")) {
        throw new Error(`Unsafe path parameter: ${value}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

/**
 * Typed client for the Google Cloud DNS API v1.
 *
 * @example
 * const client = new DnsClient();
 * const zones = await client.managedZonesList("my-project");
 */
export class DnsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    query?: Record<string, QueryValue>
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
      return encodePathValue(value, key === "resource" || key === "name");
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Perform one operation with retries, timeouts and abort forwarding. */
  async call<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    options: CallOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** One generated operation method. */
type GeneratedMethod = (this: DnsClient, ...args: unknown[]) => Promise<unknown>;

const proto = DnsClient.prototype as unknown as Record<string, GeneratedMethod>;

for (const [method, suffix, op, hasBody] of OPS) {
  const path = expandPath(suffix);
  const dot = op.indexOf(".");
  const action = op.slice(dot + 1);
  const name = op.slice(0, dot) + action.charAt(0).toUpperCase() + action.slice(1);
  const keys: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    keys.push(match[1] as string);
  }
  proto[name] = function (this: DnsClient, ...args: unknown[]): Promise<unknown> {
    const params: Record<string, PathValue> = {};
    for (let index = 0; index < keys.length; index += 1) {
      params[keys[index] as string] = args[index] as PathValue;
    }
    return this.call<unknown>(
      method,
      path,
      params,
      (args[keys.length + (hasBody ? 1 : 0)] as CallOptions | undefined) ?? {},
      hasBody ? args[keys.length] : undefined
    );
  };
}

/** Typed operation surface generated from {@link OPS}. */
export interface DnsClient {
  projectsGet(project: string, options?: CallOptions): Promise<Project>;
  managedZonesList(project: string, options?: CallOptions): Promise<ListResponse<ManagedZone>>;
  managedZonesCreate(project: string, body: ManagedZone, options?: CallOptions): Promise<ManagedZone>;
  managedZonesDelete(project: string, managedZone: string, options?: CallOptions): Promise<void>;
  managedZonesGet(project: string, managedZone: string, options?: CallOptions): Promise<ManagedZone>;
  managedZonesPatch(project: string, managedZone: string, body: ManagedZone, options?: CallOptions): Promise<Operation>;
  managedZonesUpdate(project: string, managedZone: string, body: ManagedZone, options?: CallOptions): Promise<Operation>;
  changesList(project: string, managedZone: string, options?: CallOptions): Promise<ListResponse<Change>>;
  changesCreate(project: string, managedZone: string, body: Change, options?: CallOptions): Promise<Change>;
  changesGet(project: string, managedZone: string, changeId: string, options?: CallOptions): Promise<Change>;
  dnsKeysList(project: string, managedZone: string, options?: CallOptions): Promise<ListResponse<DnsKey>>;
  dnsKeysGet(project: string, managedZone: string, dnsKeyId: string, options?: CallOptions): Promise<DnsKey>;
  managedZoneOperationsList(project: string, managedZone: string, options?: CallOptions): Promise<ListResponse<Operation>>;
  managedZoneOperationsGet(project: string, managedZone: string, operation: string, options?: CallOptions): Promise<Operation>;
  resourceRecordSetsList(project: string, managedZone: string, options?: CallOptions): Promise<ListResponse<ResourceRecordSet>>;
  resourceRecordSetsCreate(project: string, managedZone: string, body: ResourceRecordSet, options?: CallOptions): Promise<ResourceRecordSet>;
  resourceRecordSetsDelete(project: string, managedZone: string, name: string, type: string, options?: CallOptions): Promise<JsonObject>;
  resourceRecordSetsGet(project: string, managedZone: string, name: string, type: string, options?: CallOptions): Promise<ResourceRecordSet>;
  resourceRecordSetsPatch(project: string, managedZone: string, name: string, type: string, body: ResourceRecordSet, options?: CallOptions): Promise<ResourceRecordSet>;
  policiesList(project: string, options?: CallOptions): Promise<ListResponse<Policy>>;
  policiesCreate(project: string, body: Policy, options?: CallOptions): Promise<Policy>;
  policiesDelete(project: string, policy: string, options?: CallOptions): Promise<void>;
  policiesGet(project: string, policy: string, options?: CallOptions): Promise<Policy>;
  policiesPatch(project: string, policy: string, body: Policy, options?: CallOptions): Promise<JsonObject>;
  policiesUpdate(project: string, policy: string, body: Policy, options?: CallOptions): Promise<JsonObject>;
  responsePoliciesList(project: string, options?: CallOptions): Promise<ListResponse<ResponsePolicy>>;
  responsePoliciesCreate(project: string, body: ResponsePolicy, options?: CallOptions): Promise<ResponsePolicy>;
  responsePoliciesDelete(project: string, responsePolicy: string, options?: CallOptions): Promise<void>;
  responsePoliciesGet(project: string, responsePolicy: string, options?: CallOptions): Promise<ResponsePolicy>;
  responsePoliciesPatch(project: string, responsePolicy: string, body: ResponsePolicy, options?: CallOptions): Promise<JsonObject>;
  responsePoliciesUpdate(project: string, responsePolicy: string, body: ResponsePolicy, options?: CallOptions): Promise<JsonObject>;
  responsePolicyRulesList(project: string, responsePolicy: string, options?: CallOptions): Promise<ListResponse<ResponsePolicyRule>>;
  responsePolicyRulesCreate(project: string, responsePolicy: string, body: ResponsePolicyRule, options?: CallOptions): Promise<ResponsePolicyRule>;
  responsePolicyRulesDelete(project: string, responsePolicy: string, responsePolicyRule: string, options?: CallOptions): Promise<void>;
  responsePolicyRulesGet(project: string, responsePolicy: string, responsePolicyRule: string, options?: CallOptions): Promise<ResponsePolicyRule>;
  responsePolicyRulesPatch(project: string, responsePolicy: string, responsePolicyRule: string, body: ResponsePolicyRule, options?: CallOptions): Promise<JsonObject>;
  responsePolicyRulesUpdate(project: string, responsePolicy: string, responsePolicyRule: string, body: ResponsePolicyRule, options?: CallOptions): Promise<JsonObject>;
  managedZonesGetIamPolicy(resource: string, body?: JsonObject, options?: CallOptions): Promise<IamPolicy>;
  managedZonesSetIamPolicy(resource: string, body: JsonObject, options?: CallOptions): Promise<IamPolicy>;
  managedZonesTestIamPermissions(resource: string, body: JsonObject, options?: CallOptions): Promise<TestIamPermissionsResponse>;
}

/** Convenience factory mirroring `new DnsClient(options)`. */
export function createClient(options: ClientOptions = {}): DnsClient {
  return new DnsClient(options);
}
