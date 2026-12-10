/**
 * Zero-dependency TypeScript SDK for the Google Proximity Beacon API
 * (`apisguru-apis-googleapis.com-proximitybeacon-v1beta1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta1/beaconinfo:getforobserved", operationId: "proximitybeacon.beaconinfo.getforobserved" },
  { method: "GET", path: "/v1beta1/beacons", operationId: "proximitybeacon.beacons.list" },
  { method: "POST", path: "/v1beta1/beacons:register", operationId: "proximitybeacon.beacons.register" },
  { method: "GET", path: "/v1beta1/eidparams", operationId: "proximitybeacon.getEidparams" },
  { method: "GET", path: "/v1beta1/namespaces", operationId: "proximitybeacon.namespaces.list" },
  { method: "DELETE", path: "/v1beta1/{attachmentName}", operationId: "proximitybeacon.beacons.attachments.delete" },
  { method: "DELETE", path: "/v1beta1/{beaconName}", operationId: "proximitybeacon.beacons.delete" },
  { method: "GET", path: "/v1beta1/{beaconName}", operationId: "proximitybeacon.beacons.get" },
  { method: "PUT", path: "/v1beta1/{beaconName}", operationId: "proximitybeacon.beacons.update" },
  { method: "GET", path: "/v1beta1/{beaconName}/attachments", operationId: "proximitybeacon.beacons.attachments.list" },
  { method: "POST", path: "/v1beta1/{beaconName}/attachments", operationId: "proximitybeacon.beacons.attachments.create" },
  { method: "POST", path: "/v1beta1/{beaconName}/attachments:batchDelete", operationId: "proximitybeacon.beacons.attachments.batchDelete" },
  { method: "GET", path: "/v1beta1/{beaconName}/diagnostics", operationId: "proximitybeacon.beacons.diagnostics.list" },
  { method: "POST", path: "/v1beta1/{beaconName}:activate", operationId: "proximitybeacon.beacons.activate" },
  { method: "POST", path: "/v1beta1/{beaconName}:deactivate", operationId: "proximitybeacon.beacons.deactivate" },
  { method: "POST", path: "/v1beta1/{beaconName}:decommission", operationId: "proximitybeacon.beacons.decommission" },
  { method: "PUT", path: "/v1beta1/{namespaceName}", operationId: "proximitybeacon.namespaces.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Defines a unique identifier of a beacon as broadcast by the device. */
export interface AdvertisedId {
  id?: string;
  type?: string;
}

/** A subset of attachment information served via `beaconinfo.getforobserved`. */
export interface AttachmentInfo {
  data?: string;
  maxDistanceMeters?: number;
  namespacedType?: string;
}

/** Indoor level, a human-readable string as returned by Google Maps APIs. */
export interface IndoorLevel {
  name?: string;
}

/** An object that represents a latitude/longitude pair. */
export interface LatLng {
  latitude?: number;
  longitude?: number;
}

/** Represents a whole or partial calendar date. */
export interface DatePart {
  day?: number;
  month?: number;
  year?: number;
}

/** Write-only registration parameters for Eddystone-EID beacons. */
export interface EphemeralIdRegistration {
  beaconEcdhPublicKey?: string;
  beaconIdentityKey?: string;
  initialClockValue?: string;
  initialEid?: string;
  rotationPeriodExponent?: number;
  serviceEcdhPublicKey?: string;
}

/** Public parameters used to provision Eddystone-EID beacons. */
export interface EphemeralIdRegistrationParams {
  maxRotationPeriodExponent?: number;
  minRotationPeriodExponent?: number;
  serviceEcdhPublicKey?: string;
}

/** Details of a beacon device. */
export interface Beacon {
  advertisedId?: AdvertisedId;
  beaconName?: string;
  description?: string;
  ephemeralIdRegistration?: EphemeralIdRegistration;
  expectedStability?: string;
  indoorLevel?: IndoorLevel;
  latLng?: LatLng;
  placeId?: string;
  properties?: Record<string, string>;
  provisioningKey?: string;
  status?: string;
}

/** Project-specific data associated with a beacon. */
export interface BeaconAttachment {
  attachmentName?: string;
  creationTimeMs?: string;
  data?: string;
  maxDistanceMeters?: number;
  namespacedType?: string;
}

/** A subset of beacon information served via `beaconinfo.getforobserved`. */
export interface BeaconInfo {
  advertisedId?: AdvertisedId;
  attachments?: AttachmentInfo[];
  beaconName?: string;
}

/** Diagnostics for a single beacon. */
export interface Diagnostics {
  alerts?: string[];
  beaconName?: string;
  estimatedLowBatteryDate?: DatePart;
}

/** The empty JSON object returned by delete-style operations. */
export type Empty = Record<string, never>;

/** Response for a request to delete attachments. */
export interface DeleteAttachmentsResponse {
  numDeleted?: number;
}

