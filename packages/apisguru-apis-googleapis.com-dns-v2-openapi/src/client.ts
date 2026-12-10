/**
 * Zero-dependency TypeScript SDK for the Google Cloud DNS API v2
 * (`apisguru-apis-googleapis.com-dns-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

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
  /** Query-string parameters (Google common parameters plus endpoint filters). */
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
  readonly quota?: JsonObject;
}

/** A Cloud DNS managed zone. */
export interface ManagedZone extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly dnsName?: string;
  readonly description?: string;
  readonly visibility?: "PUBLIC" | "PRIVATE";
}

/** A set of record additions and deletions applied atomically. */
export interface Change extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly status?: "PENDING" | "DONE";
  readonly isServing?: boolean;
  readonly startTime?: string;
  readonly additions?: readonly ResourceRecordSet[];
  readonly deletions?: readonly ResourceRecordSet[];
}

/** A unit of data returned by the DNS servers. */
export interface ResourceRecordSet extends JsonObject {
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly ttl?: number;
  readonly rrdatas?: readonly string[];
  readonly signatureRrdatas?: readonly string[];
}

/** A DNSSEC key pair. */
export interface DnsKey extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly algorithm?: string;
  readonly keyTag?: number;
  readonly keyLength?: number;
  readonly isActive?: boolean;
  readonly type?: "KEY_SIGNING" | "ZONE_SIGNING";
}

/** An asynchronous mutation record. */
export interface Operation extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly status?: "PENDING" | "DONE";
  readonly type?: string;
  readonly startTime?: string;
  readonly user?: string;
}

/** A DNS policy applied to VPC networks. */
export interface Policy extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly description?: string;
  readonly enableLogging?: boolean;
}

/** A response policy applied to VPC networks. */
export interface ResponsePolicy extends JsonObject {
  readonly id?: string;
  readonly kind?: string;
  readonly responsePolicyName?: string;
  readonly description?: string;
}

