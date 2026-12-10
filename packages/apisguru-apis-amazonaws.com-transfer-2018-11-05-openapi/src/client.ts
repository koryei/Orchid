/**
 * Zero-dependency TypeScript SDK for the AWS Transfer Family API (2018-11-05).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are AWS JSON 1.1 documents dispatched by the
 * `X-Amz-Target` header; signing is done by the caller and passed in through the
 * `Authorization` header.
 */

/** Loose object shape used for the JSON request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Query values accepted by the SDK helpers. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query string of one request. */
export type QueryParams = Record<string, QueryValue>;

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://transfer.${DEFAULT_REGION}.amazonaws.com`;

/** Content type of the AWS JSON 1.1 protocol used by Transfer Family. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";

/** Request members that the Transfer Family API also exposes as query parameters. */
export const QUERY_KEYS = ["MaxResults", "NextToken"] as const;

/**
 * Every operation of the API with its required request members.
 *
 * This object is the single source of truth for {@link SDK_ENDPOINTS}, the typed
 * client methods and the MCP tool input schemas.
 */
export const OPERATIONS = {
  CreateAccess: ["Role", "ServerId", "ExternalId"],
  CreateAgreement: ["ServerId", "LocalProfileId", "PartnerProfileId", "BaseDirectory", "AccessRole"],
  CreateConnector: ["Url", "AccessRole"],
  CreateProfile: ["As2Id", "ProfileType"],
  CreateServer: [],
  CreateUser: ["Role", "ServerId", "UserName"],
  CreateWorkflow: ["Steps"],
  DeleteAccess: ["ServerId", "ExternalId"],
  DeleteAgreement: ["AgreementId", "ServerId"],
  DeleteCertificate: ["CertificateId"],
  DeleteConnector: ["ConnectorId"],
  DeleteHostKey: ["ServerId", "HostKeyId"],
  DeleteProfile: ["ProfileId"],
  DeleteServer: ["ServerId"],
  DeleteSshPublicKey: ["ServerId", "SshPublicKeyId", "UserName"],
  DeleteUser: ["ServerId", "UserName"],
  DeleteWorkflow: ["WorkflowId"],
  DescribeAccess: ["ServerId", "ExternalId"],
  DescribeAgreement: ["AgreementId", "ServerId"],
  DescribeCertificate: ["CertificateId"],
  DescribeConnector: ["ConnectorId"],
  DescribeExecution: ["ExecutionId", "WorkflowId"],
  DescribeHostKey: ["ServerId", "HostKeyId"],
  DescribeProfile: ["ProfileId"],
  DescribeSecurityPolicy: ["SecurityPolicyName"],
  DescribeServer: ["ServerId"],
  DescribeUser: ["ServerId", "UserName"],
  DescribeWorkflow: ["WorkflowId"],
  ImportCertificate: ["Usage", "Certificate"],
  ImportHostKey: ["ServerId", "HostKeyBody"],
  ImportSshPublicKey: ["ServerId", "SshPublicKeyBody", "UserName"],
  ListAccesses: ["ServerId"],
  ListAgreements: ["ServerId"],
  ListCertificates: [],
  ListConnectors: [],
  ListExecutions: ["WorkflowId"],
  ListHostKeys: ["ServerId"],
  ListProfiles: [],
  ListSecurityPolicies: [],
  ListServers: [],
  ListTagsForResource: ["Arn"],
  ListUsers: ["ServerId"],
  ListWorkflows: [],
  SendWorkflowStepState: ["WorkflowId", "ExecutionId", "Token", "Status"],
  StartFileTransfer: ["ConnectorId"],
  StartServer: ["ServerId"],
  StopServer: ["ServerId"],
  TagResource: ["Arn", "Tags"],
  TestConnection: ["ConnectorId"],
  TestIdentityProvider: ["ServerId", "UserName"],
  UntagResource: ["Arn", "TagKeys"],
  UpdateAccess: ["ServerId", "ExternalId"],
  UpdateAgreement: ["AgreementId", "ServerId"],
  UpdateCertificate: ["CertificateId"],
  UpdateConnector: ["ConnectorId"],
  UpdateHostKey: ["ServerId", "HostKeyId", "Description"],
  UpdateProfile: ["ProfileId"],
  UpdateServer: ["ServerId"],
  UpdateUser: ["ServerId", "UserName"],
} as const satisfies Record<string, readonly string[]>;