/** Represents one beacon observed once. */
export interface Observation {
  advertisedId?: AdvertisedId;
  telemetry?: string;
  timestampMs?: string;
}

/** Request for beacon and attachment information about observed beacons. */
export interface GetInfoForObservedBeaconsRequest {
  namespacedTypes?: string[];
  observations?: Observation[];
}

/** Information about the requested beacons, optionally including attachments. */
export interface GetInfoForObservedBeaconsResponse {
  beacons?: BeaconInfo[];
}

/** Response that contains the requested attachments. */
export interface ListBeaconAttachmentsResponse {
  attachments?: BeaconAttachment[];
}

/** Response that contains list beacon results and pagination help. */
export interface ListBeaconsResponse {
  beacons?: Beacon[];
  nextPageToken?: string;
  totalCount?: string;
}

/** Response that contains the requested diagnostics. */
export interface ListDiagnosticsResponse {
  diagnostics?: Diagnostics[];
  nextPageToken?: string;
}

/** Response that contains all the project's namespaces. */
export interface ListNamespacesResponse {
  namespaces?: Namespace[];
}

/** An attachment namespace owned by exactly one project. */
export interface Namespace {
  namespaceName?: string;
  servingVisibility?: string;
}

/** Legacy Google API discovery query parameters shared by every operation. */
export interface CommonParams {
  accessToken?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: string;
}

/** Common parameters plus the optional `projectId` filter. */
export interface ProjectParams extends CommonParams {
  projectId?: string;
}

/** Parameters addressing a beacon by resource name. */
export interface BeaconNameParams extends ProjectParams {
  beaconName: string;
}

/** Parameters addressing an attachment by resource name. */
export interface AttachmentNameParams extends ProjectParams {
  attachmentName: string;
}

/** Parameters addressing a namespace by resource name. */
export interface NamespaceNameParams extends ProjectParams {
  namespaceName: string;
}

/** Parameters for `POST /v1beta1/beaconinfo:getforobserved`. */
export interface GetForObservedParams extends CommonParams {
  body?: GetInfoForObservedBeaconsRequest;
}

/** Parameters for `GET /v1beta1/beacons`. */
export interface BeaconsListParams extends ProjectParams {
  pageSize?: number;
  pageToken?: string;
  q?: string;
}

/** Parameters for `POST /v1beta1/beacons:register`. */
export interface BeaconsRegisterParams extends ProjectParams {
  body?: Beacon;
}

/** Parameters for `PUT /v1beta1/{beaconName}`. */
export interface BeaconUpdateParams extends BeaconNameParams {
  body?: Beacon;
}

/** Parameters for `GET /v1beta1/{beaconName}/attachments`. */
export interface AttachmentsListParams extends BeaconNameParams {
  namespacedType?: string;
}

/** Parameters for `POST /v1beta1/{beaconName}/attachments`. */
export interface AttachmentsCreateParams extends BeaconNameParams {
  body?: BeaconAttachment;
}

/** Parameters for `POST /v1beta1/{beaconName}/attachments:batchDelete`. */
export interface AttachmentsBatchDeleteParams extends BeaconNameParams {
  namespacedType?: string;
}

