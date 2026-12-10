/**
 * Zero-dependency TypeScript SDK for the Amazon WorkMail API
 * (`apisguru-apis-amazonaws.com-workmail-2017-10-01-openapi`).
 *
 * The OpenAPI document speaks the AWS JSON protocol: every operation is a
 * `POST` to `/` carrying an `X-Amz-Target: WorkMailService.<Operation>` header
 * and a JSON request body. This SDK implements that surface one-to-one with
 * pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version of the Amazon WorkMail API. */
export const API_VERSION = "2017-10-01";

/** Default AWS region used when none is provided. */
export const DEFAULT_REGION = "us-east-1";

/** Prefix shared by every path of the OpenAPI document. */
export const TARGET_PREFIX = "/#X-Amz-Target=WorkMailService.";

/** Header carrying the operation name for the AWS JSON protocol. */
export const TARGET_HEADER = "X-Amz-Target";

/** Every operation defined by the OpenAPI document, in document order. */
export const OPERATIONS = [
  "AssociateDelegateToResource",
  "AssociateMemberToGroup",
  "AssumeImpersonationRole",
  "CancelMailboxExportJob",
  "CreateAlias",
  "CreateAvailabilityConfiguration",
  "CreateGroup",
  "CreateImpersonationRole",
  "CreateMobileDeviceAccessRule",
  "CreateOrganization",
  "CreateResource",
  "CreateUser",
  "DeleteAccessControlRule",
  "DeleteAlias",
  "DeleteAvailabilityConfiguration",
  "DeleteEmailMonitoringConfiguration",
  "DeleteGroup",
  "DeleteImpersonationRole",
  "DeleteMailboxPermissions",
  "DeleteMobileDeviceAccessOverride",
  "DeleteMobileDeviceAccessRule",
  "DeleteOrganization",
  "DeleteResource",
  "DeleteRetentionPolicy",
  "DeleteUser",
  "DeregisterFromWorkMail",
  "DeregisterMailDomain",
  "DescribeEmailMonitoringConfiguration",
  "DescribeGroup",
  "DescribeInboundDmarcSettings",
  "DescribeMailboxExportJob",
  "DescribeOrganization",
  "DescribeResource",
  "DescribeUser",
  "DisassociateDelegateFromResource",
  "DisassociateMemberFromGroup",
  "GetAccessControlEffect",
  "GetDefaultRetentionPolicy",
  "GetImpersonationRole",
  "GetImpersonationRoleEffect",
  "GetMailDomain",
  "GetMailboxDetails",
  "GetMobileDeviceAccessEffect",
  "GetMobileDeviceAccessOverride",
  "ListAccessControlRules",
  "ListAliases",
  "ListAvailabilityConfigurations",
  "ListGroupMembers",
  "ListGroups",
  "ListImpersonationRoles",
  "ListMailDomains",
  "ListMailboxExportJobs",
  "ListMailboxPermissions",
  "ListMobileDeviceAccessOverrides",
  "ListMobileDeviceAccessRules",
  "ListOrganizations",
  "ListResourceDelegates",
  "ListResources",
  "ListTagsForResource",
  "ListUsers",
  "PutAccessControlRule",
  "PutEmailMonitoringConfiguration",
  "PutInboundDmarcSettings",
  "PutMailboxPermissions",
  "PutMobileDeviceAccessOverride",
  "PutRetentionPolicy",
  "RegisterMailDomain",
  "RegisterToWorkMail",
  "ResetPassword",
  "StartMailboxExportJob",
  "TagResource",
  "TestAvailabilityConfiguration",
  "UntagResource",
  "UpdateAvailabilityConfiguration",
  "UpdateDefaultMailDomain",
  "UpdateImpersonationRole",
  "UpdateMailboxQuota",
  "UpdateMobileDeviceAccessRule",
  "UpdatePrimaryEmailAddress",
  "UpdateResource",
] as const;