/** A selector applied to matching DNS queries. */
export interface ResponsePolicyRule extends JsonObject {
  readonly kind?: string;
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
  readonly header?: JsonObject;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Root of every project-scoped path. */
const P = "/dns/v2/projects/{project}/locations/{location}";
/** Managed zone collection. */
const MZ = `${P}/managedZones`;
/** One managed zone. */
const MZ1 = `${MZ}/{managedZone}`;
/** One response policy. */
const RP1 = `${P}/responsePolicies/{responsePolicy}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P, operationId: "dns.projects.get" },
  { method: "GET", path: MZ, operationId: "dns.managedZones.list" },
  { method: "POST", path: MZ, operationId: "dns.managedZones.create" },
  { method: "DELETE", path: MZ1, operationId: "dns.managedZones.delete" },
  { method: "GET", path: MZ1, operationId: "dns.managedZones.get" },
  { method: "PATCH", path: MZ1, operationId: "dns.managedZones.patch" },
  { method: "PUT", path: MZ1, operationId: "dns.managedZones.update" },
  { method: "GET", path: `${MZ1}/changes`, operationId: "dns.changes.list" },
  { method: "POST", path: `${MZ1}/changes`, operationId: "dns.changes.create" },
  { method: "GET", path: `${MZ1}/changes/{changeId}`, operationId: "dns.changes.get" },
  { method: "GET", path: `${MZ1}/dnsKeys`, operationId: "dns.dnsKeys.list" },
  { method: "GET", path: `${MZ1}/dnsKeys/{dnsKeyId}`, operationId: "dns.dnsKeys.get" },
  { method: "GET", path: `${MZ1}/operations`, operationId: "dns.managedZoneOperations.list" },
  { method: "GET", path: `${MZ1}/operations/{operation}`, operationId: "dns.managedZoneOperations.get" },
  { method: "GET", path: `${MZ1}/rrsets`, operationId: "dns.resourceRecordSets.list" },
  { method: "POST", path: `${MZ1}/rrsets`, operationId: "dns.resourceRecordSets.create" },
  { method: "DELETE", path: `${MZ1}/rrsets/{name}/{type}`, operationId: "dns.resourceRecordSets.delete" },
  { method: "GET", path: `${MZ1}/rrsets/{name}/{type}`, operationId: "dns.resourceRecordSets.get" },
  { method: "PATCH", path: `${MZ1}/rrsets/{name}/{type}`, operationId: "dns.resourceRecordSets.patch" },
  { method: "GET", path: `${P}/policies`, operationId: "dns.policies.list" },
  { method: "POST", path: `${P}/policies`, operationId: "dns.policies.create" },
  { method: "DELETE", path: `${P}/policies/{policy}`, operationId: "dns.policies.delete" },
  { method: "GET", path: `${P}/policies/{policy}`, operationId: "dns.policies.get" },
  { method: "PATCH", path: `${P}/policies/{policy}`, operationId: "dns.policies.patch" },
  { method: "PUT", path: `${P}/policies/{policy}`, operationId: "dns.policies.update" },
  { method: "GET", path: `${P}/responsePolicies`, operationId: "dns.responsePolicies.list" },
  { method: "POST", path: `${P}/responsePolicies`, operationId: "dns.responsePolicies.create" },
  { method: "DELETE", path: RP1, operationId: "dns.responsePolicies.delete" },
  { method: "GET", path: RP1, operationId: "dns.responsePolicies.get" },
  { method: "PATCH", path: RP1, operationId: "dns.responsePolicies.patch" },
  { method: "PUT", path: RP1, operationId: "dns.responsePolicies.update" },
  { method: "GET", path: `${RP1}/rules`, operationId: "dns.responsePolicyRules.list" },
  { method: "POST", path: `${RP1}/rules`, operationId: "dns.responsePolicyRules.create" },
  { method: "DELETE", path: `${RP1}/rules/{responsePolicyRule}`, operationId: "dns.responsePolicyRules.delete" },
  { method: "GET", path: `${RP1}/rules/{responsePolicyRule}`, operationId: "dns.responsePolicyRules.get" },
  { method: "PATCH", path: `${RP1}/rules/{responsePolicyRule}`, operationId: "dns.responsePolicyRules.patch" },
  { method: "PUT", path: `${RP1}/rules/{responsePolicyRule}`, operationId: "dns.responsePolicyRules.update" },
  { method: "POST", path: "/dns/v2/{resource}:getIamPolicy", operationId: "dns.managedZones.getIamPolicy" },
  { method: "POST", path: "/dns/v2/{resource}:setIamPolicy", operationId: "dns.managedZones.setIamPolicy" },
  {
    method: "POST",
    path: "/dns/v2/{resource}:testIamPermissions",
    operationId: "dns.managedZones.testIamPermissions",
  },
];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a path parameter while keeping deep resource names and blocking traversal. */
function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\\\u0000-\u001f]/.test(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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
 * Typed client for the Google Cloud DNS API v2.
 *
 * @example
 * const client = new CloudDnsClient({ token: process.env.GOOGLE_TOKEN });
 * const zones = await client.listManagedZones("my-project", "global");
 */
export class CloudDnsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly apiKey: string | undefined;

  constructor(options: ClientOptions & AuthOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.apiKey = options.apiKey;
    if (options.token) {
      this.headers = { ...this.headers, Authorization: `Bearer ${options.token}` };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: PathParams = {}, query?: QueryMap): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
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
    if (this.apiKey) {
      url.searchParams.set("key", this.apiKey);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /dns/v2/projects/{project}/locations/{location}` */
  getProject(project: string, location: string, options: RequestOptions = {}): Promise<Project> {
    return this.call<Project>("GET", P, { project, location }, options);
  }

  /** `GET /dns/v2/projects/{project}/locations/{location}/managedZones` */
  listManagedZones(project: string, location: string, options: RequestOptions = {}): Promise<ListResponse> {
    return this.call<ListResponse>("GET", MZ, { project, location }, options);
  }

