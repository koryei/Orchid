/**
 * Semantic MCP server for Elastic Load Balancing v2 (2015-12-01).
 *
 * Every (method, path) pair of the OpenAPI document is exposed as one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  API_VERSION,
  ElbClient,
  OPERATION_NAMES,
  type ElbRequest,
  type HttpMethod,
  type JsonObject,
  type OperationName,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name, e.g. arn:aws:elasticloadbalancing:us-east-1:123456789012:loadbalancer/app/my-alb/50dc6c495c0c9188.");

const markerSchema = z.string().max(1024).optional().describe("Pagination token from a previous call.");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(400)
  .optional()
  .describe("Maximum number of results to return with this call.");

const protocolSchema = z
  .enum(["HTTP", "HTTPS", "TCP", "TLS", "UDP", "TCP_UDP", "GENEVE"])
  .describe("Listener or target group protocol.");

const tagSchema = z
  .object({ Key: z.string().min(1).max(128), Value: z.string().max(256).optional() })
  .describe("A key-value tag.");

const tagListSchema = z.array(tagSchema).min(1).describe("One or more tags.");

const certificateSchema = z
  .object({
    CertificateArn: arnSchema.optional(),
    IsDefault: z.boolean().optional(),
  })
  .describe("An SSL server certificate.");

const targetDescriptionSchema = z
  .object({
    Id: z.string().min(1).describe("Instance ID, IP address, Lambda ARN or ALB ARN."),
    Port: z.number().int().min(1).max(65535).optional(),
    AvailabilityZone: z.string().optional(),
  })
  .describe("A target for a target group.");

const actionSchema = z
  .object({
    Type: z.enum([
      "forward",
      "authenticate-oidc",
      "authenticate-cognito",
      "redirect",
      "fixed-response",
    ]),
    TargetGroupArn: arnSchema.optional(),
    Order: z.number().int().min(1).max(50000).optional(),
    ForwardConfig: z.record(z.unknown()).optional(),
    RedirectConfig: z.record(z.unknown()).optional(),
    FixedResponseConfig: z.record(z.unknown()).optional(),
    AuthenticateOidcConfig: z.record(z.unknown()).optional(),
    AuthenticateCognitoConfig: z.record(z.unknown()).optional(),
  })
  .describe("An action performed by a listener rule.");

const ruleConditionSchema = z
  .object({
    Field: z.enum([
      "http-header",
      "http-request-method",
      "host-header",
      "path-pattern",
      "query-string",
      "source-ip",
    ]),
    Values: z.array(z.string()).optional(),
    HostHeaderConfig: z.record(z.unknown()).optional(),
    PathPatternConfig: z.record(z.unknown()).optional(),
    HttpHeaderConfig: z.record(z.unknown()).optional(),
    QueryStringConfig: z.record(z.unknown()).optional(),
    HttpRequestMethodConfig: z.record(z.unknown()).optional(),
    SourceIpConfig: z.record(z.unknown()).optional(),
  })
  .describe("A condition of a listener rule.");

const ipAddressTypeSchema = z
  .enum(["ipv4", "dualstack"])
  .describe("IP address type used by the subnets.");

const matcherSchema = z
  .object({ HttpCode: z.string().optional(), GrpcCode: z.string().optional() })
  .describe("Success codes for target group health checks.");

const loadBalancerAttributeSchema = z
  .object({ Key: z.string().optional(), Value: z.string().optional() })
  .describe("A load balancer attribute.");

const targetGroupAttributeSchema = z
  .object({ Key: z.string().optional(), Value: z.string().optional() })
  .describe("A target group attribute.");

const subnetMappingSchema = z
  .object({
    SubnetId: z.string().optional(),
    AllocationId: z.string().optional(),
    PrivateIPv4Address: z.string().optional(),
    IPv6Address: z.string().optional(),
  })
  .describe("A subnet mapping.");

const rulePriorityPairSchema = z
  .object({ RuleArn: arnSchema.optional(), Priority: z.number().int().min(1).max(50000).optional() })
  .describe("A rule and its new priority.");

const emptySchema = z.object({}).describe("This operation takes no input parameters.");

const describeCommon = {
  Marker: markerSchema,
  PageSize: pageSizeSchema,
};

/** Schemas for each operation, keyed by operation name. */
export const OPERATION_INPUTS: Record<OperationName, z.ZodTypeAny> = {
  AddListenerCertificates: z.object({
    ListenerArn: arnSchema,
    Certificates: z.array(certificateSchema).min(1),
  }),
  AddTags: z.object({ ResourceArns: z.array(arnSchema).min(1), Tags: tagListSchema }),
  CreateListener: z.object({
    LoadBalancerArn: arnSchema,
    Protocol: protocolSchema.optional(),
    Port: z.number().int().min(1).max(65535).optional(),
    SslPolicy: z.string().optional(),
    Certificates: z.array(certificateSchema).optional(),
    DefaultActions: z.array(actionSchema).min(1),
    AlpnPolicy: z.array(z.string()).optional(),
    Tags: tagListSchema.optional(),
  }),
  CreateLoadBalancer: z
    .object({
      Name: z.string().min(1).max(32),
      Subnets: z.array(z.string()).optional(),
      SubnetMappings: z.array(subnetMappingSchema).optional(),
      SecurityGroups: z.array(z.string()).optional(),
      Scheme: z.enum(["internet-facing", "internal"]).optional(),
      Tags: tagListSchema.optional(),
      Type: z.enum(["application", "network", "gateway"]).optional(),
      IpAddressType: ipAddressTypeSchema.optional(),
      CustomerOwnedIpv4Pool: z.string().max(256).optional(),
    })
    .refine((input) => input.Subnets === undefined || input.SubnetMappings === undefined, {
      message: "Specify either Subnets or SubnetMappings, not both.",
    }),
  CreateRule: z.object({
    ListenerArn: arnSchema,
    Conditions: z.array(ruleConditionSchema).min(1),
    Priority: z.number().int().min(1).max(50000),
    Actions: z.array(actionSchema).min(1),
    Tags: tagListSchema.optional(),
  }),
  CreateTargetGroup: z.object({
    Name: z.string().min(1).max(32),
    Protocol: protocolSchema.optional(),
    ProtocolVersion: z.string().optional(),
    Port: z.number().int().min(1).max(65535).optional(),
    VpcId: z.string().optional(),
    HealthCheckProtocol: protocolSchema.optional(),
    HealthCheckPort: z.string().optional(),
    HealthCheckEnabled: z.boolean().optional(),
    HealthCheckPath: z.string().min(1).max(1024).optional(),
    HealthCheckIntervalSeconds: z.number().int().min(5).max(300).optional(),
    HealthCheckTimeoutSeconds: z.number().int().min(2).max(120).optional(),
    HealthyThresholdCount: z.number().int().min(2).max(10).optional(),
    UnhealthyThresholdCount: z.number().int().min(2).max(10).optional(),
    Matcher: matcherSchema.optional(),
    TargetType: z.enum(["instance", "ip", "lambda", "alb"]).optional(),
    Tags: tagListSchema.optional(),
    IpAddressType: z.enum(["ipv4", "ipv6"]).optional(),
  }),
  DeleteListener: z.object({ ListenerArn: arnSchema }),
  DeleteLoadBalancer: z.object({ LoadBalancerArn: arnSchema }),
  DeleteRule: z.object({ RuleArn: arnSchema }),
  DeleteTargetGroup: z.object({ TargetGroupArn: arnSchema }),
  DeregisterTargets: z.object({
    TargetGroupArn: arnSchema,
    Targets: z.array(targetDescriptionSchema).min(1),
  }),
  DescribeAccountLimits: z.object({ ...describeCommon }),
  DescribeListenerCertificates: z.object({ ListenerArn: arnSchema, ...describeCommon }),
  DescribeListeners: z.object({
    LoadBalancerArn: arnSchema.optional(),
    ListenerArns: z.array(arnSchema).optional(),
    ...describeCommon,
  }),
  DescribeLoadBalancerAttributes: z.object({ LoadBalancerArn: arnSchema }),
  DescribeLoadBalancers: z.object({
    LoadBalancerArns: z.array(arnSchema).optional(),
    Names: z.array(z.string()).optional(),
    ...describeCommon,
  }),
  DescribeRules: z.object({
    ListenerArn: arnSchema.optional(),
    RuleArns: z.array(arnSchema).optional(),
    ...describeCommon,
  }),
  DescribeSSLPolicies: z.object({
    Names: z.array(z.string()).optional(),
    LoadBalancerType: z.enum(["application", "network", "gateway"]).optional(),
    ...describeCommon,
  }),
  DescribeTags: z.object({ ResourceArns: z.array(arnSchema).min(1) }),
  DescribeTargetGroupAttributes: z.object({ TargetGroupArn: arnSchema }),
  DescribeTargetGroups: z.object({
    LoadBalancerArn: arnSchema.optional(),
    TargetGroupArns: z.array(arnSchema).optional(),
    Names: z.array(z.string()).optional(),
    ...describeCommon,
  }),
  DescribeTargetHealth: z.object({
    TargetGroupArn: arnSchema,
    Targets: z.array(targetDescriptionSchema).optional(),
  }),
  ModifyListener: z.object({
    ListenerArn: arnSchema,
    Port: z.number().int().min(1).max(65535).optional(),
    Protocol: protocolSchema.optional(),
    SslPolicy: z.string().optional(),
    Certificates: z.array(certificateSchema).optional(),
    DefaultActions: z.array(actionSchema).optional(),
    AlpnPolicy: z.array(z.string()).optional(),
  }),
  ModifyLoadBalancerAttributes: z.object({
    LoadBalancerArn: arnSchema,
    Attributes: z.array(loadBalancerAttributeSchema).max(20),
  }),
  ModifyRule: z.object({
    RuleArn: arnSchema,
    Conditions: z.array(ruleConditionSchema).optional(),
    Actions: z.array(actionSchema).optional(),
  }),
  ModifyTargetGroup: z.object({
    TargetGroupArn: arnSchema,
    HealthCheckProtocol: protocolSchema.optional(),
    HealthCheckPort: z.string().optional(),
    HealthCheckPath: z.string().min(1).max(1024).optional(),
    HealthCheckEnabled: z.boolean().optional(),
    HealthCheckIntervalSeconds: z.number().int().min(5).max(300).optional(),
    HealthCheckTimeoutSeconds: z.number().int().min(2).max(120).optional(),
    HealthyThresholdCount: z.number().int().min(2).max(10).optional(),
    UnhealthyThresholdCount: z.number().int().min(2).max(10).optional(),
    Matcher: matcherSchema.optional(),
  }),
  ModifyTargetGroupAttributes: z.object({
    TargetGroupArn: arnSchema,
    Attributes: z.array(targetGroupAttributeSchema).min(1),
  }),
  RegisterTargets: z.object({
    TargetGroupArn: arnSchema,
    Targets: z.array(targetDescriptionSchema).min(1),
  }),
  RemoveListenerCertificates: z.object({
    ListenerArn: arnSchema,
    Certificates: z.array(certificateSchema).min(1),
  }),
  RemoveTags: z.object({
    ResourceArns: z.array(arnSchema).min(1),
    TagKeys: z.array(z.string().min(1).max(128)).min(1),
  }),
  SetIpAddressType: z.object({ LoadBalancerArn: arnSchema, IpAddressType: ipAddressTypeSchema }),
  SetRulePriorities: z.object({ RulePriorities: z.array(rulePriorityPairSchema).min(1) }),
  SetSecurityGroups: z.object({
    LoadBalancerArn: arnSchema,
    SecurityGroups: z.array(z.string()).min(1),
  }),
  SetSubnets: z.object({
    LoadBalancerArn: arnSchema,
    Subnets: z.array(z.string()).optional(),
    SubnetMappings: z.array(subnetMappingSchema).optional(),
    IpAddressType: ipAddressTypeSchema.optional(),
  }),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ElbClient) => Promise<unknown>;
}

