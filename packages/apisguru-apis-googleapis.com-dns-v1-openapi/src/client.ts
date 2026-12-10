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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/dns/v1/projects/{project}", operationId: "dns.projects.get" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones", operationId: "dns.managedZones.list" },
  { method: "POST", path: "/dns/v1/projects/{project}/managedZones", operationId: "dns.managedZones.create" },
  { method: "DELETE", path: "/dns/v1/projects/{project}/managedZones/{managedZone}", operationId: "dns.managedZones.delete" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}", operationId: "dns.managedZones.get" },
  { method: "PATCH", path: "/dns/v1/projects/{project}/managedZones/{managedZone}", operationId: "dns.managedZones.patch" },
  { method: "PUT", path: "/dns/v1/projects/{project}/managedZones/{managedZone}", operationId: "dns.managedZones.update" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/changes", operationId: "dns.changes.list" },
  { method: "POST", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/changes", operationId: "dns.changes.create" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/changes/{changeId}", operationId: "dns.changes.get" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/dnsKeys", operationId: "dns.dnsKeys.list" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/dnsKeys/{dnsKeyId}", operationId: "dns.dnsKeys.get" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/operations", operationId: "dns.managedZoneOperations.list" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/operations/{operation}", operationId: "dns.managedZoneOperations.get" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets", operationId: "dns.resourceRecordSets.list" },
  { method: "POST", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets", operationId: "dns.resourceRecordSets.create" },
  { method: "DELETE", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}", operationId: "dns.resourceRecordSets.delete" },
  { method: "GET", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}", operationId: "dns.resourceRecordSets.get" },
  { method: "PATCH", path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}", operationId: "dns.resourceRecordSets.patch" },
  { method: "GET", path: "/dns/v1/projects/{project}/policies", operationId: "dns.policies.list" },
  { method: "POST", path: "/dns/v1/projects/{project}/policies", operationId: "dns.policies.create" },
  { method: "DELETE", path: "/dns/v1/projects/{project}/policies/{policy}", operationId: "dns.policies.delete" },
  { method: "GET", path: "/dns/v1/projects/{project}/policies/{policy}", operationId: "dns.policies.get" },
  { method: "PATCH", path: "/dns/v1/projects/{project}/policies/{policy}", operationId: "dns.policies.patch" },
  { method: "PUT", path: "/dns/v1/projects/{project}/policies/{policy}", operationId: "dns.policies.update" },
  { method: "GET", path: "/dns/v1/projects/{project}/responsePolicies", operationId: "dns.responsePolicies.list" },
  { method: "POST", path: "/dns/v1/projects/{project}/responsePolicies", operationId: "dns.responsePolicies.create" },
  { method: "DELETE", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", operationId: "dns.responsePolicies.delete" },
  { method: "GET", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", operationId: "dns.responsePolicies.get" },
  { method: "PATCH", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", operationId: "dns.responsePolicies.patch" },
  { method: "PUT", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", operationId: "dns.responsePolicies.update" },
  { method: "GET", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules", operationId: "dns.responsePolicyRules.list" },
  { method: "POST", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules", operationId: "dns.responsePolicyRules.create" },
  { method: "DELETE", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", operationId: "dns.responsePolicyRules.delete" },
  { method: "GET", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", operationId: "dns.responsePolicyRules.get" },
  { method: "PATCH", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", operationId: "dns.responsePolicyRules.patch" },
  { method: "PUT", path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", operationId: "dns.responsePolicyRules.update" },
  { method: "POST", path: "/dns/v1/{resource}:getIamPolicy", operationId: "dns.managedZones.getIamPolicy" },
  { method: "POST", path: "/dns/v1/{resource}:setIamPolicy", operationId: "dns.managedZones.setIamPolicy" },
  { method: "POST", path: "/dns/v1/{resource}:testIamPermissions", operationId: "dns.managedZones.testIamPermissions" },
];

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

  private async call<T>(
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

  /** `GET /dns/v1/projects/{project}` — fetch an existing Project. */
  async projectsGet(project: string, options: CallOptions = {}): Promise<Project> {
    return this.call<Project>("GET", "/dns/v1/projects/{project}", { project }, options);
  }

  /** `GET /dns/v1/projects/{project}/managedZones` — enumerate ManagedZones. */
  async managedZonesList(project: string, options: CallOptions = {}): Promise<ListResponse<ManagedZone>> {
    return this.call<ListResponse<ManagedZone>>("GET", "/dns/v1/projects/{project}/managedZones", { project }, options);
  }

  /** `POST /dns/v1/projects/{project}/managedZones` — create a ManagedZone. */
  async managedZonesCreate(project: string, body: ManagedZone, options: CallOptions = {}): Promise<ManagedZone> {
    return this.call<ManagedZone>("POST", "/dns/v1/projects/{project}/managedZones", { project }, options, body);
  }

  /** `DELETE /dns/v1/projects/{project}/managedZones/{managedZone}` — delete a ManagedZone. */
  async managedZonesDelete(project: string, managedZone: string, options: CallOptions = {}): Promise<void> {
    return this.call<void>("DELETE", "/dns/v1/projects/{project}/managedZones/{managedZone}", { project, managedZone }, options);
  }

  /** `GET /dns/v1/projects/{project}/managedZones/{managedZone}` — fetch a ManagedZone. */
  async managedZonesGet(project: string, managedZone: string, options: CallOptions = {}): Promise<ManagedZone> {
    return this.call<ManagedZone>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}", { project, managedZone }, options);
  }

  /** `PATCH /dns/v1/projects/{project}/managedZones/{managedZone}` — partially update a ManagedZone. */
  async managedZonesPatch(project: string, managedZone: string, body: ManagedZone, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("PATCH", "/dns/v1/projects/{project}/managedZones/{managedZone}", { project, managedZone }, options, body);
  }

  /** `PUT /dns/v1/projects/{project}/managedZones/{managedZone}` — update a ManagedZone. */
  async managedZonesUpdate(project: string, managedZone: string, body: ManagedZone, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("PUT", "/dns/v1/projects/{project}/managedZones/{managedZone}", { project, managedZone }, options, body);
  }

  /** `GET .../managedZones/{managedZone}/changes` — enumerate Changes. */
  async changesList(project: string, managedZone: string, options: CallOptions = {}): Promise<ListResponse<Change>> {
    return this.call<ListResponse<Change>>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/changes", { project, managedZone }, options);
  }

  /** `POST .../managedZones/{managedZone}/changes` — atomically update the RRSet collection. */
  async changesCreate(project: string, managedZone: string, body: Change, options: CallOptions = {}): Promise<Change> {
    return this.call<Change>("POST", "/dns/v1/projects/{project}/managedZones/{managedZone}/changes", { project, managedZone }, options, body);
  }

  /** `GET .../changes/{changeId}` — fetch a Change. */
  async changesGet(project: string, managedZone: string, changeId: string, options: CallOptions = {}): Promise<Change> {
    return this.call<Change>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/changes/{changeId}", { project, managedZone, changeId }, options);
  }

  /** `GET .../managedZones/{managedZone}/dnsKeys` — enumerate DnsKeys. */
  async dnsKeysList(project: string, managedZone: string, options: CallOptions = {}): Promise<ListResponse<DnsKey>> {
    return this.call<ListResponse<DnsKey>>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/dnsKeys", { project, managedZone }, options);
  }

  /** `GET .../dnsKeys/{dnsKeyId}` — fetch a DnsKey. */
  async dnsKeysGet(project: string, managedZone: string, dnsKeyId: string, options: CallOptions = {}): Promise<DnsKey> {
    return this.call<DnsKey>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/dnsKeys/{dnsKeyId}", { project, managedZone, dnsKeyId }, options);
  }

  /** `GET .../managedZones/{managedZone}/operations` — enumerate Operations. */
  async managedZoneOperationsList(project: string, managedZone: string, options: CallOptions = {}): Promise<ListResponse<Operation>> {
    return this.call<ListResponse<Operation>>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/operations", { project, managedZone }, options);
  }

  /** `GET .../operations/{operation}` — fetch an Operation. */
  async managedZoneOperationsGet(project: string, managedZone: string, operation: string, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/operations/{operation}", { project, managedZone, operation }, options);
  }

  /** `GET .../managedZones/{managedZone}/rrsets` — enumerate ResourceRecordSets. */
  async resourceRecordSetsList(project: string, managedZone: string, options: CallOptions = {}): Promise<ListResponse<ResourceRecordSet>> {
    return this.call<ListResponse<ResourceRecordSet>>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets", { project, managedZone }, options);
  }

  /** `POST .../managedZones/{managedZone}/rrsets` — create a ResourceRecordSet. */
  async resourceRecordSetsCreate(project: string, managedZone: string, body: ResourceRecordSet, options: CallOptions = {}): Promise<ResourceRecordSet> {
    return this.call<ResourceRecordSet>("POST", "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets", { project, managedZone }, options, body);
  }

  /** `DELETE .../rrsets/{name}/{type}` — delete a ResourceRecordSet. */
  async resourceRecordSetsDelete(project: string, managedZone: string, name: string, type: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}", { project, managedZone, name, type }, options);
  }

  /** `GET .../rrsets/{name}/{type}` — fetch a ResourceRecordSet. */
  async resourceRecordSetsGet(project: string, managedZone: string, name: string, type: string, options: CallOptions = {}): Promise<ResourceRecordSet> {
    return this.call<ResourceRecordSet>("GET", "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}", { project, managedZone, name, type }, options);
  }

  /** `PATCH .../rrsets/{name}/{type}` — partially update a ResourceRecordSet. */
  async resourceRecordSetsPatch(project: string, managedZone: string, name: string, type: string, body: ResourceRecordSet, options: CallOptions = {}): Promise<ResourceRecordSet> {
    return this.call<ResourceRecordSet>("PATCH", "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}", { project, managedZone, name, type }, options, body);
  }

  /** `GET /dns/v1/projects/{project}/policies` — enumerate Policies. */
  async policiesList(project: string, options: CallOptions = {}): Promise<ListResponse<Policy>> {
    return this.call<ListResponse<Policy>>("GET", "/dns/v1/projects/{project}/policies", { project }, options);
  }

  /** `POST /dns/v1/projects/{project}/policies` — create a Policy. */
  async policiesCreate(project: string, body: Policy, options: CallOptions = {}): Promise<Policy> {
    return this.call<Policy>("POST", "/dns/v1/projects/{project}/policies", { project }, options, body);
  }

  /** `DELETE /dns/v1/projects/{project}/policies/{policy}` — delete a Policy. */
  async policiesDelete(project: string, policy: string, options: CallOptions = {}): Promise<void> {
    return this.call<void>("DELETE", "/dns/v1/projects/{project}/policies/{policy}", { project, policy }, options);
  }

  /** `GET /dns/v1/projects/{project}/policies/{policy}` — fetch a Policy. */
  async policiesGet(project: string, policy: string, options: CallOptions = {}): Promise<Policy> {
    return this.call<Policy>("GET", "/dns/v1/projects/{project}/policies/{policy}", { project, policy }, options);
  }

  /** `PATCH /dns/v1/projects/{project}/policies/{policy}` — partially update a Policy. */
  async policiesPatch(project: string, policy: string, body: Policy, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("PATCH", "/dns/v1/projects/{project}/policies/{policy}", { project, policy }, options, body);
  }

  /** `PUT /dns/v1/projects/{project}/policies/{policy}` — update a Policy. */
  async policiesUpdate(project: string, policy: string, body: Policy, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/dns/v1/projects/{project}/policies/{policy}", { project, policy }, options, body);
  }

  /** `GET /dns/v1/projects/{project}/responsePolicies` — enumerate Response Policies. */
  async responsePoliciesList(project: string, options: CallOptions = {}): Promise<ListResponse<ResponsePolicy>> {
    return this.call<ListResponse<ResponsePolicy>>("GET", "/dns/v1/projects/{project}/responsePolicies", { project }, options);
  }

  /** `POST /dns/v1/projects/{project}/responsePolicies` — create a Response Policy. */
  async responsePoliciesCreate(project: string, body: ResponsePolicy, options: CallOptions = {}): Promise<ResponsePolicy> {
    return this.call<ResponsePolicy>("POST", "/dns/v1/projects/{project}/responsePolicies", { project }, options, body);
  }

  /** `DELETE .../responsePolicies/{responsePolicy}` — delete a Response Policy. */
  async responsePoliciesDelete(project: string, responsePolicy: string, options: CallOptions = {}): Promise<void> {
    return this.call<void>("DELETE", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", { project, responsePolicy }, options);
  }

  /** `GET .../responsePolicies/{responsePolicy}` — fetch a Response Policy. */
  async responsePoliciesGet(project: string, responsePolicy: string, options: CallOptions = {}): Promise<ResponsePolicy> {
    return this.call<ResponsePolicy>("GET", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", { project, responsePolicy }, options);
  }

  /** `PATCH .../responsePolicies/{responsePolicy}` — partially update a Response Policy. */
  async responsePoliciesPatch(project: string, responsePolicy: string, body: ResponsePolicy, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("PATCH", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", { project, responsePolicy }, options, body);
  }

  /** `PUT .../responsePolicies/{responsePolicy}` — update a Response Policy. */
  async responsePoliciesUpdate(project: string, responsePolicy: string, body: ResponsePolicy, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}", { project, responsePolicy }, options, body);
  }

  /** `GET .../responsePolicies/{responsePolicy}/rules` — enumerate Response Policy Rules. */
  async responsePolicyRulesList(project: string, responsePolicy: string, options: CallOptions = {}): Promise<ListResponse<ResponsePolicyRule>> {
    return this.call<ListResponse<ResponsePolicyRule>>("GET", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules", { project, responsePolicy }, options);
  }

  /** `POST .../responsePolicies/{responsePolicy}/rules` — create a Response Policy Rule. */
  async responsePolicyRulesCreate(project: string, responsePolicy: string, body: ResponsePolicyRule, options: CallOptions = {}): Promise<ResponsePolicyRule> {
    return this.call<ResponsePolicyRule>("POST", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules", { project, responsePolicy }, options, body);
  }

  /** `DELETE .../rules/{responsePolicyRule}` — delete a Response Policy Rule. */
  async responsePolicyRulesDelete(project: string, responsePolicy: string, responsePolicyRule: string, options: CallOptions = {}): Promise<void> {
    return this.call<void>("DELETE", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", { project, responsePolicy, responsePolicyRule }, options);
  }

  /** `GET .../rules/{responsePolicyRule}` — fetch a Response Policy Rule. */
  async responsePolicyRulesGet(project: string, responsePolicy: string, responsePolicyRule: string, options: CallOptions = {}): Promise<ResponsePolicyRule> {
    return this.call<ResponsePolicyRule>("GET", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", { project, responsePolicy, responsePolicyRule }, options);
  }

  /** `PATCH .../rules/{responsePolicyRule}` — partially update a Response Policy Rule. */
  async responsePolicyRulesPatch(project: string, responsePolicy: string, responsePolicyRule: string, body: ResponsePolicyRule, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("PATCH", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", { project, responsePolicy, responsePolicyRule }, options, body);
  }

  /** `PUT .../rules/{responsePolicyRule}` — update a Response Policy Rule. */
  async responsePolicyRulesUpdate(project: string, responsePolicy: string, responsePolicyRule: string, body: ResponsePolicyRule, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}", { project, responsePolicy, responsePolicyRule }, options, body);
  }

  /** `POST /dns/v1/{resource}:getIamPolicy` — get the IAM policy of a resource. */
  async managedZonesGetIamPolicy(resource: string, body: JsonObject = {}, options: CallOptions = {}): Promise<IamPolicy> {
    return this.call<IamPolicy>("POST", "/dns/v1/{resource}:getIamPolicy", { resource }, options, body);
  }

  /** `POST /dns/v1/{resource}:setIamPolicy` — set the IAM policy of a resource. */
  async managedZonesSetIamPolicy(resource: string, body: JsonObject, options: CallOptions = {}): Promise<IamPolicy> {
    return this.call<IamPolicy>("POST", "/dns/v1/{resource}:setIamPolicy", { resource }, options, body);
  }

  /** `POST /dns/v1/{resource}:testIamPermissions` — test caller permissions on a resource. */
  async managedZonesTestIamPermissions(resource: string, body: JsonObject, options: CallOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.call<TestIamPermissionsResponse>("POST", "/dns/v1/{resource}:testIamPermissions", { resource }, options, body);
  }
}

/** Convenience factory mirroring `new DnsClient(options)`. */
export function createClient(options: ClientOptions = {}): DnsClient {
  return new DnsClient(options);
}
