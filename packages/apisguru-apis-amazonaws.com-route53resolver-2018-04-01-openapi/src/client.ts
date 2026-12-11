/**
 * Zero-dependency TypeScript SDK for Amazon Route 53 Resolver (2018-04-01).
 *
 * Every operation is an AWS JSON 1.1 POST to the service root carrying an
 * `X-Amz-Target` header. The request pipeline (origin locking, paging query
 * parameters, retries, timeouts, abort signals) lives in `@factory/core`;
 * this module declares only the service origin, the operation table and the
 * `SDK_ENDPOINTS` manifest covering 100% of the OpenAPI operations.
 */
import {
  AwsJsonClient,
  AwsJsonError,
  installAwsOperations,
  type AwsClientConfig,
  type AwsEndpointSpec,
  type AwsInvoke,
  type AwsJsonObject,
  type AwsRequestOptions,
} from "@factory/core";
import { methodName } from "./naming";

/** Loose JSON object shape used for free-form payloads. */
export type JsonObject = AwsJsonObject;
/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export type EndpointSpec = AwsEndpointSpec;
/** Options accepted by every SDK method. */
export type RequestOptions = AwsRequestOptions;
/** Signature shared by every per-operation SDK method. */
export type Invoke = AwsInvoke<ResponseJson>;

/** Parsed JSON response. Fields are optional because every operation differs. */
export interface ResponseJson extends AwsJsonObject {
  ResolverRule?: { Id?: string; DomainName?: string; Name?: string; Status?: string };
  ResolverRules?: Array<{ Id?: string; DomainName?: string; Name?: string }>;
  ResolverEndpoint?: { Id?: string; Name?: string; Status?: string };
  ResolverEndpoints?: Array<{ Id?: string; Name?: string }>;
  ResolverQueryLogConfigs?: Array<{ Id?: string }>;
  NextToken?: string;
  MaxResults?: number;
  Tags?: Array<{ Key?: string; Value?: string }>;
  ReturnValue?: boolean;
}

/** Error thrown for every non-2xx response. */
export class Route53ResolverApiError extends AwsJsonError {
  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message, status, body, code);
    this.name = "Route53ResolverApiError";
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://route53resolver.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Route53Resolver";

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateFirewallRuleGroup", "AssociateResolverEndpointIpAddress",
  "AssociateResolverQueryLogConfig", "AssociateResolverRule", "CreateFirewallDomainList",
  "CreateFirewallRule", "CreateFirewallRuleGroup", "CreateOutpostResolver",
  "CreateResolverEndpoint", "CreateResolverQueryLogConfig", "CreateResolverRule",
  "DeleteFirewallDomainList", "DeleteFirewallRule", "DeleteFirewallRuleGroup",
  "DeleteOutpostResolver", "DeleteResolverEndpoint", "DeleteResolverQueryLogConfig",
  "DeleteResolverRule", "DisassociateFirewallRuleGroup",
  "DisassociateResolverEndpointIpAddress", "DisassociateResolverQueryLogConfig",
  "DisassociateResolverRule", "GetFirewallConfig", "GetFirewallDomainList",
  "GetFirewallRuleGroup", "GetFirewallRuleGroupAssociation", "GetFirewallRuleGroupPolicy",
  "GetOutpostResolver", "GetResolverConfig", "GetResolverDnssecConfig", "GetResolverEndpoint",
  "GetResolverQueryLogConfig", "GetResolverQueryLogConfigAssociation",
  "GetResolverQueryLogConfigPolicy", "GetResolverRule", "GetResolverRuleAssociation",
  "GetResolverRulePolicy", "ImportFirewallDomains", "ListFirewallConfigs",
  "ListFirewallDomainLists", "ListFirewallDomains", "ListFirewallRuleGroupAssociations",
  "ListFirewallRuleGroups", "ListFirewallRules", "ListOutpostResolvers", "ListResolverConfigs",
  "ListResolverDnssecConfigs", "ListResolverEndpointIpAddresses", "ListResolverEndpoints",
  "ListResolverQueryLogConfigAssociations", "ListResolverQueryLogConfigs",
  "ListResolverRuleAssociations", "ListResolverRules", "ListTagsForResource",
  "PutFirewallRuleGroupPolicy", "PutResolverQueryLogConfigPolicy", "PutResolverRulePolicy",
  "TagResource", "UntagResource", "UpdateFirewallConfig", "UpdateFirewallDomains",
  "UpdateFirewallRule", "UpdateFirewallRuleGroupAssociation", "UpdateOutpostResolver",
  "UpdateResolverConfig", "UpdateResolverDnssecConfig", "UpdateResolverEndpoint",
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

/** Configuration for {@link Route53ResolverClient}. */
export interface Route53ResolverClientConfig extends AwsClientConfig {
  region?: string;
}

/** Shared transport configured for Route 53 Resolver. */
class ResolverClientBase extends AwsJsonClient<ResponseJson> {
  constructor(config: Route53ResolverClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    super(config, {
      baseUrl: `https://route53resolver.${region}.amazonaws.com`,
      target: SERVICE_TARGET_PREFIX,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  }

  protected createError(
    message: string,
    status: number,
    body: unknown,
    code?: string
  ): AwsJsonError {
    return new Route53ResolverApiError(message, status, body, code);
  }
}

installAwsOperations<ResponseJson>(ResolverClientBase.prototype, OPERATION_IDS, methodName);

/** Client for Amazon Route 53 Resolver: one method per OpenAPI operation. */
export type Route53ResolverClient = ResolverClientBase & {
  [K in OperationId as Uncapitalize<K>]: Invoke;
};

/** Client constructor for Amazon Route 53 Resolver. */
export const Route53ResolverClient = ResolverClientBase as unknown as new (
  config?: Route53ResolverClientConfig
) => Route53ResolverClient;

/** Creates a client with the given configuration. */
export function createClient(config: Route53ResolverClientConfig = {}): Route53ResolverClient {
  return new Route53ResolverClient(config);
}
