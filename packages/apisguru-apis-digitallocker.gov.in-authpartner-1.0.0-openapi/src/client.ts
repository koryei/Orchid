/**
 * Zero-dependency TypeScript SDK for the DigiLocker Authorized Partner API
 * (`apisguru-apis-digitallocker.gov.in-authpartner-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`,
 * `URLSearchParams` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/account/1/pushuri", operationId: "Push URI to Account id" },
  { method: "POST", path: "/account/2/verify", operationId: "Verify Account id" },
  { method: "GET", path: "/oauth2/1/authorize", operationId: "Get Authorization Code id" },
  { method: "POST", path: "/oauth2/1/code", operationId: "Get Device Code id" },
  { method: "POST", path: "/oauth2/1/file/upload", operationId: "Upload File to Locker id" },
  { method: "GET", path: "/oauth2/1/file/{uri}", operationId: "Get File from URI id" },
  { method: "GET", path: "/oauth2/1/files/", operationId: "Get List of Self Uploaded Documents" },
  { method: "GET", path: "/oauth2/1/files/issued", operationId: "Get List of issued Documents Version1 id" },
  { method: "GET", path: "/oauth2/1/files/{id}", operationId: "Get List of Self Uploaded Documents id" },
  { method: "POST", path: "/oauth2/1/pull/doctype", operationId: "Get List of Documents Provided by an Issuer id" },
  { method: "POST", path: "/oauth2/1/pull/issuers", operationId: "Get List of Issuers id" },
  { method: "POST", path: "/oauth2/1/pull/parameters", operationId: "Get Search Parameters for a Document id" },
  { method: "POST", path: "/oauth2/1/pull/pulldocument", operationId: "Pull Document id" },
  { method: "POST", path: "/oauth2/1/revoke", operationId: "get token revocation id" },
  { method: "POST", path: "/oauth2/1/token", operationId: "getaccesstoken id" },
  { method: "GET", path: "/oauth2/1/user", operationId: "Account Detail API id" },
  { method: "GET", path: "/oauth2/1/xml/{uri}", operationId: "Get Certificate Data in XML Format from URI id" },
  { method: "GET", path: "/oauth2/2/files/issued", operationId: "Get List of issued Documents id" },
  { method: "GET", path: "/oauth2/2/xml/eaadhaar", operationId: "Get e-Aadhaar Data in XML Format id" },
  { method: "POST", path: "/signup/1/demoauthverify", operationId: "Verify OTP id" },
  { method: "POST", path: "/signup/2/demoauth", operationId: "SIGN UP id" },
  { method: "POST", path: "/statistics/1/counts", operationId: "Get Statistics id" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a urlencoded form field. */
export type FormValue = string | number | boolean | null | undefined;

/** Value accepted as a multipart form field. */
export type MultipartValue = FormValue | Blob;

/** Parsed JSON payload with an unknown shape. */
export type JsonRecord = Record<string, unknown>;