/** Parameters for `GET /v1beta1/{beaconName}/diagnostics`. */
export interface DiagnosticsListParams extends BeaconNameParams {
  alertFilter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for `PUT /v1beta1/{namespaceName}`. */
export interface NamespaceUpdateParams extends NamespaceNameParams {
  body?: Namespace;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options for the generic {@link ProximityBeaconClient.call} escape hatch. */
export interface CallOptions extends RequestOptions {
  query?: Record<string, QueryValue>;
  pathParams?: Record<string, string>;
  body?: unknown;
}

/** Constructor options for {@link ProximityBeaconClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://proximitybeacon.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function toQueryValue(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return String(value);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("Empty path parameter");
  }
  const encoded: string[] = [];
  for (const segment of trimmed.split("/")) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error("Invalid path parameter segment");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function expandPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(value);
  });
}

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return {};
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

/** Typed client for the Google Proximity Beacon API. */
export class ProximityBeaconClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query)) {
      const encoded = toQueryValue(value);
      if (encoded !== undefined) {
        url.searchParams.set(name, encoded);
      }
    }
    if (this.apiKey !== undefined && this.apiKey !== "" && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Generic escape hatch: perform any OpenAPI operation by method and path template. */
  async call<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = expandPath(pathTemplate, options.pathParams);
    const url = this.buildUrl(path, options.query ?? {});
    const verb = method.toUpperCase();
    const hasBody = options.body !== undefined && verb !== "GET" && verb !== "HEAD";
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && this.accessToken !== "" && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (hasBody) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: verb,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${verb} ${path}`);
  }

  /** `POST /v1beta1/beaconinfo:getforobserved` */
  async beaconinfoGetforobserved(
    params: GetForObservedParams = {},
    options: RequestOptions = {}
  ): Promise<GetInfoForObservedBeaconsResponse> {
    return this.call<GetInfoForObservedBeaconsResponse>("POST", "/v1beta1/beaconinfo:getforobserved", {
      query: commonQuery(params),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/beacons` */
  async beaconsList(params: BeaconsListParams = {}, options: RequestOptions = {}): Promise<ListBeaconsResponse> {
    return this.call<ListBeaconsResponse>("GET", "/v1beta1/beacons", {
      query: { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken, projectId: params.projectId, q: params.q },
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/beacons:register` */
  async beaconsRegister(params: BeaconsRegisterParams = {}, options: RequestOptions = {}): Promise<Beacon> {
    return this.call<Beacon>("POST", "/v1beta1/beacons:register", {
      query: { ...commonQuery(params), projectId: params.projectId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/eidparams` */
  async getEidparams(params: CommonParams = {}, options: RequestOptions = {}): Promise<EphemeralIdRegistrationParams> {
    return this.call<EphemeralIdRegistrationParams>("GET", "/v1beta1/eidparams", {
      query: commonQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/namespaces` */
  async namespacesList(params: ProjectParams = {}, options: RequestOptions = {}): Promise<ListNamespacesResponse> {
    return this.call<ListNamespacesResponse>("GET", "/v1beta1/namespaces", {
      query: { ...commonQuery(params), projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `DELETE /v1beta1/{attachmentName}` */
  async attachmentsDelete(params: AttachmentNameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("DELETE", "/v1beta1/{attachmentName}", {
      pathParams: { attachmentName: params.attachmentName },
      query: { ...commonQuery(params), projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `DELETE /v1beta1/{beaconName}` */
  async beaconsDelete(params: BeaconNameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("DELETE", "/v1beta1/{beaconName}", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/{beaconName}` */
  async beaconsGet(params: BeaconNameParams, options: RequestOptions = {}): Promise<Beacon> {
    return this.call<Beacon>("GET", "/v1beta1/{beaconName}", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `PUT /v1beta1/{beaconName}` */
  async beaconsUpdate(params: BeaconUpdateParams, options: RequestOptions = {}): Promise<Beacon> {
    return this.call<Beacon>("PUT", "/v1beta1/{beaconName}", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), projectId: params.projectId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/{beaconName}/attachments` */
  async attachmentsList(
    params: AttachmentsListParams,
    options: RequestOptions = {}
  ): Promise<ListBeaconAttachmentsResponse> {
    return this.call<ListBeaconAttachmentsResponse>("GET", "/v1beta1/{beaconName}/attachments", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), namespacedType: params.namespacedType, projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{beaconName}/attachments` */
  async attachmentsCreate(params: AttachmentsCreateParams, options: RequestOptions = {}): Promise<BeaconAttachment> {
    return this.call<BeaconAttachment>("POST", "/v1beta1/{beaconName}/attachments", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), projectId: params.projectId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{beaconName}/attachments:batchDelete` */
  async attachmentsBatchDelete(
    params: AttachmentsBatchDeleteParams,
    options: RequestOptions = {}
  ): Promise<DeleteAttachmentsResponse> {
    return this.call<DeleteAttachmentsResponse>("POST", "/v1beta1/{beaconName}/attachments:batchDelete", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), namespacedType: params.namespacedType, projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/{beaconName}/diagnostics` */
  async diagnosticsList(params: DiagnosticsListParams, options: RequestOptions = {}): Promise<ListDiagnosticsResponse> {
    return this.call<ListDiagnosticsResponse>("GET", "/v1beta1/{beaconName}/diagnostics", {
      pathParams: { beaconName: params.beaconName },
      query: {
        ...commonQuery(params),
        alertFilter: params.alertFilter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        projectId: params.projectId,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{beaconName}:activate` */
  async beaconsActivate(params: BeaconNameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("POST", "/v1beta1/{beaconName}:activate", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{beaconName}:deactivate` */
  async beaconsDeactivate(params: BeaconNameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("POST", "/v1beta1/{beaconName}:deactivate", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{beaconName}:decommission` */
  async beaconsDecommission(params: BeaconNameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("POST", "/v1beta1/{beaconName}:decommission", {
      pathParams: { beaconName: params.beaconName },
      query: { ...commonQuery(params), projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `PUT /v1beta1/{namespaceName}` */
  async namespacesUpdate(params: NamespaceUpdateParams, options: RequestOptions = {}): Promise<Namespace> {
    return this.call<Namespace>("PUT", "/v1beta1/{namespaceName}", {
      pathParams: { namespaceName: params.namespaceName },
      query: { ...commonQuery(params), projectId: params.projectId },
      body: params.body,
      signal: options.signal,
    });
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ProximityBeaconClient(options)`. */
export function createClient(options: ClientOptions = {}): ProximityBeaconClient {
  return new ProximityBeaconClient(options);
}