/** Name of one API operation, e.g. `"CreateServer"`. */
export type OpName = keyof typeof OPERATIONS;

/**
 * Typed request document of an operation: every required member is a `string`
 * and any other member of the service model is accepted as `unknown`.
 */
export type OpInput<K extends OpName> = {
  [F in (typeof OPERATIONS)[K][number]]: string;
} & {
  [key: string]: unknown;
};

/** The `/#X-Amz-Target=...` path template of an operation, as declared in the spec. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=TransferService.${operationId}`;
}

/** Extracts the `X-Amz-Target` header value from a path produced by {@link targetPath}. */
export function targetOf(path: string): string | undefined {
  const marker = "#X-Amz-Target=";
  const at = path.indexOf(marker);
  return at < 0 ? undefined : decodeURIComponent(path.slice(at + marker.length));
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (Object.keys(OPERATIONS) as OpName[]).map(
  (operationId) => ({ method: "POST", path: targetPath(operationId), operationId })
);

/** Error thrown for every non-2xx response. */
export class TransferApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TransferApiError";
    this.status = status;
    this.body = body;
  }
}

/** Configuration for {@link TransferClient}. */
export interface TransferClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, item]);
      }
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function parseBody(text: string): JsonObject {
  if (text.trim() === "") {
    return {};
  }
  const parsed: unknown = JSON.parse(text);
  if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed as JsonObject;
  }
  return { value: parsed };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Transfer Family API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every operation method stays a thin wrapper.
 */