/** Binary response payload (PDF, PNG, JPEG or XML bytes). */
export interface BinaryResponse {
  /** Value of the `Content-Type` response header. */
  readonly contentType: string;
  /** Raw response bytes. */
  readonly bytes: Uint8Array;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth client id issued on the Partners Portal. */
  clientId?: string;
  /** OAuth client secret issued on the Partners Portal. */
  clientSecret?: string;
  /** Bearer access token sent as `Authorization: Bearer <token>`. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

/** Signed partner request body shared by HMAC protected endpoints. */
export type SignedRequest = {
  clientid?: string;
  hmac?: string;
  ts?: string;
};

/** Body of `POST /account/1/pushuri`. */
export type PushUriRequest = SignedRequest & {
  action?: string;
  digilockerid?: number;
  uri?: string;
  docid?: string;
  issuedate?: string;
  validfrom?: number;
  validto?: string;
};

/** Body of `POST /account/2/verify`. */
export type VerifyAccountRequest = SignedRequest & {
  uid?: number;
  mobile?: number;
};

/** Response of `POST /account/2/verify`. */
export type VerifyAccountResponse = {
  registered: string;
  digilockerid: string;
};

/** Query parameters of `GET /oauth2/1/authorize`. */
export type AuthorizeQuery = {
  client_id?: string;
  response_type: string;
  redirect_uri: string;
  state: string;
  Code_challenge?: string;
  Code_challenge_method?: string;
  dl_flow?: string;
  Verified_mobile?: number;
};

/** Body of `POST /oauth2/1/code`. */
export type DeviceCodeRequest = {
  client_id?: string;
  response_type?: string;
  dl_username?: string;
  dl_mobile?: number;
};

/** Response of `POST /oauth2/1/code`. */
export type DeviceCodeResponse = {
  device_code: string;
  dl_masked_mobile: number;
  dl_masked_email: string;
  expires_in: number;
};

/** Binary upload accepted by `POST /oauth2/1/file/upload`. */
export type UploadFileRequest = {
  /** File content: a `Blob` for binary payloads or a string for text payloads. */
  file: Blob | string;
  /** Mime type of the file, sent as `Content-Type`. */
  contentType: string;
  /** Destination path including the file name, sent as the `path` header. */
  path?: string;
  /** Base64 HMAC-SHA256 of the file content, sent as the `hmac` header. */
  hmac?: string;
};

/** Response of `POST /oauth2/1/file/upload`. */
export type FileUploadResponse = {
  details?: { Path: string; size: string };
};

/** Body of `POST /oauth2/1/pull/doctype`. */
export type DocTypeRequest = SignedRequest & { orgid?: string };

/** Body of `POST /oauth2/1/pull/issuers`. */
export type IssuersRequest = SignedRequest;

/** Body of `POST /oauth2/1/pull/parameters`. */
export type SearchParametersRequest = SignedRequest & { orgid?: string; doctype?: string };

/** Body of `POST /oauth2/1/pull/pulldocument`. */
export type PullDocumentRequest = {
  orgid?: string;
  doctype?: string;
  consent?: string;
  chasis_no?: string;
  reg_no?: string;
};

/** Body of `POST /oauth2/1/revoke`. */
export type RevokeTokenRequest = {
  token: string;
  token_type_hint?: "refresh_token" | "access_token";
};

/** Body of `POST /oauth2/1/token` (authorization code, device code or refresh token grant). */
export type AccessTokenRequest = {
  grant_type: string;
  client_id?: string;
  client_secret?: string;
  code?: string;
  code_verifier?: string;
  redirect_uri?: string;
  device_code?: string;
  dl_otp?: string;
  refresh_token?: string;
};

/** Response of `POST /oauth2/1/token`. */
export type AccessResponse = {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
  refresh_token?: string;
  digilocker_id?: string;
  name?: string;
  dob?: number;
  gender?: "M" | "F" | "T";
  eaadhar?: "Y" | "N";
  reference_key?: string;
};

/** Response of `GET /oauth2/1/user`. */
export type UserDetailsResponse = {
  details?: {
    digilockerid: string;
    name: string;
    dob: string;
    gender: "M" | "F" | "T";
    eaadhaar: "Y" | "N";
  };
};

/** Body of `POST /signup/1/demoauthverify`. */
export type VerifyOtpRequest = {
  clientid?: string;
  hmac?: string;
  ts?: string;
  mobile?: number;
  otp?: number;
};

/** Body of `POST /signup/2/demoauth`. */
export type SignUpRequest = {
  clientid?: string;
  hmac?: string;
  ts?: string;
  uid?: number;
  name?: string;
  dob?: number;
  gender?: "M" | "F" | "T";
  mobile?: number;
  verification?: string;
  consent?: string;
  demoauth?: string;
};

/** Body of `POST /statistics/1/counts`. */
export type StatisticsRequest = SignedRequest;

/** Internal description of a single HTTP call. */
interface SendParams {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  json?: unknown;
  form?: Record<string, FormValue>;
  multipart?: Record<string, MultipartValue>;
  body?: BodyInit;
  contentType?: string;
  accept?: string;
}

const DEFAULT_BASE_URL = "https://betaapi.digitallocker.gov.in/public";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the DigiLocker Authorized Partner API.
 *
 * @example
 * const client = new OrchidClient({ clientId: "ABCDEFG", accessToken: token });
 * const user = await client.getUserDetails();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly clientId: string | undefined;
  private readonly clientSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The OAuth client id configured for this client, if any. */
  get configuredClientId(): string | undefined {
    return this.clientId;
  }

