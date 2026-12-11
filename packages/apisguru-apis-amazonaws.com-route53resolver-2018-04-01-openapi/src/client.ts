/**
 * Zero-dependency TypeScript SDK for Amazon Route 53 Resolver (2018-04-01).
 *
 * Every operation is an AWS JSON 1.1 POST to the service root carrying an
 * `X-Amz-Target` header and an optional JSON body. The whole surface is
 * table-driven: one row per operation, one generic request function, and the
 * per-operation methods are installed on the prototype from that table.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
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

/** Configuration for {@link Route53ResolverClient}. */
export interface Route53ResolverClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Parsed JSON response. Fields are optional because every operation differs. */
export interface ResponseJson extends JsonObject {
  ResolverRule?: { Id?: string; DomainName?: string; Name?: string; Status?: string };
  ResolverRules?: Array<{ Id?: string; DomainName?: string; Name?: string }>;
  ResolverRuleAssociation?: { Id?: string; ResolverRuleId?: string; VPCId?: string };
  ResolverRuleAssociations?: Array<{ Id?: string; ResolverRuleId?: string }>;
  ResolverEndpoint?: { Id?: string; Name?: string; Status?: string };
  ResolverEndpoints?: Array<{ Id?: string; Name?: string }>;
  ResolverConfigs?: Array<{ Id?: string; ResourceId?: string }>;
  ResolverDnssecConfigs?: Array<{ Id?: string; ResourceId?: string }>;
  ResolverQueryLogConfigs?: Array<{ Id?: string }>;
  NextToken?: string;
  MaxResults?: number;
  TotalCount?: number;
  TotalFilteredCount?: number;
  Tags?: Array<{ Key?: string; Value?: string }>;
  ResolverRulePolicy?: string;
  ReturnValue?: boolean;
}

/** Error thrown for every non-2xx response. */
export class Route53ResolverApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "Route53ResolverApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://route53resolver.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Route53Resolver";

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateFirewallRuleGroup",
  "AssociateResolverEndpointIpAddress",
  "AssociateResolverQueryLogConfig",
  "AssociateResolverRule",
  "CreateFirewallDomainList",
  "CreateFirewallRule",
  "CreateFirewallRuleGroup",
  "CreateOutpostResolver",
  "CreateResolverEndpoint",
  "CreateResolverQueryLogConfig",
  "CreateResolverRule",
  "DeleteFirewallDomainList",
  "DeleteFirewallRule",
  "DeleteFirewallRuleGroup",
  "DeleteOutpostResolver",
  "DeleteResolverEndpoint",
  "DeleteResolverQueryLogConfig",
  "DeleteResolverRule",
  "DisassociateFirewallRuleGroup",
  "DisassociateResolverEndpointIpAddress",
  "DisassociateResolverQueryLogConfig",
  "DisassociateResolverRule",
  "GetFirewallConfig",
  "GetFirewallDomainList",
  "GetFirewallRuleGroup",
  "GetFirewallRuleGroupAssociation",
  "GetFirewallRuleGroupPolicy",
  "GetOutpostResolver",
  "GetResolverConfig",
  "GetResolverDnssecConfig",
  "GetResolverEndpoint",
  "GetResolverQueryLogConfig",
  "GetResolverQueryLogConfigAssociation",
  "GetResolverQueryLogConfigPolicy",
  "GetResolverRule",
  "GetResolverRuleAssociation",
  "GetResolverRulePolicy",
  "ImportFirewallDomains",
  "ListFirewallConfigs",
  "ListFirewallDomainLists",
  "ListFirewallDomains",
  "ListFirewallRuleGroupAssociations",
  "ListFirewallRuleGroups",
  "ListFirewallRules",
  "ListOutpostResolvers",
  "ListResolverConfigs",
  "ListResolverDnssecConfigs",
  "ListResolverEndpointIpAddresses",
  "ListResolverEndpoints",
  "ListResolverQueryLogConfigAssociations",
  "ListResolverQueryLogConfigs",
  "ListResolverRuleAssociations",
  "ListResolverRules",
  "ListTagsForResource",
  "PutFirewallRuleGroupPolicy",
  "PutResolverQueryLogConfigPolicy",
  "PutResolverRulePolicy",
  "TagResource",
  "UntagResource",
  "UpdateFirewallConfig",
  "UpdateFirewallDomains",
  "UpdateFirewallRule",
  "UpdateFirewallRuleGroupAssociation",
  "UpdateOutpostResolver",
  "UpdateResolverConfig",
  "UpdateResolverDnssecConfig",
  "UpdateResolverEndpoint",
  "UpdateResolverRule",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

/** camelCase SDK method name that implements `operationId`. */
export function methodName(operationId: OperationId): Uncapitalize<OperationId> {
  return `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}` as Uncapitalize<OperationId>;
}

