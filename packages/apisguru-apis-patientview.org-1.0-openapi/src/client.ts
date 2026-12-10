/**
 * Zero-dependency TypeScript SDK for the PatientView REST API
 * (`apisguru-apis-patientview.org-1.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation of the OpenAPI document is exposed by {@link OrchidClient}
 * and listed in {@link SDK_ENDPOINTS}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the PatientView OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/auth/login", operationId: "logIn" },
  { method: "DELETE", path: "/auth/logout/{token}", operationId: "logOut" },
  { method: "GET", path: "/auth/{token}/basicuserinformation", operationId: "getBasicUserInformation" },
  { method: "GET", path: "/patient/{userId}/basic", operationId: "getBasicPatientDetails" },
  { method: "GET", path: "/patientmanagement/diagnoses", operationId: "getPatientManagementDiagnoses" },
  { method: "GET", path: "/patientmanagement/lookuptypes", operationId: "getPatientManagementLookupTypes" },
  { method: "POST", path: "/patientmanagement/validate", operationId: "validatePatientManagement" },
  {
    method: "GET",
    path: "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}",
    operationId: "getPatientManagement",
  },
  {
    method: "POST",
    path: "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}",
    operationId: "savePatientManagement",
  },
  {
    method: "POST",
    path: "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}/surgeries",
    operationId: "savePatientManagementSurgeries",
  },
  {
    method: "GET",
    path: "/user/{userId}/availableobservationheadings",
    operationId: "getAvailableObservationHeadings",
  },
  { method: "GET", path: "/user/{userId}/observations", operationId: "getObservationsByCodes" },
  { method: "GET", path: "/user/{userId}/observations/{code}", operationId: "getObservationsByCode" },
  {
    method: "GET",
    path: "/user/{userId}/observations/{code}/patiententered",
    operationId: "getPatientEnteredObservationsByCode",
  },
  {
    method: "GET",
    path: "/user/{userId}/patiententeredobservationheadings",
    operationId: "getPatientEnteredObservationHeadings",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted in a query string. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays become repeated params). */
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined;

/** Value accepted in a path template slot. */
export type PathValue = string | number;

/** Loose JSON object for payloads the document leaves open-ended. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** `Credentials` request schema for `POST /auth/login`. */
export interface Credentials {
  readonly username?: string;
  readonly password?: string;
  readonly apiKey?: string;
}

/** `UserToken` response schema of `POST /auth/login`. */
export interface UserToken extends JsonObject {
  readonly token?: string;
  readonly expiration?: string;
  readonly secretWord?: string;
  readonly user?: JsonObject;
}

/** `User` response schema of `GET /auth/{token}/basicuserinformation`. */
export interface User extends JsonObject {
  readonly id?: number;
  readonly username?: string;
  readonly forename?: string;
  readonly surname?: string;
  readonly email?: string;
}

/** `Code` schema returned by the patient management lookups. */
export interface Code extends JsonObject {
  readonly id?: number;
  readonly code?: string;
  readonly description?: string;
  readonly fullDescription?: string;
}

/** `LookupType` schema returned by `GET /patientmanagement/lookuptypes`. */
export interface LookupType extends JsonObject {
  readonly id?: number;
  readonly type?: string;
  readonly description?: string;
}

/** `ObservationHeading` schema. */
export interface ObservationHeading extends JsonObject {
  readonly id?: number;
  readonly code?: string;
  readonly heading?: string;
  readonly name?: string;
  readonly units?: string;
  readonly normalRange?: string;
}

/** `FhirObservation` schema. */
export interface FhirObservation extends JsonObject {
  readonly id?: number;
  readonly identifier?: string;
  readonly name?: string;
  readonly value?: string;
  readonly units?: string;
  readonly applies?: string;
}

/** `FhirObservationPage` schema returned by `GET /user/{userId}/observations`. */
export interface FhirObservationPage extends JsonObject {
  readonly data?: readonly JsonObject[];
  readonly totalElements?: number;
  readonly totalPages?: number;
}

/** `PatientManagement` request/response schema. */
export interface PatientManagement extends JsonObject {
  readonly groupCode?: string;
  readonly identifier?: string;
  readonly condition?: JsonObject;
  readonly patient?: JsonObject;
  readonly observations?: readonly JsonObject[];
  readonly encounters?: readonly JsonObject[];
  readonly practitioners?: readonly JsonObject[];
}