/** Short semantic description per operation. */
const OPERATION_DESCRIPTIONS: Record<OperationName, string> = {
  AddListenerCertificates: "Adds an SSL server certificate to an HTTPS or TLS listener.",
  AddTags: "Adds tags to Elastic Load Balancing resources.",
  CreateListener: "Creates a listener for a load balancer.",
  CreateLoadBalancer: "Creates an Application, Network or Gateway Load Balancer.",
  CreateRule: "Creates a rule for an Application Load Balancer listener.",
  CreateTargetGroup: "Creates a target group.",
  DeleteListener: "Deletes a listener.",
  DeleteLoadBalancer: "Deletes a load balancer and its listeners.",
  DeleteRule: "Deletes a listener rule.",
  DeleteTargetGroup: "Deletes a target group.",
  DeregisterTargets: "Deregisters targets from a target group.",
  DescribeAccountLimits: "Describes the Elastic Load Balancing limits for the account.",
  DescribeListenerCertificates: "Describes the certificate list of a listener.",
  DescribeListeners: "Describes listeners of a load balancer or by ARN.",
  DescribeLoadBalancerAttributes: "Describes the attributes of a load balancer.",
  DescribeLoadBalancers: "Describes load balancers by ARN, name or all.",
  DescribeRules: "Describes rules of a listener or by ARN.",
  DescribeSSLPolicies: "Describes the SSL negotiation policies.",
  DescribeTags: "Describes the tags of Elastic Load Balancing resources.",
  DescribeTargetGroupAttributes: "Describes the attributes of a target group.",
  DescribeTargetGroups: "Describes target groups by ARN, name, load balancer or all.",
  DescribeTargetHealth: "Describes the health of the targets in a target group.",
  ModifyListener: "Replaces the specified properties of a listener.",
  ModifyLoadBalancerAttributes: "Modifies the attributes of a load balancer.",
  ModifyRule: "Replaces the specified properties of a rule.",
  ModifyTargetGroup: "Modifies the health check settings of a target group.",
  ModifyTargetGroupAttributes: "Modifies the attributes of a target group.",
  RegisterTargets: "Registers targets with a target group.",
  RemoveListenerCertificates: "Removes a certificate from a listener's certificate list.",
  RemoveTags: "Removes tags from Elastic Load Balancing resources.",
  SetIpAddressType: "Sets the IP address type used by a load balancer's subnets.",
  SetRulePriorities: "Sets the priorities of listener rules.",
  SetSecurityGroups: "Associates security groups with a load balancer.",
  SetSubnets: "Enables Availability Zones for a load balancer's subnets.",
};

let sharedClient: ElbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ElbClient {
  if (sharedClient === null) {
    sharedClient = new ElbClient();
  }
  return sharedClient;
}

function defineTool(name: OperationName, method: HttpMethod): McpTool {
  const inputSchema = OPERATION_INPUTS[name];
  return {
    name: `${method}_${name}`,
    description: OPERATION_DESCRIPTIONS[name],
    method,
    path: `/#Action=${name}`,
    operationId: `${method}_${name}`,
    inputSchema,
    handler: (input: unknown, client?: ElbClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as ElbRequest;
      const active = client ?? getSharedClient();
      return active.call(name, parsed, { method });
    },
  };
}

/** Every MCP tool exposed by this server: one per (method, path) pair. */
export const MCP_TOOLS: McpTool[] = OPERATION_NAMES.flatMap((name) =>
  (["GET", "POST"] as const).map((method) => defineTool(name, method))
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ElbClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Specification version handled by this server. */
export const MCP_API_VERSION = API_VERSION;