  /** `POST /dns/v2/projects/{project}/locations/{location}/managedZones` */
  createManagedZone(
    project: string,
    location: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ManagedZone> {
    return this.call<ManagedZone>("POST", MZ, { project, location }, { ...options, body });
  }

  /** `DELETE /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}` */
  deleteManagedZone(
    project: string,
    location: string,
    managedZone: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("DELETE", MZ1, { project, location, managedZone }, options);
  }

  /** `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}` */
  getManagedZone(
    project: string,
    location: string,
    managedZone: string,
    options: RequestOptions = {}
  ): Promise<ManagedZone> {
    return this.call<ManagedZone>("GET", MZ1, { project, location, managedZone }, options);
  }

  /** `PATCH /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}` */
  patchManagedZone(
    project: string,
    location: string,
    managedZone: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "PATCH",
      MZ1,
      { project, location, managedZone },
      { ...options, body }
    );
  }

  /** `PUT /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}` */
  updateManagedZone(
    project: string,
    location: string,
    managedZone: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("PUT", MZ1, { project, location, managedZone }, { ...options, body });
  }

  /** `GET .../managedZones/{managedZone}/changes` */
  listChanges(
    project: string,
    location: string,
    managedZone: string,
    options: RequestOptions = {}
  ): Promise<ListResponse> {
    return this.call<ListResponse>(
      "GET",
      `${MZ1}/changes`,
      { project, location, managedZone },
      options
    );
  }

  /** `POST .../managedZones/{managedZone}/changes` */
  createChange(
    project: string,
    location: string,
    managedZone: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<Change> {
    return this.call<Change>(
      "POST",
      `${MZ1}/changes`,
      { project, location, managedZone },
      { ...options, body }
    );
  }

  /** `GET .../managedZones/{managedZone}/changes/{changeId}` */
  getChange(
    project: string,
    location: string,
    managedZone: string,
    changeId: string,
    options: RequestOptions = {}
  ): Promise<Change> {
    return this.call<Change>(
      "GET",
      `${MZ1}/changes/{changeId}`,
      { project, location, managedZone, changeId },
      options
    );
  }

  /** `GET .../managedZones/{managedZone}/dnsKeys` */
  listDnsKeys(
    project: string,
    location: string,
    managedZone: string,
    options: RequestOptions = {}
  ): Promise<ListResponse> {
    return this.call<ListResponse>(
      "GET",
      `${MZ1}/dnsKeys`,
      { project, location, managedZone },
      options
    );
  }

  /** `GET .../managedZones/{managedZone}/dnsKeys/{dnsKeyId}` */
  getDnsKey(
    project: string,
    location: string,
    managedZone: string,
    dnsKeyId: string,
    options: RequestOptions = {}
  ): Promise<DnsKey> {
    return this.call<DnsKey>(
      "GET",
      `${MZ1}/dnsKeys/{dnsKeyId}`,
      { project, location, managedZone, dnsKeyId },
      options
    );
  }

  /** `GET .../managedZones/{managedZone}/operations` */
  listManagedZoneOperations(
    project: string,
    location: string,
    managedZone: string,
    options: RequestOptions = {}
  ): Promise<ListResponse> {
    return this.call<ListResponse>(
      "GET",
      `${MZ1}/operations`,
      { project, location, managedZone },
      options
    );
  }

  /** `GET .../managedZones/{managedZone}/operations/{operation}` */
  getManagedZoneOperation(
    project: string,
    location: string,
    managedZone: string,
    operation: string,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "GET",
      `${MZ1}/operations/{operation}`,
      { project, location, managedZone, operation },
      options
    );
  }

  /** `GET .../managedZones/{managedZone}/rrsets` */
  listResourceRecordSets(
    project: string,
    location: string,
    managedZone: string,
    options: RequestOptions = {}
  ): Promise<ListResponse> {
    return this.call<ListResponse>(
      "GET",
      `${MZ1}/rrsets`,
      { project, location, managedZone },
      options
    );
  }

  /** `POST .../managedZones/{managedZone}/rrsets` */
  createResourceRecordSet(
    project: string,
    location: string,
    managedZone: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ResourceRecordSet> {
    return this.call<ResourceRecordSet>(
      "POST",
      `${MZ1}/rrsets`,
      { project, location, managedZone },
      { ...options, body }
    );
  }

  /** `DELETE .../managedZones/{managedZone}/rrsets/{name}/{type}` */
  deleteResourceRecordSet(
    project: string,
    location: string,
    managedZone: string,
    name: string,
    type: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      `${MZ1}/rrsets/{name}/{type}`,
      { project, location, managedZone, name, type },
      options
    );
  }