/** `Patient` schema returned by `GET /patient/{userId}/basic`. */
export interface Patient extends JsonObject {
  readonly id?: number;
  readonly diagnosisCodes?: readonly Code[];
  readonly fhirObservations?: readonly FhirObservation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Token sent as the `X-Auth-Token` header on every request. */
  token?: string;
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

/** Per-call options. */
export interface RequestOptions {
  /** Aborts the request when signalled. */
  signal?: AbortSignal;
  /** Overrides the client token for this call. */
  token?: string;
}

/** Parameters identifying a patient management record. */
export interface PatientManagementKey {
  readonly userId: number;
  readonly groupId: number;
  readonly identifierId: number;
}

/** Parameters of `GET /user/{userId}/observations`. */
export interface ObservationsByCodesParams {
  readonly userId: number;
  readonly code: readonly string[];
  readonly limit: number;
  readonly offset: number;
  readonly orderDirection: string;
}

/** Parameters of the observation endpoints keyed by code. */
export interface ObservationCodeParams {
  readonly userId: number;
  readonly code: string;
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

const DEFAULT_BASE_URL = "https://www.patientview.org";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

interface RequestSpec {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the PatientView REST API.
 *
 * @example
 * const client = new OrchidClient();
 * const session = await client.logIn({ username: "user", password: "secret" });
 * const me = await client.getBasicUserInformation(session.token ?? "");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, PathValue>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /auth/login` — authenticate and receive a `UserToken`. */
  async logIn(credentials: Credentials, options: RequestOptions = {}): Promise<UserToken> {
    return this.request<UserToken>("POST", "/auth/login", { body: credentials, options });
  }

  /** `DELETE /auth/logout/{token}` — invalidate a session token. */
  async logOut(token: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/auth/logout/{token}", {
      pathParams: { token },
      options,
    });
  }

  /** `GET /auth/{token}/basicuserinformation` — profile and group roles for a token. */
  async getBasicUserInformation(token: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/auth/{token}/basicuserinformation", {
      pathParams: { token },
      options,
    });
  }

  /** `GET /patient/{userId}/basic` — basic FHIR-backed patient details. */
  async getBasicPatientDetails(userId: number, options: RequestOptions = {}): Promise<Patient[]> {
    return this.request<Patient[]>("GET", "/patient/{userId}/basic", {
      pathParams: { userId },
      options,
    });
  }

  /** `GET /patientmanagement/diagnoses` — diagnosis codes available for entry. */
  async getPatientManagementDiagnoses(options: RequestOptions = {}): Promise<Code[]> {
    return this.request<Code[]>("GET", "/patientmanagement/diagnoses", { options });
  }

  /** `GET /patientmanagement/lookuptypes` — lookup type catalogue. */
  async getPatientManagementLookupTypes(options: RequestOptions = {}): Promise<LookupType[]> {
    return this.request<LookupType[]>("GET", "/patientmanagement/lookuptypes", { options });
  }

  /** `POST /patientmanagement/validate` — validate a patient management payload. */
  async validatePatientManagement(
    patientManagement: PatientManagement,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("POST", "/patientmanagement/validate", {
      body: patientManagement,
      options,
    });
  }

  /** `GET /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}`. */
  async getPatientManagement(
    params: PatientManagementKey,
    options: RequestOptions = {}
  ): Promise<PatientManagement> {
    return this.request<PatientManagement>(
      "GET",
      "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}",
      { pathParams: patientManagementPath(params), options }
    );
  }

  /** `POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}`. */
  async savePatientManagement(
    params: PatientManagementKey,
    patientManagement: PatientManagement,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}",
      { pathParams: patientManagementPath(params), body: patientManagement, options }
    );
  }

  /** `POST /patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}/surgeries`. */
  async savePatientManagementSurgeries(
    params: PatientManagementKey,
    patientManagement: PatientManagement,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      "/patientmanagement/{userId}/group/{groupId}/identifier/{identifierId}/surgeries",
      { pathParams: patientManagementPath(params), body: patientManagement, options }
    );
  }

  /** `GET /user/{userId}/availableobservationheadings` — observation types with data. */
  async getAvailableObservationHeadings(
    userId: number,
    options: RequestOptions = {}
  ): Promise<ObservationHeading[]> {
    return this.request<ObservationHeading[]>("GET", "/user/{userId}/availableobservationheadings", {
      pathParams: { userId },
      options,
    });
  }

  /** `GET /user/{userId}/observations` — one page of observations for many codes. */
  async getObservationsByCodes(
    params: ObservationsByCodesParams,
    options: RequestOptions = {}
  ): Promise<FhirObservationPage> {
    return this.request<FhirObservationPage>("GET", "/user/{userId}/observations", {
      pathParams: { userId: params.userId },
      query: {
        code: params.code,
        limit: params.limit,
        offset: params.offset,
        orderDirection: params.orderDirection,
      },
      options,
    });
  }

  /** `GET /user/{userId}/observations/{code}` — every observation of one code. */
  async getObservationsByCode(
    params: ObservationCodeParams,
    options: RequestOptions = {}
  ): Promise<FhirObservation[]> {
    return this.request<FhirObservation[]>("GET", "/user/{userId}/observations/{code}", {
      pathParams: { userId: params.userId, code: params.code },
      options,
    });
  }

  /** `GET /user/{userId}/observations/{code}/patiententered` — patient entered observations. */
  async getPatientEnteredObservationsByCode(
    params: ObservationCodeParams,
    options: RequestOptions = {}
  ): Promise<FhirObservation[]> {
    return this.request<FhirObservation[]>(
      "GET",
      "/user/{userId}/observations/{code}/patiententered",
      { pathParams: { userId: params.userId, code: params.code }, options }
    );
  }

  /** `GET /user/{userId}/patiententeredobservationheadings`. */
  async getPatientEnteredObservationHeadings(
    userId: number,
    options: RequestOptions = {}
  ): Promise<ObservationHeading[]> {
    return this.request<ObservationHeading[]>(
      "GET",
      "/user/{userId}/patiententeredobservationheadings",
      { pathParams: { userId }, options }
    );
  }

  private async request<T>(method: string, path: string, spec: RequestSpec = {}): Promise<T> {
    const url = this.buildUrl(path, spec.pathParams, spec.query);
    const token = spec.options?.token ?? this.token;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("X-Auth-Token", sanitizeHeaderValue(token));
        }
        let payload: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
        spec.options?.signal?.removeEventListener("abort", forwardAbort);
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

function patientManagementPath(params: PatientManagementKey): Record<string, PathValue> {
  return { userId: params.userId, groupId: params.groupId, identifierId: params.identifierId };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