export class TransferClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TransferClientConfig = {}) {
    const base =
      config.baseUrl ??
      (config.region === undefined ? DEFAULT_BASE_URL : `https://transfer.${config.region}.amazonaws.com`);
    this.baseUrl = base.replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request(
    method: string,
    rawPath: string,
    body: JsonObject | undefined,
    query: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const hashAt = rawPath.indexOf("#");
    const pathname = hashAt < 0 ? rawPath : rawPath.slice(0, hashAt);
    const url = this.buildUrl(appendQuery(pathname, query));
    const target = targetOf(rawPath);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", CONTENT_TYPE);
        }
        if (target !== undefined) {
          headers.set("X-Amz-Target", target);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        if (response.ok) {
          return parseBody(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new TransferApiError(
          `HTTP ${response.status} for ${method} ${rawPath}`,
          response.status,
          text
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TransferApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Dispatches one operation by name. `MaxResults` and `NextToken` are moved
   * from the document into the query string, matching the service model.
   */
  dispatch(operationId: string, input?: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    const payload: JsonObject = input === undefined ? {} : { ...input };
    const query: QueryParams = {};
    for (const key of QUERY_KEYS) {
      const value = payload[key];
      if (typeof value === "string") {
        query[key] = value;
        delete payload[key];
      }
    }
    return this.request("POST", targetPath(operationId), payload, query, options);
  }

  /** Typed variant of {@link dispatch} for a known operation. */
  call<K extends OpName>(
    operationId: K,
    input?: OpInput<K>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.dispatch(operationId, input, options);
  }

  createAccess(i: OpInput<"CreateAccess">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAccess", i, o);
  }
  createAgreement(i: OpInput<"CreateAgreement">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAgreement", i, o);
  }
  createConnector(i: OpInput<"CreateConnector">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateConnector", i, o);
  }
  createProfile(i: OpInput<"CreateProfile">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateProfile", i, o);
  }
  createServer(i?: OpInput<"CreateServer">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateServer", i, o);
  }
  createUser(i: OpInput<"CreateUser">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateUser", i, o);
  }
  createWorkflow(i: OpInput<"CreateWorkflow">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateWorkflow", i, o);
  }
  deleteAccess(i: OpInput<"DeleteAccess">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteAccess", i, o);
  }
  deleteAgreement(i: OpInput<"DeleteAgreement">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteAgreement", i, o);
  }
  deleteCertificate(i: OpInput<"DeleteCertificate">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteCertificate", i, o);
  }
  deleteConnector(i: OpInput<"DeleteConnector">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteConnector", i, o);
  }
  deleteHostKey(i: OpInput<"DeleteHostKey">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteHostKey", i, o);
  }
  deleteProfile(i: OpInput<"DeleteProfile">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteProfile", i, o);
  }
  deleteServer(i: OpInput<"DeleteServer">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteServer", i, o);
  }
  deleteSshPublicKey(i: OpInput<"DeleteSshPublicKey">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteSshPublicKey", i, o);
  }
  deleteUser(i: OpInput<"DeleteUser">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteUser", i, o);
  }
  deleteWorkflow(i: OpInput<"DeleteWorkflow">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteWorkflow", i, o);
  }
  describeAccess(i: OpInput<"DescribeAccess">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeAccess", i, o);
  }
  describeAgreement(i: OpInput<"DescribeAgreement">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeAgreement", i, o);
  }
  describeCertificate(i: OpInput<"DescribeCertificate">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeCertificate", i, o);
  }
  describeConnector(i: OpInput<"DescribeConnector">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeConnector", i, o);
  }
  describeExecution(i: OpInput<"DescribeExecution">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeExecution", i, o);
  }
  describeHostKey(i: OpInput<"DescribeHostKey">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeHostKey", i, o);
  }
  describeProfile(i: OpInput<"DescribeProfile">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeProfile", i, o);
  }
  describeSecurityPolicy(
    i: OpInput<"DescribeSecurityPolicy">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeSecurityPolicy", i, o);
  }
  describeServer(i: OpInput<"DescribeServer">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeServer", i, o);
  }
  describeUser(i: OpInput<"DescribeUser">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeUser", i, o);
  }
  describeWorkflow(i: OpInput<"DescribeWorkflow">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeWorkflow", i, o);
  }
  importCertificate(i: OpInput<"ImportCertificate">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ImportCertificate", i, o);
  }
  importHostKey(i: OpInput<"ImportHostKey">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ImportHostKey", i, o);
  }
  importSshPublicKey(i: OpInput<"ImportSshPublicKey">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ImportSshPublicKey", i, o);
  }
  listAccesses(i: OpInput<"ListAccesses">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAccesses", i, o);
  }
  listAgreements(i: OpInput<"ListAgreements">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAgreements", i, o);
  }
  listCertificates(i?: OpInput<"ListCertificates">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListCertificates", i, o);
  }
  listConnectors(i?: OpInput<"ListConnectors">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListConnectors", i, o);
  }
  listExecutions(i: OpInput<"ListExecutions">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListExecutions", i, o);
  }
  listHostKeys(i: OpInput<"ListHostKeys">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListHostKeys", i, o);
  }
  listProfiles(i?: OpInput<"ListProfiles">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListProfiles", i, o);
  }
  listSecurityPolicies(i?: OpInput<"ListSecurityPolicies">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListSecurityPolicies", i, o);
  }
  listServers(i?: OpInput<"ListServers">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListServers", i, o);
  }
  listTagsForResource(i: OpInput<"ListTagsForResource">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", i, o);
  }
  listUsers(i: OpInput<"ListUsers">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListUsers", i, o);
  }
  listWorkflows(i?: OpInput<"ListWorkflows">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListWorkflows", i, o);
  }
  sendWorkflowStepState(
    i: OpInput<"SendWorkflowStepState">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("SendWorkflowStepState", i, o);
  }
  startFileTransfer(i: OpInput<"StartFileTransfer">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("StartFileTransfer", i, o);
  }
  startServer(i: OpInput<"StartServer">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("StartServer", i, o);
  }
  stopServer(i: OpInput<"StopServer">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("StopServer", i, o);
  }
  tagResource(i: OpInput<"TagResource">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", i, o);
  }
  testConnection(i: OpInput<"TestConnection">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("TestConnection", i, o);
  }
  testIdentityProvider(i: OpInput<"TestIdentityProvider">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("TestIdentityProvider", i, o);
  }
  untagResource(i: OpInput<"UntagResource">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", i, o);
  }
  updateAccess(i: OpInput<"UpdateAccess">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAccess", i, o);
  }
  updateAgreement(i: OpInput<"UpdateAgreement">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAgreement", i, o);
  }
  updateCertificate(i: OpInput<"UpdateCertificate">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateCertificate", i, o);
  }
  updateConnector(i: OpInput<"UpdateConnector">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateConnector", i, o);
  }
  updateHostKey(i: OpInput<"UpdateHostKey">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateHostKey", i, o);
  }
  updateProfile(i: OpInput<"UpdateProfile">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateProfile", i, o);
  }
  updateServer(i: OpInput<"UpdateServer">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateServer", i, o);
  }
  updateUser(i: OpInput<"UpdateUser">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateUser", i, o);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TransferClientConfig = {}): TransferClient {
  return new TransferClient(config);
}