/** Union of every operation identifier of the API. */
export type OperationId = (typeof OPERATIONS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PREFIX}${operationId}`,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters of a request. */
export type Query = Readonly<Record<string, QueryValue>>;

/** JSON request body of an operation. */
export type OperationInput = Readonly<Record<string, unknown>>;

/** Decoded JSON response of an operation. */
export type OperationOutput = Readonly<Record<string, unknown>>;

/**
 * Properties the OpenAPI document marks as `required` for each operation's
 * request body. Used by the SDK and the MCP server to reject incomplete calls
 * before any network traffic happens.
 */
export const REQUIRED_INPUT: Readonly<Record<OperationId, readonly string[]>> = {
  AssociateDelegateToResource: ["OrganizationId", "ResourceId", "EntityId"],
  AssociateMemberToGroup: ["OrganizationId", "GroupId", "MemberId"],
  AssumeImpersonationRole: ["OrganizationId", "ImpersonationRoleId"],
  CancelMailboxExportJob: ["ClientToken", "JobId", "OrganizationId"],
  CreateAlias: ["OrganizationId", "EntityId", "Alias"],
  CreateAvailabilityConfiguration: ["OrganizationId", "DomainName"],
  CreateGroup: ["OrganizationId", "Name"],
  CreateImpersonationRole: ["OrganizationId", "Name", "Type", "Rules"],
  CreateMobileDeviceAccessRule: ["OrganizationId", "Name", "Effect"],
  CreateOrganization: ["Alias"],
  CreateResource: ["OrganizationId", "Name", "Type"],
  CreateUser: ["OrganizationId", "Name", "DisplayName", "Password"],
  DeleteAccessControlRule: ["OrganizationId", "Name"],
  DeleteAlias: ["OrganizationId", "EntityId", "Alias"],
  DeleteAvailabilityConfiguration: ["OrganizationId", "DomainName"],
  DeleteEmailMonitoringConfiguration: ["OrganizationId"],
  DeleteGroup: ["OrganizationId", "GroupId"],
  DeleteImpersonationRole: ["OrganizationId", "ImpersonationRoleId"],
  DeleteMailboxPermissions: ["OrganizationId", "EntityId", "GranteeId"],
  DeleteMobileDeviceAccessOverride: ["OrganizationId", "UserId", "DeviceId"],
  DeleteMobileDeviceAccessRule: ["OrganizationId", "MobileDeviceAccessRuleId"],
  DeleteOrganization: ["OrganizationId", "DeleteDirectory"],
  DeleteResource: ["OrganizationId", "ResourceId"],
  DeleteRetentionPolicy: ["OrganizationId", "Id"],
  DeleteUser: ["OrganizationId", "UserId"],
  DeregisterFromWorkMail: ["OrganizationId", "EntityId"],
  DeregisterMailDomain: ["OrganizationId", "DomainName"],
  DescribeEmailMonitoringConfiguration: ["OrganizationId"],
  DescribeGroup: ["OrganizationId", "GroupId"],
  DescribeInboundDmarcSettings: ["OrganizationId"],
  DescribeMailboxExportJob: ["JobId", "OrganizationId"],
  DescribeOrganization: ["OrganizationId"],
  DescribeResource: ["OrganizationId", "ResourceId"],
  DescribeUser: ["OrganizationId", "UserId"],
  DisassociateDelegateFromResource: ["OrganizationId", "ResourceId", "EntityId"],
  DisassociateMemberFromGroup: ["OrganizationId", "GroupId", "MemberId"],
  GetAccessControlEffect: ["OrganizationId", "IpAddress", "Action"],
  GetDefaultRetentionPolicy: ["OrganizationId"],
  GetImpersonationRole: ["OrganizationId", "ImpersonationRoleId"],
  GetImpersonationRoleEffect: ["OrganizationId", "ImpersonationRoleId", "TargetUser"],
  GetMailDomain: ["OrganizationId", "DomainName"],
  GetMailboxDetails: ["OrganizationId", "UserId"],
  GetMobileDeviceAccessEffect: ["OrganizationId"],
  GetMobileDeviceAccessOverride: ["OrganizationId", "UserId", "DeviceId"],
  ListAccessControlRules: ["OrganizationId"],
  ListAliases: ["OrganizationId", "EntityId"],
  ListAvailabilityConfigurations: ["OrganizationId"],
  ListGroupMembers: ["OrganizationId", "GroupId"],
  ListGroups: ["OrganizationId"],
  ListImpersonationRoles: ["OrganizationId"],
  ListMailDomains: ["OrganizationId"],
  ListMailboxExportJobs: ["OrganizationId"],
  ListMailboxPermissions: ["OrganizationId", "EntityId"],
  ListMobileDeviceAccessOverrides: ["OrganizationId"],
  ListMobileDeviceAccessRules: ["OrganizationId"],
  ListOrganizations: [],
  ListResourceDelegates: ["OrganizationId", "ResourceId"],
  ListResources: ["OrganizationId"],
  ListTagsForResource: ["ResourceARN"],
  ListUsers: ["OrganizationId"],
  PutAccessControlRule: ["Name", "Effect", "Description", "OrganizationId"],
  PutEmailMonitoringConfiguration: ["OrganizationId", "RoleArn", "LogGroupArn"],
  PutInboundDmarcSettings: ["OrganizationId", "Enforced"],
  PutMailboxPermissions: ["OrganizationId", "EntityId", "GranteeId", "PermissionValues"],
  PutMobileDeviceAccessOverride: ["OrganizationId", "UserId", "DeviceId", "Effect"],
  PutRetentionPolicy: ["OrganizationId", "Name", "FolderConfigurations"],
  RegisterMailDomain: ["OrganizationId", "DomainName"],
  RegisterToWorkMail: ["OrganizationId", "EntityId", "Email"],
  ResetPassword: ["OrganizationId", "UserId", "Password"],
  StartMailboxExportJob: [
    "ClientToken",
    "OrganizationId",
    "EntityId",
    "RoleArn",
    "KmsKeyArn",
    "S3BucketName",
    "S3Prefix",
  ],
  TagResource: ["ResourceARN", "Tags"],
  TestAvailabilityConfiguration: ["OrganizationId"],
  UntagResource: ["ResourceARN", "TagKeys"],
  UpdateAvailabilityConfiguration: ["OrganizationId", "DomainName"],
  UpdateDefaultMailDomain: ["OrganizationId", "DomainName"],
  UpdateImpersonationRole: ["OrganizationId", "ImpersonationRoleId", "Name", "Type", "Rules"],
  UpdateMailboxQuota: ["OrganizationId", "UserId", "MailboxQuota"],
  UpdateMobileDeviceAccessRule: ["OrganizationId", "MobileDeviceAccessRuleId", "Name", "Effect"],
  UpdatePrimaryEmailAddress: ["OrganizationId", "EntityId", "Email"],
  UpdateResource: ["OrganizationId", "ResourceId"],
};

/** Constructor options for {@link WorkMailClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional WorkMail endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Lazily produced `Authorization` header (for example an AWS SigV4 value). */
  readonly getAuthHeader?: () => Promise<string | undefined> | string | undefined;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Per-call options plus query-string parameters. */
export interface CallOptions extends RequestOptions {
  readonly query?: Query;
}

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

/** Error thrown when an operation is called without its required properties. */
export class ValidationError extends Error {
  readonly operationId: string;
  readonly missing: readonly string[];

  constructor(operationId: string, missing: readonly string[]) {
    super(`${operationId} requires: ${missing.join(", ")}`);
    this.name = "ValidationError";
    this.operationId = operationId;
    this.missing = missing;
  }
}

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://workmail.${region}.amazonaws.com`;
}

