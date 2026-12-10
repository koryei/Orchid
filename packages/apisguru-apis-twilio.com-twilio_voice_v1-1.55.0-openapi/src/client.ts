/**
 * Zero-dependency TypeScript SDK for the Twilio Voice API v1 (1.55.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `btoa`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-twilio.com-twilio_voice_v1-1.55.0-openapi.json`.
 */
import type {
  ByocTrunk,
  ConnectionPolicy,
  ConnectionPolicyParams,
  ConnectionPolicyTarget,
  CreateBulkCountryUpdateParams,
  CreateByocTrunkParams,
  CreateConnectionPolicyTargetParams,
  CreateIpRecordParams,
  CreateSourceIpMappingParams,
  DialingPermissionsCountry,
  DialingPermissionsCountryBulkUpdate,
  DialingPermissionsHrsPrefix,
  DialingPermissionsSettings,
  HttpMethod,
  IpRecord,
  ListDialingPermissionsCountriesQuery,
  PageQuery,
  SourceIpMapping,
  UpdateByocTrunkParams,
  UpdateConnectionPolicyTargetParams,
  UpdateDialingPermissionsSettingsParams,
  UpdateIpRecordParams,
  UpdateSourceIpMappingParams,
  VoiceMeta,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link VoiceClient}. */