  /** Replace the bearer token used for authenticated calls. */
  setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{name}` path parameters with URL-encoded values. */
  buildPath(template: string, params?: Record<string, string | number>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** `POST /account/1/pushuri` — push, update or delete a URI in an account. */
  pushUri(request: PushUriRequest, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/account/1/pushuri",
      { multipart: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `POST /account/2/verify` — check whether a mobile or Aadhaar number is registered. */
  verifyAccount(request: VerifyAccountRequest, options: RequestOptions = {}): Promise<VerifyAccountResponse> {
    return this.json<VerifyAccountResponse>(
      "POST",
      "/account/2/verify",
      { multipart: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `GET /oauth2/1/authorize` — start the OAuth authorization code flow. */
  getAuthorizationCode(query: AuthorizeQuery, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>("GET", "/oauth2/1/authorize", { query: { ...query } }, options);
  }

  /** `POST /oauth2/1/code` — obtain a device code for limited input devices. */
  getDeviceCode(request: DeviceCodeRequest, options: RequestOptions = {}): Promise<DeviceCodeResponse> {
    return this.json<DeviceCodeResponse>(
      "POST",
      "/oauth2/1/code",
      { json: request, accept: "application/json" },
      options
    );
  }

  /** `POST /oauth2/1/file/upload` — upload a file into the user locker. */
  uploadFile(request: UploadFileRequest, options: RequestOptions = {}): Promise<FileUploadResponse> {
    const headers: Record<string, string> = {};
    if (request.path !== undefined) {
      headers.path = request.path;
    }
    if (request.hmac !== undefined) {
      headers.hmac = request.hmac;
    }
    return this.json<FileUploadResponse>(
      "POST",
      "/oauth2/1/file/upload",
      { headers, body: request.file, contentType: request.contentType, accept: "application/json" },
      options
    );
  }

  /** `GET /oauth2/1/file/{uri}` — download an issued or uploaded document. */
  getFile(uri: string, options: RequestOptions = {}): Promise<BinaryResponse> {
    return this.binary("GET", "/oauth2/1/file/{uri}", { path: { uri } }, options);
  }

  /** `GET /oauth2/1/files/` — list the root folder of self uploaded documents. */
  listFiles(options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>("GET", "/oauth2/1/files/", { accept: "application/json" }, options);
  }

  /** `GET /oauth2/1/files/issued` — list issued documents (version 1). */
  listIssuedDocuments(options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>("GET", "/oauth2/1/files/issued", { accept: "application/json" }, options);
  }

  /** `GET /oauth2/1/files/{id}` — list the content of a locker folder. */
  listFilesById(id: string, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>("GET", "/oauth2/1/files/{id}", { path: { id }, accept: "application/json" }, options);
  }

  /** `POST /oauth2/1/pull/doctype` — list the document types of an issuer. */
  listIssuerDocuments(request: DocTypeRequest, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/oauth2/1/pull/doctype",
      { form: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `POST /oauth2/1/pull/issuers` — list the issuers registered with DigiLocker. */
  listIssuers(request: IssuersRequest = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/oauth2/1/pull/issuers",
      { form: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `POST /oauth2/1/pull/parameters` — search parameters of a document type. */
  getSearchParameters(request: SearchParametersRequest, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/oauth2/1/pull/parameters",
      { form: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `POST /oauth2/1/pull/pulldocument` — pull a document from the issuer repository. */
  pullDocument(request: PullDocumentRequest, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/oauth2/1/pull/pulldocument",
      { form: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `POST /oauth2/1/revoke` — revoke an access or refresh token. */
  async revokeToken(request: RevokeTokenRequest, options: RequestOptions = {}): Promise<void> {
    const response = await this.execute("POST", "/oauth2/1/revoke", { json: request }, options);
    await response.text();
  }

  /** `POST /oauth2/1/token` — exchange a code, device code or refresh token for an access token. */
  getAccessToken(request: AccessTokenRequest, options: RequestOptions = {}): Promise<AccessResponse> {
    const body: AccessTokenRequest = { ...request };
    if (body.client_id === undefined && this.clientId !== undefined) {
      body.client_id = this.clientId;
    }
    if (body.client_secret === undefined && this.clientSecret !== undefined) {
      body.client_secret = this.clientSecret;
    }
    return this.json<AccessResponse>("POST", "/oauth2/1/token", { json: body, accept: "application/json" }, options);
  }

  /** `GET /oauth2/1/user` — account details of the token holder. */
  getUserDetails(options: RequestOptions = {}): Promise<UserDetailsResponse> {
    return this.json<UserDetailsResponse>("GET", "/oauth2/1/user", { accept: "application/json" }, options);
  }

  /** `GET /oauth2/1/xml/{uri}` — certificate data in machine readable XML. */
  getXml(uri: string, options: RequestOptions = {}): Promise<string> {
    return this.text("GET", "/oauth2/1/xml/{uri}", { path: { uri }, accept: "application/xml" }, options);
  }

  /** `GET /oauth2/2/files/issued` — list issued documents (version 2). */
  listIssuedDocumentsV2(options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>("GET", "/oauth2/2/files/issued", { accept: "application/json" }, options);
  }

  /** `GET /oauth2/2/xml/eaadhaar` — e-Aadhaar data in XML format. */
  getEaadhaarXml(options: RequestOptions = {}): Promise<string> {
    return this.text("GET", "/oauth2/2/xml/eaadhaar", { accept: "application/xml" }, options);
  }

  /** `POST /signup/1/demoauthverify` — verify the sign-up OTP. */
  verifyOtp(request: VerifyOtpRequest, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/signup/1/demoauthverify",
      { multipart: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `POST /signup/2/demoauth` — create a DigiLocker account after Aadhaar demographic authentication. */
  signUp(request: SignUpRequest, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/signup/2/demoauth",
      { multipart: { ...request }, accept: "application/json" },
      options
    );
  }

  /** `POST /statistics/1/counts` — DigiLocker usage statistics. */
  getStatistics(request: StatisticsRequest = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.json<JsonRecord>(
      "POST",
      "/statistics/1/counts",
      { multipart: { ...request }, accept: "application/json" },
      options
    );
  }

  private buildHeaders(params: SendParams): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(params.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.accessToken !== undefined) {
      headers.set("authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
    }
    headers.set("accept", params.accept ?? "application/json");
    return headers;
  }

  private buildBody(params: SendParams, headers: Headers): BodyInit | undefined {
    if (params.body !== undefined) {
      if (params.contentType !== undefined) {
        headers.set("content-type", params.contentType);
      }
      return params.body;
    }
    if (params.json !== undefined) {
      headers.set("content-type", "application/json");
      return JSON.stringify(params.json);
    }
    if (params.form !== undefined) {
      headers.set("content-type", "application/x-www-form-urlencoded");
      const form = new URLSearchParams();
      for (const [key, value] of Object.entries(params.form)) {
        if (value === undefined || value === null) continue;
        form.set(key, String(value));
      }
      return form;
    }
    if (params.multipart !== undefined) {
      const data = new FormData();
      for (const [key, value] of Object.entries(params.multipart)) {
        if (value === undefined || value === null) continue;
        if (value instanceof Blob) {
          data.append(key, value);
        } else {
          data.append(key, String(value));
        }
      }
      return data;
    }
    return undefined;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }

  private async execute(
    method: string,
    template: string,
    params: SendParams,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(this.buildPath(template, params.path), params.query);
    const headers = this.buildHeaders(params);
    const body = method === "GET" || method === "HEAD" ? undefined : this.buildBody(params, headers);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parseErrorBody(text));
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted === true || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private async json<T>(
    method: string,
    template: string,
    params: SendParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const response = await this.execute(method, template, params, options);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async text(
    method: string,
    template: string,
    params: SendParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    const response = await this.execute(method, template, params, options);
    return response.text();
  }

  private async binary(
    method: string,
    template: string,
    params: SendParams = {},
    options: RequestOptions = {}
  ): Promise<BinaryResponse> {
    const response = await this.execute(method, template, params, options);
    const buffer = await response.arrayBuffer();
    return {
      contentType: response.headers.get("content-type") ?? "application/octet-stream",
      bytes: new Uint8Array(buffer),
    };
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