/** Reject CR/LF sequences so header values cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Split the `X-Amz-Target` fragment of an OpenAPI path into a header entry. */
export function targetHeader(pathTemplate: string): Readonly<Record<string, string>> {
  const hash = pathTemplate.indexOf("#");
  if (hash < 0) {
    return {};
  }
  const fragment = pathTemplate.slice(hash + 1);
  const eq = fragment.indexOf("=");
  if (eq <= 0) {
    return {};
  }
  return { [fragment.slice(0, eq)]: fragment.slice(eq + 1) };
}

/** Path portion of an OpenAPI path (the fragment is sent as a header). */
export function pathnameOf(pathTemplate: string): string {
  const hash = pathTemplate.indexOf("#");
  const raw = hash < 0 ? pathTemplate : pathTemplate.slice(0, hash);
  return raw.startsWith("/") ? raw : `/${raw}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function asOutput(raw: unknown): OperationOutput {
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as OperationOutput;
  }
  return raw === undefined || raw === null ? {} : { value: raw };
}

/**
 * Typed client for the Amazon WorkMail API.
 *
 * @example
 * const client = new WorkMailClient({ region: "eu-west-1" });
 * const { Users } = await client.listUsers({ OrganizationId: "m-1234" });
 */
export class WorkMailClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly getAuthHeader: ClientOptions["getAuthHeader"];
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.getAuthHeader = options.getAuthHeader;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, query?: Query): URL {
    const base = new URL(this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const root = base.pathname.replace(/\/+$/, "");
    const relative = pathnameOf(pathTemplate);
    const url = new URL(`${base.origin}${root}${relative}`);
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

  /**
   * Low-level dispatch for any operation of {@link SDK_ENDPOINTS}.
   *
   * Validates the properties the OpenAPI document requires, sends the JSON
   * body with the matching `X-Amz-Target` header and decodes the response.
   */
  async request<T = OperationOutput>(
    operationId: OperationId,
    options: CallOptions & { readonly body?: OperationInput } = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const body = options.body ?? {};
    const missing = REQUIRED_INPUT[operationId].filter((key) => body[key] === undefined);
    if (missing.length > 0) {
      throw new ValidationError(operationId, missing);
    }
    const raw = await this.call(endpoint, body, options);
    return asOutput(raw) as T;
  }

  private async call(
    endpoint: EndpointSpec,
    body: OperationInput,
    options: CallOptions
  ): Promise<unknown> {
    const url = this.buildUrl(endpoint.path, options.query);
    const payload = JSON.stringify(body);
    const target = targetHeader(endpoint.path);
    const extraHeaders = options.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(target)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/x-amz-json-1.1");
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }

        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.operationId}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${endpoint.method} ${endpoint.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}