export interface VoiceClientOptions {
  /** API root, defaults to `https://voice.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP basic authentication. */
  authToken?: string;
  /** Async credential supplier, invoked before every request (supports rotation). */
  getCredentials?: () =>
    | Promise<{ accountSid: string; authToken: string } | undefined>
    | { accountSid: string; authToken: string }
    | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: object;
  form?: object;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class VoiceApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VoiceApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://voice.twilio.com";

const HTTP_METHOD_VALUES: ReadonlySet<string> = new Set<HttpMethod>(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodeBasic(value: string): string {
  return btoa(value);
}

function encodePathValue(name: string, raw: string): string {
  if (raw.length === 0) {
    throw new Error(`Path parameter ${name} must not be empty`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Path parameter ${name} must not contain CR or LF`);
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter ${name}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: object
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(name, String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/** Serialises a Twilio form body, preserving OpenAPI property order and casing. */
export function encodeForm(form: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value !== undefined && value !== null) {
      params.append(key, String(value));
    }
  }
  return params.toString();
}

function assertHttpMethod(value: string): string {
  if (!HTTP_METHOD_VALUES.has(value)) {
    throw new Error(`Unsupported HTTP method value: ${value}`);
  }
  return value;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof VoiceApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Twilio Voice API v1. */
export class VoiceClient {
  readonly baseUrl: string;
  private readonly accountSid?: string;
  private readonly authToken?: string;
  private readonly getCredentials?: VoiceClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: VoiceClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof VoiceApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async resolveCredentials(): Promise<{ accountSid: string; authToken: string } | undefined> {
    if (this.getCredentials) {
      return this.getCredentials();
    }
    if (this.accountSid !== undefined && this.authToken !== undefined) {
      return { accountSid: this.accountSid, authToken: this.authToken };
    }
    return undefined;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const credentials = await this.resolveCredentials();
    if (credentials) {
      headers.set(
        "Authorization",
        rejectHeaderInjection(`Basic ${encodeBasic(`${credentials.accountSid}:${credentials.authToken}`)}`)
      );
    }
    let payload: BodyInit | undefined;
    if (opts.form !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      payload = encodeForm(opts.form);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new VoiceApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- archived calls ------------------------------------------------------

  /** `DELETE /v1/Archives/{Date}/Calls/{Sid}` - Delete an archived call record. */
  async deleteArchivedCall(date: string, sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Archives/{Date}/Calls/{Sid}", { pathParams: { Date: date, Sid: sid } });
  }

  // ---- BYOC trunks ---------------------------------------------------------

  /** `GET /v1/ByocTrunks` - Lists BYOC trunks. */
  listByocTrunks(query: PageQuery = {}): Promise<{ byoc_trunks?: ByocTrunk[]; meta?: VoiceMeta }> {
    return this.request<{ byoc_trunks?: ByocTrunk[]; meta?: VoiceMeta }>("GET", "/v1/ByocTrunks", { query });
  }

  /** `POST /v1/ByocTrunks` - Creates a BYOC trunk. */
  createByocTrunk(params: CreateByocTrunkParams): Promise<ByocTrunk> {
    if (params.StatusCallbackMethod !== undefined) {
      assertHttpMethod(params.StatusCallbackMethod);
    }
    if (params.VoiceFallbackMethod !== undefined) {
      assertHttpMethod(params.VoiceFallbackMethod);
    }
    if (params.VoiceMethod !== undefined) {
      assertHttpMethod(params.VoiceMethod);
    }
    return this.request<ByocTrunk>("POST", "/v1/ByocTrunks", { form: params });
  }

  /** `DELETE /v1/ByocTrunks/{Sid}` - Deletes a BYOC trunk. */
  async deleteByocTrunk(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/ByocTrunks/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/ByocTrunks/{Sid}` - Fetches a BYOC trunk. */
  fetchByocTrunk(sid: string): Promise<ByocTrunk> {
    return this.request<ByocTrunk>("GET", "/v1/ByocTrunks/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v1/ByocTrunks/{Sid}` - Updates a BYOC trunk. */
  updateByocTrunk(sid: string, params: UpdateByocTrunkParams): Promise<ByocTrunk> {
    return this.request<ByocTrunk>("POST", "/v1/ByocTrunks/{Sid}", { pathParams: { Sid: sid }, form: params });
  }

  // ---- connection policies -------------------------------------------------

  /** `GET /v1/ConnectionPolicies` - Lists connection policies. */
  listConnectionPolicies(query: PageQuery = {}): Promise<{
    connection_policies?: ConnectionPolicy[];
    meta?: VoiceMeta;
  }> {
    return this.request<{ connection_policies?: ConnectionPolicy[]; meta?: VoiceMeta }>(
      "GET",
      "/v1/ConnectionPolicies",
      { query }
    );
  }

  /** `POST /v1/ConnectionPolicies` - Creates a connection policy. */
  createConnectionPolicy(params: ConnectionPolicyParams): Promise<ConnectionPolicy> {
    return this.request<ConnectionPolicy>("POST", "/v1/ConnectionPolicies", { form: params });
  }

  /** `GET /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets` - Lists connection policy targets. */
  listConnectionPolicyTargets(
    connectionPolicySid: string,
    query: PageQuery = {}
  ): Promise<{ targets?: ConnectionPolicyTarget[]; meta?: VoiceMeta }> {
    return this.request<{ targets?: ConnectionPolicyTarget[]; meta?: VoiceMeta }>(
      "GET",
      "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets",
      { pathParams: { ConnectionPolicySid: connectionPolicySid }, query }
    );
  }

  /** `POST /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets` - Creates a connection policy target. */
  createConnectionPolicyTarget(
    connectionPolicySid: string,
    params: CreateConnectionPolicyTargetParams
  ): Promise<ConnectionPolicyTarget> {
    return this.request<ConnectionPolicyTarget>("POST", "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets", {
      pathParams: { ConnectionPolicySid: connectionPolicySid },
      form: params,
    });
  }

  /** `DELETE /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}` - Deletes a target. */
  async deleteConnectionPolicyTarget(connectionPolicySid: string, sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}", {
      pathParams: { ConnectionPolicySid: connectionPolicySid, Sid: sid },
    });
  }

  /** `GET /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}` - Fetches a target. */
  fetchConnectionPolicyTarget(connectionPolicySid: string, sid: string): Promise<ConnectionPolicyTarget> {
    return this.request<ConnectionPolicyTarget>("GET", "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}", {
      pathParams: { ConnectionPolicySid: connectionPolicySid, Sid: sid },
    });
  }

  /** `POST /v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}` - Updates a target. */
  updateConnectionPolicyTarget(
    connectionPolicySid: string,
    sid: string,
    params: UpdateConnectionPolicyTargetParams
  ): Promise<ConnectionPolicyTarget> {
    return this.request<ConnectionPolicyTarget>("POST", "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}", {
      pathParams: { ConnectionPolicySid: connectionPolicySid, Sid: sid },
      form: params,
    });
  }

  /** `DELETE /v1/ConnectionPolicies/{Sid}` - Deletes a connection policy. */
  async deleteConnectionPolicy(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/ConnectionPolicies/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/ConnectionPolicies/{Sid}` - Fetches a connection policy. */
  fetchConnectionPolicy(sid: string): Promise<ConnectionPolicy> {
    return this.request<ConnectionPolicy>("GET", "/v1/ConnectionPolicies/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v1/ConnectionPolicies/{Sid}` - Updates a connection policy. */
  updateConnectionPolicy(sid: string, params: ConnectionPolicyParams): Promise<ConnectionPolicy> {
    return this.request<ConnectionPolicy>("POST", "/v1/ConnectionPolicies/{Sid}", {
      pathParams: { Sid: sid },
      form: params,
    });
  }

  // ---- dialing permissions -------------------------------------------------

  /** `POST /v1/DialingPermissions/BulkCountryUpdates` - Creates a bulk country update. */
  createDialingPermissionsCountryBulkUpdate(
    params: CreateBulkCountryUpdateParams
  ): Promise<DialingPermissionsCountryBulkUpdate> {
    return this.request<DialingPermissionsCountryBulkUpdate>("POST", "/v1/DialingPermissions/BulkCountryUpdates", {
      form: params,
    });
  }

  /** `GET /v1/DialingPermissions/Countries` - Lists dialing permission countries. */
  listDialingPermissionsCountries(
    query: ListDialingPermissionsCountriesQuery & PageQuery = {}
  ): Promise<{ content?: DialingPermissionsCountry[]; meta?: VoiceMeta }> {
    return this.request<{ content?: DialingPermissionsCountry[]; meta?: VoiceMeta }>(
      "GET",
      "/v1/DialingPermissions/Countries",
      { query }
    );
  }

  /** `GET /v1/DialingPermissions/Countries/{IsoCode}` - Fetches a country's permissions. */
  fetchDialingPermissionsCountry(isoCode: string): Promise<DialingPermissionsCountry> {
    return this.request<DialingPermissionsCountry>("GET", "/v1/DialingPermissions/Countries/{IsoCode}", {
      pathParams: { IsoCode: isoCode },
    });
  }

  /** `GET /v1/DialingPermissions/Countries/{IsoCode}/HighRiskSpecialPrefixes` - Lists high-risk prefixes. */
  listDialingPermissionsHrsPrefixes(
    isoCode: string,
    query: PageQuery = {}
  ): Promise<{ content?: DialingPermissionsHrsPrefix[]; meta?: VoiceMeta }> {
    return this.request<{ content?: DialingPermissionsHrsPrefix[]; meta?: VoiceMeta }>(
      "GET",
      "/v1/DialingPermissions/Countries/{IsoCode}/HighRiskSpecialPrefixes",
      { pathParams: { IsoCode: isoCode }, query }
    );
  }

  // ---- IP records ----------------------------------------------------------

  /** `GET /v1/IpRecords` - Lists IP records. */
  listIpRecords(query: PageQuery = {}): Promise<{ ip_records?: IpRecord[]; meta?: VoiceMeta }> {
    return this.request<{ ip_records?: IpRecord[]; meta?: VoiceMeta }>("GET", "/v1/IpRecords", { query });
  }

  /** `POST /v1/IpRecords` - Creates an IP record. */
  createIpRecord(params: CreateIpRecordParams): Promise<IpRecord> {
    return this.request<IpRecord>("POST", "/v1/IpRecords", { form: params });
  }

  /** `DELETE /v1/IpRecords/{Sid}` - Deletes an IP record. */
  async deleteIpRecord(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/IpRecords/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/IpRecords/{Sid}` - Fetches an IP record. */
  fetchIpRecord(sid: string): Promise<IpRecord> {
    return this.request<IpRecord>("GET", "/v1/IpRecords/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v1/IpRecords/{Sid}` - Updates an IP record. */
  updateIpRecord(sid: string, params: UpdateIpRecordParams): Promise<IpRecord> {
    return this.request<IpRecord>("POST", "/v1/IpRecords/{Sid}", { pathParams: { Sid: sid }, form: params });
  }

  // ---- settings ------------------------------------------------------------

  /** `GET /v1/Settings` - Fetches dialing permissions settings. */
  fetchDialingPermissionsSettings(): Promise<DialingPermissionsSettings> {
    return this.request<DialingPermissionsSettings>("GET", "/v1/Settings");
  }

  /** `POST /v1/Settings` - Updates dialing permissions settings. */
  updateDialingPermissionsSettings(
    params: UpdateDialingPermissionsSettingsParams
  ): Promise<DialingPermissionsSettings> {
    return this.request<DialingPermissionsSettings>("POST", "/v1/Settings", { form: params });
  }

  // ---- source IP mappings --------------------------------------------------

  /** `GET /v1/SourceIpMappings` - Lists source IP mappings. */
  listSourceIpMappings(query: PageQuery = {}): Promise<{ source_ip_mappings?: SourceIpMapping[]; meta?: VoiceMeta }> {
    return this.request<{ source_ip_mappings?: SourceIpMapping[]; meta?: VoiceMeta }>("GET", "/v1/SourceIpMappings", {
      query,
    });
  }

  /** `POST /v1/SourceIpMappings` - Creates a source IP mapping. */
  createSourceIpMapping(params: CreateSourceIpMappingParams): Promise<SourceIpMapping> {
    return this.request<SourceIpMapping>("POST", "/v1/SourceIpMappings", { form: params });
  }

  /** `DELETE /v1/SourceIpMappings/{Sid}` - Deletes a source IP mapping. */
  async deleteSourceIpMapping(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/SourceIpMappings/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/SourceIpMappings/{Sid}` - Fetches a source IP mapping. */
  fetchSourceIpMapping(sid: string): Promise<SourceIpMapping> {
    return this.request<SourceIpMapping>("GET", "/v1/SourceIpMappings/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v1/SourceIpMappings/{Sid}` - Updates a source IP mapping. */
  updateSourceIpMapping(sid: string, params: UpdateSourceIpMappingParams): Promise<SourceIpMapping> {
    return this.request<SourceIpMapping>("POST", "/v1/SourceIpMappings/{Sid}", {
      pathParams: { Sid: sid },
      form: params,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/Archives/{Date}/Calls/{Sid}", operationId: "DeleteArchivedCall" },
  { method: "GET", path: "/v1/ByocTrunks", operationId: "ListByocTrunk" },
  { method: "POST", path: "/v1/ByocTrunks", operationId: "CreateByocTrunk" },
  { method: "DELETE", path: "/v1/ByocTrunks/{Sid}", operationId: "DeleteByocTrunk" },
  { method: "GET", path: "/v1/ByocTrunks/{Sid}", operationId: "FetchByocTrunk" },
  { method: "POST", path: "/v1/ByocTrunks/{Sid}", operationId: "UpdateByocTrunk" },
  { method: "GET", path: "/v1/ConnectionPolicies", operationId: "ListConnectionPolicy" },
  { method: "POST", path: "/v1/ConnectionPolicies", operationId: "CreateConnectionPolicy" },
  {
    method: "GET",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets",
    operationId: "ListConnectionPolicyTarget",
  },
  {
    method: "POST",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets",
    operationId: "CreateConnectionPolicyTarget",
  },
  {
    method: "DELETE",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}",
    operationId: "DeleteConnectionPolicyTarget",
  },
  {
    method: "GET",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}",
    operationId: "FetchConnectionPolicyTarget",
  },
  {
    method: "POST",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}",
    operationId: "UpdateConnectionPolicyTarget",
  },
  { method: "DELETE", path: "/v1/ConnectionPolicies/{Sid}", operationId: "DeleteConnectionPolicy" },
  { method: "GET", path: "/v1/ConnectionPolicies/{Sid}", operationId: "FetchConnectionPolicy" },
  { method: "POST", path: "/v1/ConnectionPolicies/{Sid}", operationId: "UpdateConnectionPolicy" },
  {
    method: "POST",
    path: "/v1/DialingPermissions/BulkCountryUpdates",
    operationId: "CreateDialingPermissionsCountryBulkUpdate",
  },
  { method: "GET", path: "/v1/DialingPermissions/Countries", operationId: "ListDialingPermissionsCountry" },
  {
    method: "GET",
    path: "/v1/DialingPermissions/Countries/{IsoCode}",
    operationId: "FetchDialingPermissionsCountry",
  },
  {
    method: "GET",
    path: "/v1/DialingPermissions/Countries/{IsoCode}/HighRiskSpecialPrefixes",
    operationId: "ListDialingPermissionsHrsPrefixes",
  },
  { method: "GET", path: "/v1/IpRecords", operationId: "ListIpRecord" },
  { method: "POST", path: "/v1/IpRecords", operationId: "CreateIpRecord" },
  { method: "DELETE", path: "/v1/IpRecords/{Sid}", operationId: "DeleteIpRecord" },
  { method: "GET", path: "/v1/IpRecords/{Sid}", operationId: "FetchIpRecord" },
  { method: "POST", path: "/v1/IpRecords/{Sid}", operationId: "UpdateIpRecord" },
  { method: "GET", path: "/v1/Settings", operationId: "FetchDialingPermissionsSettings" },
  { method: "POST", path: "/v1/Settings", operationId: "UpdateDialingPermissionsSettings" },
  { method: "GET", path: "/v1/SourceIpMappings", operationId: "ListSourceIpMapping" },
  { method: "POST", path: "/v1/SourceIpMappings", operationId: "CreateSourceIpMapping" },
  { method: "DELETE", path: "/v1/SourceIpMappings/{Sid}", operationId: "DeleteSourceIpMapping" },
  { method: "GET", path: "/v1/SourceIpMappings/{Sid}", operationId: "FetchSourceIpMapping" },
  { method: "POST", path: "/v1/SourceIpMappings/{Sid}", operationId: "UpdateSourceIpMapping" },
];