  /** `GET .../managedZones/{managedZone}/rrsets/{name}/{type}` */
  getResourceRecordSet(
    project: string,
    location: string,
    managedZone: string,
    name: string,
    type: string,
    options: RequestOptions = {}
  ): Promise<ResourceRecordSet> {
    return this.call<ResourceRecordSet>(
      "GET",
      `${MZ1}/rrsets/{name}/{type}`,
      { project, location, managedZone, name, type },
      options
    );
  }

  /** `PATCH .../managedZones/{managedZone}/rrsets/{name}/{type}` */
  patchResourceRecordSet(
    project: string,
    location: string,
    managedZone: string,
    name: string,
    type: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ResourceRecordSet> {
    return this.call<ResourceRecordSet>(
      "PATCH",
      `${MZ1}/rrsets/{name}/{type}`,
      { project, location, managedZone, name, type },
      { ...options, body }
    );
  }

  /** `GET /dns/v2/projects/{project}/locations/{location}/policies` */
  listPolicies(project: string, location: string, options: RequestOptions = {}): Promise<ListResponse> {
    return this.call<ListResponse>("GET", `${P}/policies`, { project, location }, options);
  }

  /** `POST /dns/v2/projects/{project}/locations/{location}/policies` */
  createPolicy(
    project: string,
    location: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>("POST", `${P}/policies`, { project, location }, { ...options, body });
  }

  /** `DELETE /dns/v2/projects/{project}/locations/{location}/policies/{policy}` */
  deletePolicy(
    project: string,
    location: string,
    policy: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("DELETE", `${P}/policies/{policy}`, { project, location, policy }, options);
  }

  /** `GET /dns/v2/projects/{project}/locations/{location}/policies/{policy}` */
  getPolicy(
    project: string,
    location: string,
    policy: string,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>("GET", `${P}/policies/{policy}`, { project, location, policy }, options);
  }

  /** `PATCH /dns/v2/projects/{project}/locations/{location}/policies/{policy}` */
  patchPolicy(
    project: string,
    location: string,
    policy: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PATCH",
      `${P}/policies/{policy}`,
      { project, location, policy },
      { ...options, body }
    );
  }