const RETRYABLE = [429, 500, 502, 503, 504];

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/** Signature shared by every per-operation SDK method. */
type Invoke = (body?: JsonObject, options?: RequestOptions) => Promise<ResponseJson>;

/** One method per OpenAPI operation, installed on the prototype at load time. */
export interface Route53ResolverClient {
  associateFirewallRuleGroup: Invoke;
  associateResolverEndpointIpAddress: Invoke;
  associateResolverQueryLogConfig: Invoke;
  associateResolverRule: Invoke;
  createFirewallDomainList: Invoke;
  createFirewallRule: Invoke;
  createFirewallRuleGroup: Invoke;
  createOutpostResolver: Invoke;
  createResolverEndpoint: Invoke;
  createResolverQueryLogConfig: Invoke;
  createResolverRule: Invoke;
  deleteFirewallDomainList: Invoke;
  deleteFirewallRule: Invoke;
  deleteFirewallRuleGroup: Invoke;
  deleteOutpostResolver: Invoke;
  deleteResolverEndpoint: Invoke;
  deleteResolverQueryLogConfig: Invoke;
  deleteResolverRule: Invoke;
  disassociateFirewallRuleGroup: Invoke;
  disassociateResolverEndpointIpAddress: Invoke;
  disassociateResolverQueryLogConfig: Invoke;
  disassociateResolverRule: Invoke;
  getFirewallConfig: Invoke;
  getFirewallDomainList: Invoke;
  getFirewallRuleGroup: Invoke;
  getFirewallRuleGroupAssociation: Invoke;
  getFirewallRuleGroupPolicy: Invoke;
  getOutpostResolver: Invoke;
  getResolverConfig: Invoke;
  getResolverDnssecConfig: Invoke;
  getResolverEndpoint: Invoke;
  getResolverQueryLogConfig: Invoke;
  getResolverQueryLogConfigAssociation: Invoke;
  getResolverQueryLogConfigPolicy: Invoke;
  getResolverRule: Invoke;
  getResolverRuleAssociation: Invoke;
  getResolverRulePolicy: Invoke;
  importFirewallDomains: Invoke;
  listFirewallConfigs: Invoke;
  listFirewallDomainLists: Invoke;
  listFirewallDomains: Invoke;
  listFirewallRuleGroupAssociations: Invoke;
  listFirewallRuleGroups: Invoke;
  listFirewallRules: Invoke;
  listOutpostResolvers: Invoke;
  listResolverConfigs: Invoke;
  listResolverDnssecConfigs: Invoke;
  listResolverEndpointIpAddresses: Invoke;
  listResolverEndpoints: Invoke;
  listResolverQueryLogConfigAssociations: Invoke;
  listResolverQueryLogConfigs: Invoke;
  listResolverRuleAssociations: Invoke;
  listResolverRules: Invoke;
  listTagsForResource: Invoke;
  putFirewallRuleGroupPolicy: Invoke;
  putResolverQueryLogConfigPolicy: Invoke;
  putResolverRulePolicy: Invoke;
  tagResource: Invoke;
  untagResource: Invoke;
  updateFirewallConfig: Invoke;
  updateFirewallDomains: Invoke;
  updateFirewallRule: Invoke;
  updateFirewallRuleGroupAssociation: Invoke;
  updateOutpostResolver: Invoke;
  updateResolverConfig: Invoke;
  updateResolverDnssecConfig: Invoke;
  updateResolverEndpoint: Invoke;
  updateResolverRule: Invoke;
}

/** Client for Amazon Route 53 Resolver. */
export class Route53ResolverClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Route53ResolverClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://route53resolver.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  /**
   * Sends one operation, retrying throttling and transient failures with
   * `Retry-After` aware backoff while honouring timeouts and abort signals.
   */
  async request(
    operationId: OperationId,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<ResponseJson> {
    const query: Record<string, string | number | undefined> = {};
    if (body !== undefined) {
      for (const key of ["MaxResults", "NextToken"]) {
        const value = body[key];
        if (typeof value === "string" || typeof value === "number") {
          query[key] = value;
        }
      }
    }
    const url = this.buildUrl(appendQuery(this.operationPath(operationId), query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as ResponseJson;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE.includes(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new Route53ResolverApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Route53ResolverApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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
}

const prototype = Route53ResolverClient.prototype as unknown as Record<string, Invoke>;
for (const operationId of OPERATION_IDS) {
  prototype[methodName(operationId)] = function (
    this: Route53ResolverClient,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<ResponseJson> {
    return this.request(operationId, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: Route53ResolverClientConfig = {}): Route53ResolverClient {
  return new Route53ResolverClient(config);
}