  /** `PUT /dns/v2/projects/{project}/locations/{location}/policies/{policy}` */
  updatePolicy(
    project: string,
    location: string,
    policy: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      `${P}/policies/{policy}`,
      { project, location, policy },
      { ...options, body }
    );
  }

  /** `GET /dns/v2/projects/{project}/locations/{location}/responsePolicies` */
  listResponsePolicies(
    project: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<ListResponse> {
    return this.call<ListResponse>("GET", `${P}/responsePolicies`, { project, location }, options);
  }

  /** `POST /dns/v2/projects/{project}/locations/{location}/responsePolicies` */
  createResponsePolicy(
    project: string,
    location: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ResponsePolicy> {
    return this.call<ResponsePolicy>(
      "POST",
      `${P}/responsePolicies`,
      { project, location },
      { ...options, body }
    );
  }

  /** `DELETE /dns/v2/projects/{project}/locations/{location}/responsePolicies/{responsePolicy}` */
  deleteResponsePolicy(
    project: string,
    location: string,
    responsePolicy: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("DELETE", RP1, { project, location, responsePolicy }, options);
  }

  /** `GET /dns/v2/projects/{project}/locations/{location}/responsePolicies/{responsePolicy}` */
  getResponsePolicy(
    project: string,
    location: string,
    responsePolicy: string,
    options: RequestOptions = {}
  ): Promise<ResponsePolicy> {
    return this.call<ResponsePolicy>("GET", RP1, { project, location, responsePolicy }, options);
  }

  /** `PATCH /dns/v2/projects/{project}/locations/{location}/responsePolicies/{responsePolicy}` */
  patchResponsePolicy(
    project: string,
    location: string,
    responsePolicy: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PATCH",
      RP1,
      { project, location, responsePolicy },
      { ...options, body }
    );
  }

  /** `PUT /dns/v2/projects/{project}/locations/{location}/responsePolicies/{responsePolicy}` */
  updateResponsePolicy(
    project: string,
    location: string,
    responsePolicy: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      RP1,
      { project, location, responsePolicy },
      { ...options, body }
    );
  }

  /** `GET .../responsePolicies/{responsePolicy}/rules` */
  listResponsePolicyRules(
    project: string,
    location: string,
    responsePolicy: string,
    options: RequestOptions = {}
  ): Promise<ListResponse> {
    return this.call<ListResponse>("GET", `${RP1}/rules`, { project, location, responsePolicy }, options);
  }

  /** `POST .../responsePolicies/{responsePolicy}/rules` */
  createResponsePolicyRule(
    project: string,
    location: string,
    responsePolicy: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ResponsePolicyRule> {
    return this.call<ResponsePolicyRule>(
      "POST",
      `${RP1}/rules`,
      { project, location, responsePolicy },
      { ...options, body }
    );
  }

  /** `DELETE .../responsePolicies/{responsePolicy}/rules/{responsePolicyRule}` */
  deleteResponsePolicyRule(
    project: string,
    location: string,
    responsePolicy: string,
    responsePolicyRule: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      `${RP1}/rules/{responsePolicyRule}`,
      { project, location, responsePolicy, responsePolicyRule },
      options
    );
  }

  /** `GET .../responsePolicies/{responsePolicy}/rules/{responsePolicyRule}` */
  getResponsePolicyRule(
    project: string,
    location: string,
    responsePolicy: string,
    responsePolicyRule: string,
    options: RequestOptions = {}
  ): Promise<ResponsePolicyRule> {
    return this.call<ResponsePolicyRule>(
      "GET",
      `${RP1}/rules/{responsePolicyRule}`,
      { project, location, responsePolicy, responsePolicyRule },
      options
    );
  }

  /** `PATCH .../responsePolicies/{responsePolicy}/rules/{responsePolicyRule}` */
  patchResponsePolicyRule(
    project: string,
    location: string,
    responsePolicy: string,
    responsePolicyRule: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PATCH",
      `${RP1}/rules/{responsePolicyRule}`,
      { project, location, responsePolicy, responsePolicyRule },
      { ...options, body }
    );
  }

  /** `PUT .../responsePolicies/{responsePolicy}/rules/{responsePolicyRule}` */
  updateResponsePolicyRule(
    project: string,
    location: string,
    responsePolicy: string,
    responsePolicyRule: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      `${RP1}/rules/{responsePolicyRule}`,
      { project, location, responsePolicy, responsePolicyRule },
      { ...options, body }
    );
  }

  /** `POST /dns/v2/{resource}:getIamPolicy` */
  getIamPolicy(resource: string, body: JsonObject, options: RequestOptions = {}): Promise<GoogleIamV1Policy> {
    return this.call<GoogleIamV1Policy>(
      "POST",
      "/dns/v2/{resource}:getIamPolicy",
      { resource },
      { ...options, body }
    );
  }

  /** `POST /dns/v2/{resource}:setIamPolicy` */
  setIamPolicy(resource: string, body: JsonObject, options: RequestOptions = {}): Promise<GoogleIamV1Policy> {
    return this.call<GoogleIamV1Policy>(
      "POST",
      "/dns/v2/{resource}:setIamPolicy",
      { resource },
      { ...options, body }
    );
  }

  /** `POST /dns/v2/{resource}:testIamPermissions` */
  testIamPermissions(
    resource: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/dns/v2/{resource}:testIamPermissions",
      { resource },
      { ...options, body }
    );
  }

  private async call<T>(
    method: string,
    path: string,
    pathParams: PathParams,
    options: RequestOptions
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
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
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

/** Convenience factory mirroring `new CloudDnsClient(options)`. */
export function createClient(options: ClientOptions & AuthOptions = {}): CloudDnsClient {
  return new CloudDnsClient(options);
}
